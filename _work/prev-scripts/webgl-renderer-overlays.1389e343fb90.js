/* Everything a tile draws above its image.
 *
 * Three things sit on top of a building: its wall-connection overlays, its empty
 * worker slots, and the floating resource icons of a production building with
 * something in storage.
 *
 * This module is the source of truth for all three: it says what each of them
 * looks like and where it sits, and rasterizes the parts that are not already
 * pixels in an atlas. The renderer only has to turn what comes back into quads.
 *
 * That is a deliberate trade, and it is why this module exists rather than a line
 * of CSS. A tile overlay is not layout - it is a fixed relationship to the tile it
 * belongs to, and every size in it scales with the cell because everything else
 * about a tile does too. Writing that down, in cell fractions, cannot disagree
 * with the renderer about where a quad belongs.
 */

import {Resources} from './_game-data.edf2159c5424.js';
import {TileSizeDefault} from './state.db96310d5d48.js';
import {buildingPersonSlotCount, buildingPersonSlots} from './person-slots.85d2026f0bfb.js';

/* One root em, as a fraction of a cell.
 *
 * styles/styles.css ties the root font size to the cell - calc(var(--cell-size)
 * / 11) - so a size written in rems scales with the cell exactly as the cell
 * does. Everything below is measured in cell fractions for the same reason: it is
 * what a rem is here, and writing it as one number per size keeps the overlays
 * zooming with the grid. */
const REM = 1 / 11;

/* One cell, turned into the pixels a size written in root ems came to. */
const rem = (cell) => cell * REM;

/* The cell size every raster is drawn at: the largest the camera zooms to in its
 * normal range.
 *
 * A raster is not sized by the cell it currently sits on. The quad it goes into
 * is a fraction of that cell, so one canvas at this size serves every zoom level:
 * the shader scales it down for a zoomed-out grid and draws it at its own pixels
 * at the top of the zoom range. That is what lets a zoom step skip re-rasterizing
 * and re-uploading the pack entirely. */
const RASTER_CELL = TileSizeDefault * 2;

/* The bucket above that: shift+wheel is allowed to push past the normal maximum,
 * and the extra zoom gets a second raster size rather than a blurry upscale. It
 * is entered once on the way up and once on the way down, not per step. */
const HIGH_RASTER_CELL = TileSizeDefault * 4;

/** Which raster size a cell is drawn from. */
function rasterCellFor(cell) {
    return cell <= RASTER_CELL ? RASTER_CELL : HIGH_RASTER_CELL;
}

/* The device pixel ratio and raster cell the cached rasters were made at. A
 * different one makes every raster and its packed rectangle the wrong size, so it
 * starts the caches over - see tileExtras. */
let rasterPixelRatio = 0;
let rasterCell = 0;

/* ------------------------------------------------------------------ *
 * The wall-connection overlays
 * ------------------------------------------------------------------ */

/* How wide a wall-connection layer is, as a percentage of the tile it sits on:
 * these keep a blocker an eighth of one cell wide however many cells the building spanned. */
const WALL_OVERLAY_WIDTH_PERCENT = [12.5, 6.25, 4.1667];
const WALL_OVERLAY_TOP_PERCENT = [
    /* one cell tall  */ [100, 0, 0],
    /* two cells tall */ [100, 100 * 11 / 27, 0],
    /* three tall     */ [100, 100 * 26 / 42, 100 * 10 / 42],
];

/* The wall-connection colours a door sprite comes in, from the prefab's
 * additionalClass - `gray-wall-connection` and the rest. */
const WALL_CONNECTION_CLASSES = ['brown', 'gray', 'old'];

/* The layer objects, built once per (overlay name, wall colour, width, height)
 * and looked up from then on: name -> a table of 3 colours x 3 widths x 3 heights.
 * The objects are shared, so a caller must not modify them. */
const layerTable = new Map();

function layerFor(name, wallIndex, cells, rows) {
    let slots = layerTable.get(name);
    if (slots === undefined) {
        slots = new Array(27).fill(null);
        layerTable.set(name, slots);
    }
    const at = (wallIndex * 3 + cells) * 3 + rows;
    let layer = slots[at];
    if (layer === null) {
        const top = Number(name[2]) || 1;
        layer = {
            key: wallOverlayKey(name, WALL_CONNECTION_CLASSES[wallIndex]),
            widthPercent: WALL_OVERLAY_WIDTH_PERCENT[cells],
            leftPercent: name[1] === 'r' ? 100 : 0,
            topPercent: WALL_OVERLAY_TOP_PERCENT[rows][top - 1] || 0,
        };
        slots[at] = layer;
    }
    return layer;
}

/* Emptied and reused on every call, so the result has to be consumed straight
 * away and not kept across the next call. */
const wallLayerScratch = [];

/**
 * The wall-connection layers one tile draws.
 *
 * Each comes back as the atlas record its sprite is packed from, plus the size and
 * position it lands at as a percentage of the tile. The geometry is the CSS's own
 * numbers, so all the caller has left to do is clamp a layer to the tile it sits
 * on and cut the UV rectangle of the part of the sprite that shows - which is
 * arithmetic an atlas in hand needs anyway.
 *
 * Nothing is allocated per call: the layers are shared objects from a table, and
 * the list they come back in is one array that is emptied and refilled.
 */
export function wallOverlayLayers(building) {
    const overlays = building.visualOverlays;
    if (!overlays) {
        return null;
    }

    const wallIndex = wallConnectionIndexOf(building);
    const cells = Math.max(0, Math.min(3, building.width) - 1);
    const rows = Math.max(0, Math.min(3, building.height) - 1);
    /* The entrance is the one building whose bottom left blocker is
     * suppressed: it is the way into the castle, so the blocker would stand
     * where its door is. */
    const isEntrance = building.prefabId === 'entrance';

    const out = wallLayerScratch;
    out.length = 0;
    for (let i = 0; i < overlays.length; i++) {
        const name = overlays[i];
        if (isEntrance && name === 'bl1') {
            continue;
        }
        out.push(layerFor(name, wallIndex, cells, rows));
    }
    return out;
}

/** The key of the atlas record one layer's sprite is packed from. */
function wallOverlayKey(name, wall) {
    const side = name[1];
    const row = Number(name[2]) || 1;
    if (name[0] === 'b') {
        /* A blocker: the full wall on the bottom row, the narrower strips above. */
        return 'buildings/webp/overlay-blocker-' + side + (row > 1 ? '-min' : '') + '.webp';
    }
    /* A door, in the colour of the wall this tile connects to. */
    return 'buildings/webp/overlay-door-' + wall + '-wall-' + side + '.webp';
}

/* Which wall colour a tile's doors are, as an index into WALL_CONNECTION_CLASSES,
 * worked out once per additionalClass string. 0 is 'brown', which is also the
 * default. */
const wallIndexByClass = new Map();

function wallConnectionIndexOf(building) {
    const raw = building.additionalClass || '';
    let index = wallIndexByClass.get(raw);
    if (index === undefined) {
        index = 0;
        const classes = additionalClassesOf(building);
        for (let i = 0; i < WALL_CONNECTION_CLASSES.length; i++) {
            if (classes.indexOf(WALL_CONNECTION_CLASSES[i] + '-wall-connection') !== -1) {
                index = i;
                break;
            }
        }
        wallIndexByClass.set(raw, index);
    }
    return index;
}

/* The split list for each additionalClass string, made once and shared from then
 * on. It is read-only. This also speeds up slotIconOf, which runs per building in
 * the signature check and in the slot sprites. */
const additionalClassCache = new Map();

/** The prefab's additionalClass as a list of class names. */
function additionalClassesOf(building) {
    const raw = building.additionalClass || '';
    let list = additionalClassCache.get(raw);
    if (list === undefined) {
        list = raw.split(',');
        additionalClassCache.set(raw, list);
    }
    return list;
}

/** The slot-icon class a tile's empty slots show their icon by. */
function slotIconOf(building) {
    const classes = additionalClassesOf(building);
    for (let i = 0; i < classes.length; i++) {
        const name = classes[i];
        if (name.indexOf('slot-icon-') === 0) {
            return name;
        }
    }
    return 'slot-icon-work';
}

/* ------------------------------------------------------------------ *
 * The empty worker slots
 * ------------------------------------------------------------------ */

/* A column of circles with an icon in each, where a tile has a slot for a worker it has not got one in. */
const SLOT_DUMMY = {
    rem: 3.5,
    /* The room around each circle, which is what separates a column of them. */
    gapRem: 0.5,
    /* What one circle and its room come to, which is what fills a column. */
    spacingRem: 4.5,
    /* Where the column sits: the first circle starts one root em in from each edge. */
    leftRem: 0.5,
    topRem: 0.5,
    bottomRem: 1,
    marginRem: 0.5,
    borderRem: 0.3,
    border: '#ffffff',
    fill: 'rgba(255, 255, 255, 0.5)',
    iconRem: 1.5,
    /* The colour the circles take while a person is being dragged over them. */
    hit: '#42b2bd',
};

/* The countdown circle a tile being built centres on itself is its one worker
 * slot: the builder token sits in it and that is where a builder has to be
 * dropped or clicked. Its offset and size are the ones styles/countdown.css
 * gives .time-left, in root ems. */
const CONSTRUCTION_SLOT = {
    centerRem: 1.5,
    diameterRem: 5.5,
};

/* Which icon a tile's empty slots show, by the slot-icon class its prefab carries. */
const SLOT_ICONS = {
    'slot-icon-work': 'images/icon-work.svg',
    'slot-icon-build': 'images/icon-build.svg',
    'slot-icon-forage': 'images/icon-forage.svg',
    'slot-icon-hybrid-work-forage': 'images/icon-work-forage.svg',
    'slot-icon-none': null,
};

/* The empty slot a pointer is over, per tile, as an index into the slot order.
 * That one circle is drawn with the same border as a drop target. */
const hoveredEmptySlot = new WeakMap();

/** Set or clear the empty slot a tile shows as hovered. */
export function setHoveredEmptySlot(building, slotIndex) {
    if (!building)
        return;
    if (slotIndex >= 0)
        hoveredEmptySlot.set(building, slotIndex);
    else
        hoveredEmptySlot.delete(building);
}

function hoveredSlotOf(building) {
    return hoveredEmptySlot.get(building) ?? -1;
}

/** The circle one empty slot shows, or null until its icon has loaded. */
function slotDummySprite(building, rasterSize, pixelRatio, border) {
    const icon = SLOT_ICONS[slotIconOf(building)] || null;
    const size = SLOT_DUMMY.rem * rem(rasterSize);

    /* The icon has to be there before the circle is drawn: caching a circle without
     * one would leave that slot bare for the rest of the session, and the icons are
     * four small SVGs that arrive with the page. */
    const image = icon ? loadImage(icon) : null;
    if (image && !image.ready) {
        expectImage(icon);
        return null;
    }

    /* The border colour is part of the key, because it is the one thing about a
     * circle that changes while the game runs. */
    const key = ['slot', slotIconOf(building), border];
    return rasterize(key, size, size, pixelRatio, context => {
        const radius = size / 2;
        const borderWidth = SLOT_DUMMY.borderRem * rem(rasterSize);

        context.beginPath();
        context.arc(radius, radius, Math.max(0, radius - borderWidth), 0, TWO_PI);
        context.fillStyle = SLOT_DUMMY.fill;
        context.fill();

        context.beginPath();
        context.arc(radius, radius, radius - borderWidth / 2, 0, TWO_PI);
        context.strokeStyle = border;
        context.lineWidth = borderWidth;
        context.stroke();

        const iconSize = SLOT_DUMMY.iconRem * rem(rasterSize);
        if (image) {
            drawImageAt(context, image,
                radius - iconSize / 2, radius - iconSize / 2, iconSize, iconSize);
        }
    });
}

/**
 * Whether a dragged person is over this tile.
 *
 * The input code marks the tile it is hovering with a class. It is game state
 * about the tile rather than layout, so it is read off the element that carries
 * it - the same element that carries its coordinates.
 */
function dragoverTarget(building) {
    return !!building.Element && building.Element.classList.contains('drop-target');
}

/**
 * Where the empty worker slots of one tile sit, in pixels against its top left.
 *
 * The rules are the flex container's own, and they are the ones the worker tokens
 * beside them still follow - `flex-flow: column-reverse; flex-wrap: wrap;
 * justify-content: end`, in a box anchored half a root em from the tile's top left
 * and a full one from its bottom. In a reversed column the first item goes at the
 * bottom of a line rather than the top, a new line starts to the right of the last
 * one, and the room a line leaves over is at the bottom of the box rather than the
 * top. That last rule is why a single slot on a tall building sits at the top.
 */
function slotDummyPositions(count, height, cell) {
    const size = SLOT_DUMMY.rem * rem(cell);
    const pitch = size + SLOT_DUMMY.gapRem * rem(cell) * 2;
    /* The column's own insets: half a root em down from the top of the tile and a
     * full one up from its bottom, with the circles' margins sitting inside that
     * box rather than adding to it. */
    const left = (SLOT_DUMMY.leftRem + SLOT_DUMMY.marginRem) * rem(cell);
    const top = (SLOT_DUMMY.topRem + SLOT_DUMMY.marginRem) * rem(cell);
    const usable = height - SLOT_DUMMY.topRem * rem(cell) - SLOT_DUMMY.bottomRem * rem(cell);

    /* How many circles a column holds, worked out in root ems rather than in
     * pixels. A cell is eleven root ems, so the box a column fills is eleven times
     * the height in cells, less the box's own insets, and a circle takes four and
     * a half of them - and for a one-cell tile that is a little over two. Taken in
     * pixels instead, the same division lands on both sides of the boundary as the
     * cell size changes and the column count flips between one and two, which
     * moves every slot on the tile. */
    const cells = Math.max(1, Math.round(height / cell));
    const perColumn = Math.max(1,
        Math.floor((cells * 11 - SLOT_DUMMY.topRem - SLOT_DUMMY.bottomRem) / SLOT_DUMMY.spacingRem));
    /* justify-content: end packs a line at the far end of the column, so the room
     * it leaves over is under it rather than over it. */
    const spare = usable - perColumn * pitch;

    const positions = [];
    for (let i = 0; i < count; i++) {
        const column = Math.floor(i / perColumn);
        const row = i % perColumn;
        positions.push({
            x: left + column * pitch,
            /* The first item of a line is at its bottom, so the order runs up. */
            y: top + spare + (perColumn - 1 - row) * pitch,
            width: size,
            height: size,
        });
    }
    return positions;
}

/* ------------------------------------------------------------------ *
 * The floating resource icons
 * ------------------------------------------------------------------ */

/* The row of resource icons a production building holds in storage: a row one
 * cell wide less one root em, centred in the top right of the building's last
 * row of cells, wrapping, and above the storage label - which is what the
 * numbers below produce. */
const STORAGE = {
    /* The container is half the tile wide and one sixteenth of a cell in from
     * the tile's right edge. */
    width: 0.5,
    rightRem: 0.6875,
    /* How wide a row of icons got before it wrapped. */
    rowRem: 1,
    /* How much of the tile's bottom the storage label takes up. The label is text
     * the tile shows rather than an overlay, so it stays in the DOM; the icons sit
     * directly above it. This is grid-building.css's .production-storage .label:
     * a 0.76rem line with a 1rem margin above it and a 0.25rem one below. */
    labelRem: 1 + 0.25 + 0.76 * 1.2,
    /* The drop shadow, baked into each icon's texture. */
    shadowOffsetRem: 0.5,
    shadowBlurRem: 0.5,
    shadow: 'rgba(0, 0, 0, 0.5)',
};

/* How big a resource icon is, by which step collapsed it. The CSS sized these with
 * a font-size per step and a height of 1.5ch off that, which made them depend on
 * the width of a zero in the game font; these are the sizes that came out of it -
 * three quarters of a root em per step - written out, so nothing has to measure a
 * font to lay a row of them out. */
const STORAGE_ICON_FONT_REM = [1, 1.25, 1.5, 2, 2.5, 3, 3.5];
const STORAGE_ICON_REM = STORAGE_ICON_FONT_REM.map(size => size * 0.75);

/* The biggest an icon gets, which is the size its texture is rasterized at: an
 * icon of any step is drawn by scaling the same pixels, shadow and all. */
const STORAGE_ICON_MAX = STORAGE_ICON_FONT_REM[STORAGE_ICON_FONT_REM.length - 1];

/* The steps a storage amount collapses through: everything over 3125 in storage
 * shows as icons worth 3125 each, the remainder through the smaller steps, and an
 * odd count of a step goes at the front of the row so the icons of two steps
 * alternate rather than clump. */
const STORAGE_STEPS = [
    {value: 3125, size: 6},
    {value: 625, size: 5},
    {value: 125, size: 4},
    {value: 25, size: 3},
    {value: 9, size: 2},
    {value: 3, size: 1},
    {value: 1, size: 0},
];

/** Which icon sizes a storage amount shows. */
function storageIconSteps(storage) {
    let remaining = Math.max(0, storage);
    const steps = [];
    for (const step of STORAGE_STEPS) {
        const count = Math.floor(remaining / step.value);
        remaining %= step.value;
        if (count > 0) {
            const icons = [];
            for (let i = 0; i < count; i++) {
                icons.push(step.size);
            }
            /* An odd count at the front, an even one at the back. */
            if (count % 2 === 0) {
                steps.push(...icons);
            } else {
                steps.unshift(...icons);
            }
        }
    }
    return steps;
}

/** The texture one resource icon is drawn from: the resource's own image. */
function storageIconSprite(resourceName, rasterSize, pixelRatio) {
    const resource = Resources[resourceName];
    if (!resource) {
        return null;
    }

    const url = resource.imageName;
    const image = loadImage(url);
    if (!image || !image.ready) {
        /* The icon is still on the wire. The frame it lands on draws it. */
        expectImage(url);
        return null;
    }

    /* The shadow is baked in, which means the texture is the icon with the room
     * for its shadow around it - and the icon's own pixels, not a size it is
     * scaled to, are what is inside. */
    const reach = (STORAGE.shadowOffsetRem + STORAGE.shadowBlurRem / 2) * rem(rasterSize);
    const size = STORAGE_ICON_MAX * rem(rasterSize);
    const key = ['storage', resource.imageName];

    return rasterize(key, size + reach * 2, size + reach * 2, pixelRatio, context => {
        if (STORAGE.shadow) {
            context.shadowColor = STORAGE.shadow;
            context.shadowBlur = STORAGE.shadowBlurRem * rem(rasterSize);
            context.shadowOffsetY = STORAGE.shadowOffsetRem * rem(rasterSize);
        }
        drawImageAt(context, image, reach, reach, size, size);
    });
}

/**
 * Where the resource icons of one tile sit, in pixels against its top left.
 *
 * A row one cell wide less a root em, centred over the container in the top
 * right, wrapping, and rising from just above the storage label.
 */
function storageIconPlaces(steps, width, height, cell) {
    const size = index => STORAGE_ICON_REM[index] * rem(cell);
    const reach = (STORAGE.shadowOffsetRem + STORAGE.shadowBlurRem / 2) * rem(cell);
    const rowWidth = cell - STORAGE.rowRem * rem(cell);

    const rows = [[]];
    let cursor = 0;
    for (const step of steps) {
        const drawn = size(step);
        if (cursor + drawn > rowWidth && cursor > 0) {
            rows.push([]);
            cursor = 0;
        }
        rows[rows.length - 1].push(drawn);
        cursor += drawn;
    }

    /* The centre of the container holding the row: half the tile wide, a
     * sixteenth of a cell in from the tile's right edge. */
    const left = width * STORAGE.width - STORAGE.rightRem * rem(cell);
    const centre = left + width * STORAGE.width / 2;

    const places = [];
    let bottom = height - STORAGE.labelRem * rem(cell);
    for (const row of rows) {
        const drawn = row.reduce((total, icon) => total + icon, 0);
        const tallest = Math.max(...row);

        /* The icons of a row sit at its top: a row is as tall as the biggest icon
         * in it. */
        const top = bottom - reach * 2 - tallest;
        let cursorX = centre - drawn / 2;
        for (const icon of row) {
            places.push({
                x: cursorX - reach,
                y: top,
                width: icon + reach * 2,
                height: icon + reach * 2,
            });
            cursorX += icon;
        }
        bottom = top;
    }
    return places;
}

/* ------------------------------------------------------------------ *
 * The bounce
 * ------------------------------------------------------------------ */

/* The one second bob a floating icon does, with five slightly different periods
 * and phases so a row of them never moves as one block. */
const BOUNCE_PERIOD_MS = 1000;
const BOUNCE_VARIANTS = [
    {period: 0.98, offset: 20},
    {period: 0.99, offset: 100},
    {period: 0.9, offset: 0},
    {period: 1.0, offset: 50},
    {period: 0.8, offset: 0},
];
const BOUNCE_HEIGHT_REM = 0.3;
const TWO_PI = 2 * Math.PI;

/**
 * When on its arc the icon with this position in a row is, as a phase and a
 * period in milliseconds.
 *
 * The shader turns these and a time uniform into a lift, so a bounce costs one
 * uniform write per frame and no vertex data at all - which is what lets a row of
 * bobbing icons keep moving without a rebuild of anything.
 */
function bounceOf(variant) {
    const entry = BOUNCE_VARIANTS[variant % BOUNCE_VARIANTS.length];
    return {
        offset: entry.offset,
        period: BOUNCE_PERIOD_MS * entry.period,
    };
}

/** How tall the bounce is, in pixels, for a given cell. */
export const bounceHeight = cell => BOUNCE_HEIGHT_REM * rem(cell);

/* ------------------------------------------------------------------ *
 * The pack
 * ------------------------------------------------------------------ */

/* One texture for every raster the tile extras draw.
 *
 * A person-slot circle and a resource icon are each a small canvas, and the
 * obvious way to draw them is one texture each. That turns out badly: a castle
 * has a few dozen of them on screen, so that is a few dozen textures - one bind
 * and one draw call each every frame, and a resident set large enough that the
 * renderer's budget throws most of them away and uploads them again on the next
 * frame. So they are packed into one canvas instead, the way
 * tools/atlas-generator.py packs the game's art: one texture, one draw,
 * one slot in the resident set.
 *
 * The layout is by shelf - one sprite is placed to the right of the last and, when
 * a row is full, a new row starts below the shelf it just filled - because the
 * sprites are small, few, and all placed once. Growth doubles the canvas and draws
 * what is already packed back into it; a shelf layout does not move, so nothing
 * has to be re-placed. */
const PACK_WIDTH = 4096;
const PACK_START_HEIGHT = 1024;
const PACK_MAX_HEIGHT = 8192;
/* Pixels left between two sprites on the pack, so drawing one at its own size
 * does not read its neighbour's edge into the filter. */
const PACK_GUTTER = 1;

/* The pack: the canvas, its context, where the next sprite goes, and how tall the
 * row it is going into is. */
const pack = {
    canvas: null,
    context: null,
    version: 0,
    cursorX: 0,
    cursorY: 0,
    shelf: 0,
    height: PACK_START_HEIGHT,
};

/** The canvas every extra is packed into, and a version that moves when it does. */
export function overlayPack() {
    if (!pack.canvas) {
        pack.canvas = document.createElement('canvas');
        pack.canvas.width = PACK_WIDTH;
        pack.canvas.height = pack.height;
        pack.context = pack.canvas.getContext('2d');
    }
    return pack;
}


function reloadOverlayPack() {
    for (const entry of sprites.values()) {
        entry.packed = null;
    }
    const current = overlayPack();
    current.context.clearRect(0, 0, current.canvas.width, current.canvas.height);
    current.cursorX = 0;
    current.cursorY = 0;
    current.shelf = 0;
    current.version++;
}

/* Whether the pack has grown since the renderer last asked. A growth moves the
 * height every UV is divided by, so the renderer re-measures the tiles. */
let packGrew = false;

/** Whether the pack grew since this was last asked, and forget it if it did. */
export function consumeOverlayPackGrowth() {
    const grew = packGrew;
    packGrew = false;
    return grew;
}

/** Where a sprite is in the pack, placing it there if it is not placed yet. */
function packSprite(sprite) {
    if (sprite.packed) {
        return sprite.packed;
    }

    const current = overlayPack();
    if (current.cursorX + sprite.canvas.width > PACK_WIDTH) {
        current.cursorX = 0;
        /* Rows start where the last one ended, on a whole pixel for the same
         * reason a sprite's own x is. */
        current.cursorY = Math.ceil(current.cursorY + current.shelf);
        current.shelf = 0;
    }

    let guard = 0;
    while (current.cursorY + sprite.canvas.height > current.height && guard++ < 4) {
        const height = Math.min(PACK_MAX_HEIGHT, current.height * 2);
        if (height <= current.height) {
            return null;
        }
        const previous = current.canvas;
        current.canvas = document.createElement('canvas');
        current.canvas.width = PACK_WIDTH;
        current.canvas.height = height;
        current.context = current.canvas.getContext('2d');
        current.context.drawImage(previous, 0, 0);
        current.height = height;
        current.version++;
        packGrew = true;
        measured = new WeakMap();
    }

    const at = {
        x: Math.floor(current.cursorX),
        y: Math.floor(current.cursorY),
        width: sprite.canvas.width,
        height: sprite.canvas.height,
    };
    current.cursorX = Math.ceil(current.cursorX + sprite.canvas.width) + PACK_GUTTER;
    if (sprite.canvas.height > current.shelf) {
        current.shelf = sprite.canvas.height + PACK_GUTTER;
    }
    current.context.drawImage(sprite.canvas, at.x, at.y);
    current.version++;

    sprite.packed = at;
    return at;
}

function occupiedSlotIndices(building) {
    return new Set(buildingPersonSlots(building).slots.values());
}

/**
 * Which worker slot a point on a tile falls on, or -1.
 *
 * The slots are drawn on the canvas, so a click arrives on the .building
 * element without a slot element to catch it. This maps the point back onto the
 * same positions the renderer draws, in the tile's own pixel box. A tile being
 * built draws no circles, so its countdown circle - which holds the builder
 * token - is the slot there.
 */
function slotIndexAt(building, offsetX, offsetY) {
    if (!building?.Element || !(buildingPersonSlotCount(building) > 0))
        return -1;
    /* The tile can be scaled by the camera, so its on-screen box is the one the
     * click point was measured against, not its layout size. */
    const rect = building.Element.getBoundingClientRect();
    const cell = rect.width / (building.width || 1);
    const height = rect.height;
    if (!(cell > 0) || !(height > 0))
        return -1;

    /* A tile being built shows no slot circles: its countdown circle is the
     * slot, so that circle is what the pointer has to be over. */
    if (building.inConstruction) {
        const radius = CONSTRUCTION_SLOT.diameterRem / 2 * rem(cell);
        const dx = offsetX - rect.width / 2;
        const dy = offsetY - (height / 2 + CONSTRUCTION_SLOT.centerRem * rem(cell));
        return dx * dx + dy * dy <= radius * radius ? 0 : -1;
    }

    /* A prefab with the neutral slot icon still draws its circles, so a slot
     * without an icon is as clickable as any other. */
    const positions = slotDummyPositions(buildingPersonSlotCount(building), height, cell);
    for (let i = 0; i < positions.length; i++) {
        const place = positions[i];
        const radius = place.width / 2;
        const dx = offsetX - (place.x + radius);
        const dy = offsetY - (place.y + radius);
        if (dx * dx + dy * dy <= radius * radius)
            return i;
    }
    return -1;
}

/** Which person slot a client point on a tile falls on, or -1. */
export function buildingPersonSlotIndexAt(building, clientX, clientY) {
    const rect = building?.Element?.getBoundingClientRect();
    if (!rect || !Number.isFinite(clientX) || !Number.isFinite(clientY))
        return -1;
    return slotIndexAt(building, clientX - rect.left, clientY - rect.top);
}

/** Which empty person slot a client point on a tile falls on, or -1. */
export function emptyBuildingPersonSlotIndexAt(building, clientX, clientY) {
    const slotIndex = buildingPersonSlotIndexAt(building, clientX, clientY);
    if (slotIndex < 0 || occupiedSlotIndices(building).has(slotIndex))
        return -1;
    return slotIndex;
}

/* The measured tiles, by building. The signature is what says whether a
 * measurement is still the right one. */
let measured = new WeakMap();

/**
 * The quads a tile draws above its image: its empty worker slots and its floating
 * resource icons.
 *
 * Everything comes out in fractions of the tile's own box, and what to draw it
 * from is a rectangle of the pack, so the caller only has to scale it by the tile
 * it has in hand and draw it out of the one texture the pack is. The
 * wall-connection overlays are drawn from the game's atlas rather than
 * rasterized, so those come from wallOverlayLayers instead.
 */
export function tileExtras(building, cell, pixelRatio) {
    const nextRasterCell = rasterCellFor(cell);
    if (pixelRatio !== rasterPixelRatio || nextRasterCell !== rasterCell) {
        rasterPixelRatio = pixelRatio;
        rasterCell = nextRasterCell;
        sprites.clear();
        measured = new WeakMap();
        reloadOverlayPack();
    }

    const cached = measured.get(building);
    if (cached && tileSignatureMatches(cached, building)) {
        return cached.quads;
    }

    const quads = [];
    const width = building.width * rasterCell;
    const height = building.height * rasterCell;
    if (width > 0 && height > 0) {
        let packHeight = overlayPack().height;
        for (let attempt = 0; attempt < 4; attempt++) {
            quads.length = 0;
            collectIcons(building, quads, width, height, rasterCell, pixelRatio);
            collectSlots(building, quads, width, height, rasterCell, pixelRatio);
            const grownTo = overlayPack().height;
            if (grownTo === packHeight) {
                break;
            }
            packHeight = grownTo;
        }
    }

    const recipe = productionRecipeOf(building);
    measured.set(building, {
        prefabId: building.prefabId,
        slots: buildingPersonSlotCount(building),
        selectedRecipe: building.selectedRecipe,
        slotIcon: slotIconOf(building),
        inConstruction: !!building.inConstruction,
        dropTarget: dragoverTarget(building) ? 1 : 0,
        hoveredSlot: hoveredSlotOf(building),
        resource: recipe ? recipe.resource : null,
        currentStorage: recipe ? recipe.currentStorage : 0,
        quads: quads,
    });
    return quads;
}

/** Drop every measured tile, so the next frame measures them again. */
export function clearTileExtras() {
    measured = new WeakMap();
}

/** Drop the measured tile a change touched, so the next frame measures it again. */
export function dropTileExtrasFor(building) {
    measured.delete(building);
}

/** The production recipe a tile is currently showing, if it has one. */
function productionRecipeOf(building) {
    const production = building.special && building.special.production;
    if (!production) {
        return null;
    }
    return production[building.selectedRecipe || 0] || null;
}

/**
 * Whether a cached measurement still describes this tile.
 *
 * Everything that can change the extras, as game state: the prefab and slot
 * count, the selected recipe and its storage, the slot icon, and whether the tile
 * is a drop target. Compared field by field so no string is allocated per tile.
 */
function tileSignatureMatches(cached, building) {
    if (cached.prefabId !== building.prefabId ||
        cached.slots !== buildingPersonSlotCount(building) ||
        cached.selectedRecipe !== building.selectedRecipe ||
        cached.slotIcon !== slotIconOf(building) ||
        cached.inConstruction !== !!building.inConstruction ||
        cached.dropTarget !== (dragoverTarget(building) ? 1 : 0) ||
        cached.hoveredSlot !== hoveredSlotOf(building)) {
        return false;
    }
    const recipe = productionRecipeOf(building);
    if (!recipe) {
        return cached.resource === null;
    }
    return cached.resource === recipe.resource && cached.currentStorage === recipe.currentStorage;
}

function collectIcons(building, quads, width, height, cell, pixelRatio) {
    const recipe = productionRecipeOf(building);
    if (!recipe || !(recipe.currentStorage > 0)) {
        return;
    }

    const sprite = storageIconSprite(recipe.resource, cell, pixelRatio);
    if (!sprite) {
        return;
    }

    const steps = storageIconSteps(recipe.currentStorage);
    const places = storageIconPlaces(steps, width, height, cell);
    for (let i = 0; i < places.length; i++) {
        const phase = bounceOf(i);
        appendPacked(quads, places[i], width, height, sprite,
            {offset: phase.offset, period: phase.period});
    }
}

function collectSlots(building, quads, width, height, cell, pixelRatio) {
    /* A tile that is being built shows no empty slots. */
    if (building.inConstruction) {
        return;
    }
    if (!(buildingPersonSlotCount(building) > 0)) {
        return;
    }

    const normalBorder = dragoverTarget(building) ? SLOT_DUMMY.hit : SLOT_DUMMY.border;
    const normalSprite = slotDummySprite(building, cell, pixelRatio, normalBorder);
    if (!normalSprite) {
        return;
    }

    const hovered = hoveredSlotOf(building);
    const hoveredSprite = hovered >= 0 ? slotDummySprite(building, cell, pixelRatio, SLOT_DUMMY.hit) : null;
    const positions = slotDummyPositions(buildingPersonSlotCount(building), height, cell);
    for (let i = 0; i < positions.length; i++) {
        const sprite = i === hovered ? (hoveredSprite || normalSprite) : normalSprite;
        appendPacked(quads, positions[i], width, height, sprite, null);
    }
}

/**
 * One quad of the pack, in fractions of the tile it sits on.
 *
 * The sprite's rectangle in the pack is read here rather than by the caller, so
 * a sprite is placed the first time it is drawn and the rest of the game only
 * ever asks where it went.
 */
function appendPacked(quads, place, width, height, sprite, phase) {
    const packed = packSprite(sprite);
    if (!packed) {
        return;
    }

    const current = overlayPack();
    quads.push({
        x: place.x / width,
        y: place.y / height,
        width: place.width / width,
        height: place.height / height,
        uv: [
            packed.x / PACK_WIDTH,
            packed.y / current.height,
            (packed.x + packed.width) / PACK_WIDTH,
            (packed.y + packed.height) / current.height,
        ],
        bounce: phase,
    });
}

/* ------------------------------------------------------------------ *
 * Rasterizing
 * ------------------------------------------------------------------ */

/* The rasters, by content: one texture per circle and per resource icon, so a
 * castle of bedrooms has one slot texture rather than one per room. */
const sprites = new Map();

/* The images a raster draws from, by url. They are copies rather than the DOM
 * elements that pointed at them, because those come and go. */
const images = new Map();

/* The images the rasters are waiting on. When one of them lands every measured
 * tile is dropped and a frame is asked for, so the sprite that was waiting on it is
 * drawn on the frame it arrives. */
const waiting = new Set();
let spritesReadyCallback = null;

export function onSpritesReady(callback) {
    spritesReadyCallback = callback;
}

/**
 * One cached raster: a canvas at the drawing buffer's resolution, so a circle and
 * its icon are drawn at the pixels the display actually has.
 */
function rasterize(key, width, height, pixelRatio, draw) {
    const full = key.join('|') + '|' + pixelRatio;
    const cached = sprites.get(full);
    if (cached) {
        return cached;
    }

    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.ceil(width * pixelRatio));
    canvas.height = Math.max(1, Math.ceil(height * pixelRatio));
    const context = canvas.getContext('2d');
    context.scale(pixelRatio, pixelRatio);
    draw(context);

    const sprite = {key: full, canvas: canvas, width: width, height: height};
    sprites.set(full, sprite);
    return sprite;
}

/** Draw an image, or nothing while it is still on the wire. */
function drawImageAt(context, image, x, y, width, height) {
    if (image && image.ready) {
        context.drawImage(image.image, x, y, width, height);
    }
}

function loadImage(url) {
    if (!url) {
        return null;
    }
    const cached = images.get(url);
    if (cached) {
        return cached;
    }

    const entry = {image: new Image(), ready: false, failed: false};
    entry.image.onload = () => {
        entry.ready = true;
        imagesLanded();
    };
    entry.image.onerror = () => {
        entry.failed = true;
        imagesLanded();
    };
    entry.image.src = url;
    images.set(url, entry);
    return entry;
}

function expectImage(url) {
    if (url) {
        waiting.add(url);
    }
}

function imagesLanded() {
    if (waiting.size === 0) {
        return;
    }
    waiting.clear();
    measured = new WeakMap();
    if (spritesReadyCallback) {
        spritesReadyCallback();
    }
}