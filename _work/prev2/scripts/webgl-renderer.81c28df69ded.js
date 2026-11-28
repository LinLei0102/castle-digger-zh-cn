/* WebGL renderer for the building tile images: the tile, its empty worker slots
 * and its floating resource icons. The tiles keep the rest of their DOM and lose
 * the image and those two overlays, which this module draws instead.
 * scripts/webgl-renderer-overlays.js owns what they look like and where they sit; the
 * canvas sits behind what is left of the DOM.
 *
 * The frames come from tools/atlas-generator.py, which packs the building GIFs and
 * the portraits into 4096-square and 1024-square WebP atlases plus one index at
 * the repository root naming both families.
 *
 * Two things keep the number of GL calls down to a handful a frame, because on a
 * machine without a GPU a call is the expensive part of a frame:
 *
 * - The index's same-size atlases are uploaded as one TEXTURE_2D_ARRAY, so all of
 *   them draw in a single call with the atlas carried per vertex in aLayer. The
 *   extras' pack is a one-layer array of the same kind, and its three rows draw
 *   as one run rather than three.
 * - What does not move between frames - every tile whose art is not animated,
 *   together with its connections and its extras - is drawn once into a
 *   framebuffer and composited back with one textured quad, so a frame that only
 *   turns an animation over redraws the moving quads rather than the screen.
 *   Anything that moves the whole picture invalidates that bake and it is drawn
 *   again.
 */
import {Buildings, GridArea, TileSizeCurrent, TileSizeDefault, Ticking} from './state.db96310d5d48.js';
import {currentCameraPosition, currentCameraZoom} from './camera.cb3151c166c3.js';
import {TRANSPARENT_IMAGE_NAME} from './ui-html.deb034b8b25e.js';
import {PrefabBuildings} from './_game-data.edf2159c5424.js';
import {loadAtlasIndex, tileAtlasIds} from './_atlas-preload.96e9e383a5d3.js';
import {
    tileExtras, clearTileExtras, dropTileExtrasFor, setHoveredEmptySlot,
    onSpritesReady, overlayPack, consumeOverlayPackGrowth,
    wallOverlayLayers, bounceHeight,
} from './webgl-renderer-overlays.1389e343fb90.js';

const TUNNEL_KEY = 'buildings/webp/tunnel.webp';
const TUNNEL_BORDER_KEY = 'buildings/webp/tunnel-border.webp';

/*
 * The vertex is split over two buffers.
 *
 * What a tile *is* - its corner, its position, its size, and when it bobs - only
 * changes when the grid moves or a tile is built, so it lives in the static buffer
 * and is uploaded then. What a tile *shows* - its frame's UV rectangle and its
 * tint - changes with every animation advance, so it lives in the dynamic buffer
 * and is the only thing uploaded then. Splitting them is what makes an animation
 * frame cost 5 floats per vertex instead of 13, and leaves the geometry untouched
 * while frames turn over.
 *
 * Four vertices make a tile, and six indices pick the two triangles out of them.
 * The two are kept in step by a hand of one: with six separate vertices a quad
 * costs half again as much vertex data as it has to, and the index buffer is what
 * removes that.
 *
 * The static half ends with which layer of a texture array the quad samples:
 * zero for a texture of the quad's own - the extras' pack, a decoded image - and
 * the atlas's place in the array it shares. A quad never changes which atlas it
 * is drawn from, so the layer moves when the geometry moves and nowhere else. */
const STATIC_FLOATS = 9;  /* corner(2), offset(2), size(2), bounce(2), layer(1) */
const DYNAMIC_FLOATS = 5; /* uv(4), tint(1) */
const VERTICES_PER_TILE = 4;
/* 0,1,2 and 2,3,0, wound so that the quad's own corner order walks them
 * consistently rather than zig-zagging between the two triangles. */
const INDICES_PER_TILE = 6;
const STATIC_BYTES = STATIC_FLOATS * 4;
const DYNAMIC_BYTES = DYNAMIC_FLOATS * 4;
/* Whether the index buffer is 16 or 32 bits wide, and the byte size of one index.
 * 16 bits holds 16,383 quads' worth of vertices, which is a far larger grid than
 * this one, but a grid that outgrows it must not draw garbage: past that the
 * indices are widened rather than clamped. Both are set when the buffer is built,
 * because the enum that names the width belongs to the context. */
let indexType = null;
let indexStride = 0;

/* One quad entry, kept in parallel arrays so a frame allocates nothing. */
const RECT_FLOATS = 4;

/* How far outside the viewport a quad may sit and still be worth drawing. A tile
 * only partly on screen still has to be drawn, and extra pixels are free. */
const SCREEN_MARGIN = 64;

const VERTEX_SHADER = `
    attribute vec2 aCorner;
    attribute vec2 aOffset;
    attribute vec2 aSize;
    /* When on its arc a quad bobs: how many milliseconds into a cycle it starts,
     * and how long a cycle is. Zero period means this quad does not bob. */
    attribute vec2 aBounce;
    attribute vec4 aUv;
    attribute float aTint;
    /* Which layer of the texture array this quad samples. A texture of its own -
     * the extras' pack, a decoded image - is layer zero. */
    attribute float aLayer;

    uniform vec2 uViewportSize;

    /* Where the grid's first cell sits on screen. Tiles are stored in grid
     * coordinates and the scroll moves this uniform, so panning never rewrites the
     * vertex buffer - the same trick that lets the DOM composite a scroll for
     * free. */
    uniform vec2 uScrollOffset;
    /* The one clock every animation is timed against, in milliseconds, and how
     * tall the bounce it drives is. */
    uniform float uBounceTime;
    uniform float uBounceHeight;

    varying vec2 vUv;
    varying float vTint;
    varying float vLayer;

    void main() {
        vUv = aUv.xy + (aUv.zw - aUv.xy) * aCorner;
        vTint = aTint;
        vLayer = aLayer;

        /* Lifting a bobbing quad is a uniform write rather than a vertex rewrite,
         * which is what lets a row of them move without the buffer being touched.
         * The sine is evaluated per vertex rather than once per quad because a
         * shader cannot know it is the same for all six. */
        float period = aBounce.y;
        float wave = period > 0.0
            ? sin(6.28318530718 * (uBounceTime + aBounce.x) / period)
            : 0.0;
        vec2 screen = aOffset
            + aSize * aCorner
            + vec2(0.0, wave * uBounceHeight)
            - uScrollOffset;
        gl_Position = vec4(
            (screen.x / uViewportSize.x) * 2.0 - 1.0,
            1.0 - (screen.y / uViewportSize.y) * 2.0,
            0.0,
            1.0
        );
    }
`;

/* The in-construction tint: grayscale(0.5) sepia(0.5). */
const FRAGMENT_SHADER = `
    #ifdef GL_FRAGMENT_PRECISION_HIGH
        precision highp float;
    #else
        precision mediump float;
    #endif

    uniform sampler2D uTexture;

    varying vec2 vUv;
    varying float vTint;

    vec3 sepia(vec3 rgb) {
        return vec3(
            dot(rgb, vec3(0.393, 0.769, 0.189)),
            dot(rgb, vec3(0.349, 0.686, 0.168)),
            dot(rgb, vec3(0.272, 0.534, 0.131))
        );
    }

    void main() {
        vec4 texel = texture2D(uTexture, vUv);
        if (texel.a <= 0.0) discard;
        vec3 rgb = texel.rgb;
        if (vTint > 0.5) {
            rgb = mix(rgb, vec3(dot(rgb, vec3(0.299, 0.587, 0.114))), 0.5);
            rgb = mix(rgb, sepia(rgb), 0.5);
        }
        /* Straight alpha out, and straight alpha in: the texture is uploaded
         * unpremultiplied and the blend is premultiplied-in-place, so a
         * half-transparent edge is blended once rather than having its colour
         * scaled by its alpha twice. */
        gl_FragColor = vec4(rgb, texel.a);
    }
`;

/* `#version` has to be the first characters of the source, not the first line of
 * it: a shader that opens with a newline is rejected before anything else is
 * even looked at, and every `in` and `out` in it is then reported as an unknown
 * word. So these two - and only these two - open without the leading newline the
 * rest of the shaders in this file are indented with. */
const VERTEX_SHADER_ARRAY = `#version 300 es
    in vec2 aCorner;
    in vec2 aOffset;
    in vec2 aSize;
    in vec2 aBounce;
    in vec4 aUv;
    in float aTint;
    in float aLayer;

    uniform vec2 uViewportSize;
    uniform vec2 uScrollOffset;
    uniform float uBounceTime;
    uniform float uBounceHeight;

    out vec2 vUv;
    out float vTint;
    out float vLayer;

    void main() {
        vUv = aUv.xy + (aUv.zw - aUv.xy) * aCorner;
        vTint = aTint;
        vLayer = aLayer;

        float period = aBounce.y;
        float wave = period > 0.0
            ? sin(6.28318530718 * (uBounceTime + aBounce.x) / period)
            : 0.0;
        vec2 screen = aOffset
            + aSize * aCorner
            + vec2(0.0, wave * uBounceHeight)
            - uScrollOffset;
        gl_Position = vec4(
            (screen.x / uViewportSize.x) * 2.0 - 1.0,
            1.0 - (screen.y / uViewportSize.y) * 2.0,
            0.0,
            1.0
        );
    }
`;

const FRAGMENT_SHADER_ARRAY = `#version 300 es
    /* A sampler2DArray carries no default precision in the fragment language the
     * way sampler2D does - the defaults the spec lists stop at sampler2D and
     * samplerCube - so it names its own or the shader does not compile at all.
     * Highp, matching the float precision above: a texture coordinate in mediump
     * is ten bits of fraction over a 4096-wide sheet, which is a sample step of
     * four texels wherever the quad is not magnified. */
    #ifdef GL_FRAGMENT_PRECISION_HIGH
        precision highp float;
        precision highp sampler2DArray;
    #else
        precision mediump float;
        precision mediump sampler2DArray;
    #endif

    uniform sampler2DArray uTexture;

    in vec2 vUv;
    in float vTint;
    in float vLayer;

    out vec4 fragColor;

    vec3 sepia(vec3 rgb) {
        return vec3(
            dot(rgb, vec3(0.393, 0.769, 0.189)),
            dot(rgb, vec3(0.349, 0.686, 0.168)),
            dot(rgb, vec3(0.272, 0.534, 0.131))
        );
    }

    void main() {
        vec4 texel = texture(uTexture, vec3(vUv, vLayer), -0.5);
        if (texel.a <= 0.0) discard;
        vec3 rgb = texel.rgb;
        if (vTint > 0.5) {
            rgb = mix(rgb, vec3(dot(rgb, vec3(0.299, 0.587, 0.114))), 0.5);
            rgb = mix(rgb, sepia(rgb), 0.5);
        }
        fragColor = vec4(rgb, texel.a);
    }
`;

/* The bake, composited back over the canvas with one quad. Written in GLSL ES
 * 1.00 on purpose: a WebGL 1 context compiles these unchanged, and the blit is
 * the same two triangles whichever context the rest of the renderer runs on.
 * Highp is not optional - a mediump UV over a drawing buffer thousands of pixels
 * wide lands on quantised texture coordinates, which reads as the screen having
 * been resampled through a sieve. */
const BLIT_VERTEX_SHADER = `
    attribute vec2 aPosition;

    varying vec2 vUv;

    void main() {
        /* The framebuffer texture is written by the same vertex stage the tiles
         * are, which puts the screen's top row at the top of the texture, so the
         * blit needs no flip: clip space and the texture run the same way round. */
        vUv = aPosition * 0.5 + 0.5;
        gl_Position = vec4(aPosition, 0.0, 1.0);
    }
`;

const BLIT_FRAGMENT_SHADER = `
    #ifdef GL_FRAGMENT_PRECISION_HIGH
        precision highp float;
    #else
        precision mediump float;
    #endif

    uniform sampler2D uTexture;

    varying vec2 vUv;

    void main() {
        gl_FragColor = texture2D(uTexture, vUv);
    }
`;

const CONTEXT_OPTIONS = {
    alpha: false,
    premultipliedAlpha: false,
    antialias: false,
    depth: false,
    stencil: false,
    preserveDrawingBuffer: false,
    powerPreference: 'low-power',
};

/* Whether the static half of the screen is composited through the bake instead
 * of redrawn every frame.
 *
 * The trade is one textured quad plus a framebuffer against the fill rate of the
 * tiles that did not move, so which side wins depends on where a machine spends
 * its frame: a fill-rate-bound one - a retina drawing buffer, a GPU asked for
 * five million shaded pixels it mostly already drew - saves, and one where every
 * GL call costs the same however few pixels it touches saves less or nothing.
 * It is one line to turn off, and the checks below are the ones that say which
 * machine this is. */
const USE_STATIC_LAYER = true;

/* Fixed so the shader sources and the vertexAttribPointer calls cannot drift apart
 * about which slot is which. */
const ATTRIBUTE_CORNER = 0;
const ATTRIBUTE_OFFSET = 1;
const ATTRIBUTE_SIZE = 2;
const ATTRIBUTE_BOUNCE = 3;
const ATTRIBUTE_UV = 4;
const ATTRIBUTE_TINT = 5;
const ATTRIBUTE_LAYER = 6;
const ATTRIBUTE_NAMES = ['aCorner', 'aOffset', 'aSize', 'aBounce', 'aUv', 'aTint', 'aLayer'];

/* The two triangles of a unit quad, as corner coordinates. */
const QUAD_CORNERS = new Float32Array([
    0, 0, 1, 0, 1, 1, 0, 1,
]);

/* imageName -> frame record, once the atlases have been uploaded. */
let atlasRecords = new Map();

/* The atlas index, kept so a restored context can rebuild its records without
 * reading anything again. */
let atlasIndex = null;

/* The atlas images in atlas-id order, and the textures uploaded from them.
 *
 * The images are decoded on demand and kept, because a restored context re-uploads
 * from them rather than decoding again. The textures are uploaded on demand too
 * and released again, so only the atlases the visible tiles actually sample are
 * resident - which is two or three of them, not the whole set.
 *
 * Images the atlas index does not carry - the building art a mod adds at load
 * time - are decoded with ImageDecoder in a worker and packed into an atlas of
 * their own at startup, so a tile does not care where its picture came from. */
let atlasImages = [];
let atlasTextures = [];

/* Atlas ids in least-recently-used order, for the eviction below. */
let atlasOrder = [];

/* When each atlas was last drawn, by atlas id, on the same performance.now() the
 * animation clock reads. The order says which of two atlases is the worse one to
 * lose; only a time says whether losing it costs a re-upload on the next frame. */
let atlasTouchedAt = [];

/* How many atlases may be resident at once, and how long one may go undrawn
 * before it is released.
 *
 * A screen of a castle draws more atlases than three: its own tiles, the empty
 * room behind a tile of each size it shows, the tunnel art and its border, the
 * wall-connection sprites - and each image decoded from outside the index is an
 * atlas of its own on top of all that. So the count is the backstop and not the
 * rule: an atlas the screen draws every frame is never released, because going
 * and coming straight back is a 4096-square texture re-uploaded on every frame.
 * What is released is what has not been drawn for a while, which is the case the
 * limit was written for in the first place. */
let atlasResidentLimit = 3;
const ATLAS_IDLE_MS = 1000;

/* Room for atlases on top of the index's own. An image decoded from outside the
 * index has a texture of its own, so a session with mod art needs more of them
 * than the index carries. */
const DECODED_ATLAS_HEADROOM = 4;

/* The index's atlases grouped by the size of their texture, one group per size,
 * uploaded together as a single TEXTURE_2D_ARRAY.
 *
 * A screen of a castle draws several sheets, and drawing them as separate
 * textures costs one draw call each: on a machine where a call is expensive that
 * is the whole frame. One array holds every sheet of one size, the layer a quad
 * samples rides in its vertex data, and the whole set draws in one call - the
 * seven 4096-square building sheets, the tile art, the tunnel and every wall
 * connection alike. On a WebGL 1 context there is no array sampler to compile,
 * so every atlas keeps a texture of its own and the grouping is inert. */
let atlasArrayGroups = [];
let atlasGroupOf = new Int32Array(0);
let atlasArrayLayer = new Int32Array(0);

/* Whether the context can sample those arrays at all. */
let usingArrays = false;

/* Set when no WebGL context could be had and the canvas fell back to a 2D one.
 * The tile list, the atlases and the camera are the same either way; only the
 * rasterization differs - see drawTiles2D. */
let using2D = false;
let ctx2d = null;

function groupOf(atlasId) {
    if (!usingArrays || atlasId < 0 || atlasId >= atlasGroupOf.length) {
        return -1;
    }
    return atlasGroupOf[atlasId];
}

/* The bucket an atlas's quads are counted in: its group as one shared texture,
 * or the atlas itself as a texture of its own. */
function identityOf(atlasId) {
    const group = groupOf(atlasId);
    return group === -1 ? atlasArrayGroups.length + atlasId : group;
}

/* Which layer of its texture an atlas's quads sample. Zero for everything that
 * is not a member of a shared array. */
function arrayLayerOf(atlasId) {
    if (atlasId < 0 || atlasId >= atlasArrayLayer.length) {
        return 0;
    }
    return atlasArrayLayer[atlasId];
}

function atlasBucketCount() {
    return atlasArrayGroups.length + Math.max(1, atlasTextures.length);
}

/* Decodes in flight, by atlas id, so a tile asking for one twice waits once. */
const atlasLoading = new Map();

/**
 * Upload whatever a texture source actually is.
 *
 * Three kinds are in atlasImages, and the only thing that tells them apart is the
 * kind itself: the bitmap a sheet was decoded into, the frames of an image decoded
 * at runtime, and a canvas the tile extras rasterized onto: a slot circle or a
 * resource icon. A bitmap and a canvas are both things texImage2D takes,
 * so the two of them share one upload and only the frames are different.
 */
function createTextureFor(source, pixelated) {
    if (Array.isArray(source)) {
        return createFrameAtlasTexture(source, pixelated);
    }
    return createAtlasTexture(source, pixelated);
}

/**
 * Make an atlas resident, decoding and uploading it if it is not already.
 *
 * Returns false when the atlas is not usable yet, which means its tiles are
 * skipped for that frame and drawn on the one where it arrived - the same
 * not-yet-resident case a texture makes on its first frame anywhere.
 */
function ensureAtlasResident(atlasId, now) {
    if (using2D) {
        /* Nothing is uploaded on a 2D canvas: an atlas is resident once its image
         * is decoded, and drawTiles2D reads that image directly. */
        if (!atlasImages[atlasId]) {
            loadAtlas(atlasId);
            return false;
        }
        touchAtlas(atlasId, now);
        return true;
    }

    if (atlasTextures[atlasId]) {
        touchAtlas(atlasId, now);
        return true;
    }

    const image = atlasImages[atlasId];
    if (!image) {
        loadAtlas(atlasId);
        return false;
    }

    try {
        const groupIndex = groupOf(atlasId);
        if (groupIndex === -1) {
            atlasTextures[atlasId] = createTextureFor(atlasImages[atlasId], pixelatedFilter);
        } else {
            uploadAtlasLayer(atlasArrayGroups[groupIndex], atlasId, atlasImages[atlasId]);
        }
        invalidateBake();
        touchAtlas(atlasId, now);
        evictAtlases(now);
        return true;
    } catch (error) {
        console.error('uploading atlas ' + atlasId + ' failed:', error);
        return false;
    }
}

function touchAtlas(atlasId, now) {
    const at = atlasOrder.indexOf(atlasId);
    if (at !== -1) {
        atlasOrder.splice(at, 1);
    }
    atlasOrder.push(atlasId);
    atlasTouchedAt[atlasId] = now;
}

/**
 * Release the atlases that have not been drawn for a while.
 *
 * Walked from the least recently drawn, and stopped by the first atlas that is
 * neither idle nor over the budget - so an atlas this frame drew is not a
 * candidate, and the walk costs one comparison while nothing has gone stale.
 *
 * The pack the tile extras are drawn from is stepped over rather than released. It
 * is one slot for every circle and icon on screen; letting it go would
 * re-upload the lot, and re-uploading is the cost the pack exists to avoid.
 *
 * A texture array is shared by every atlas of its size, so it cannot be released
 * atlas by atlas: an atlas deleted out from under the others would leave them
 * holding a texture that samples as nothing. It goes when the last atlas drawn
 * from it has been idle, and takes its members with it - which is why the walk
 * restarts after releasing one, the atlas order having changed under it.
 */
function evictAtlases(now) {
    if (using2D) {
        /* The decoded images are what the 2D path draws; there is no texture to
         * release, and the set of them is bounded by the atlas index. */
        return;
    }

    let at = 0;
    let released = 0;
    while (at < atlasOrder.length) {
        const atlasId = atlasOrder[at];
        if (atlasId === packAtlas) {
            at++;
            continue;
        }

        const groupIndex = groupOf(atlasId);
        if (groupIndex !== -1) {
            const group = atlasArrayGroups[groupIndex];
            let active = false;
            for (const member of group.members) {
                if (now - (atlasTouchedAt[member] || 0) < ATLAS_IDLE_MS) {
                    active = true;
                    break;
                }
            }
            if (!active) {
                releaseAtlasArray(group);
                for (const member of group.members) {
                    const position = atlasOrder.indexOf(member);
                    if (position !== -1) {
                        atlasOrder.splice(position, 1);
                        released++;
                    }
                }
                invalidateBake();
                at = 0;
                continue;
            }
            at++;
            continue;
        }

        const idle = now - (atlasTouchedAt[atlasId] || 0) >= ATLAS_IDLE_MS;
        if (!idle && atlasOrder.length - released <= atlasResidentLimit) {
            return;
        }
        atlasOrder.splice(at, 1);
        released++;
        if (atlasTextures[atlasId]) {
            gl.deleteTexture(atlasTextures[atlasId]);
            atlasTextures[atlasId] = null;
            invalidateBake();
        }
    }
}

/**
 * Decode one atlas in the background.
 *
 * The sheets are the heaviest images the page loads - several megabytes of 4096
 * square WebP each - so the decode is worth arranging rather than accepting, and
 * there are two things to arrange about it.
 *
 * The first is where it runs. Asking the browser for one with an <img> publishes
 * it as an image the document never looks at, and the image pipeline is free to
 * defer decoding those. So the decode goes to
 * scripts/webgl-renderer-image-decoder-worker.js instead - the same worker the
 * runtime-decoded mod art already uses - which fetches the file itself and hands
 * back one ImageBitmap. A worker's decode is not the image pipeline's to defer,
 * it is not on the thread the frames are drawn from, and a bitmap is something
 * texImage3D uploads as happily as an image.
 *
 * The second is how many at once. Each in flight is a worker of its own and 64 MB
 * of decoded pixels, so the set is decoded a few at a time rather than all seven
 * together: the few still overlap, which is what the wait being the slowest of
 * three rather than the sum of all seven depends on, while the worker count and
 * the peak decoded bytes stay bounded.
 */
function loadAtlas(atlasId) {
    if (atlasLoading.has(atlasId)) {
        return atlasLoading.get(atlasId);
    }

    const fileName = atlasIndex.atlases[atlasId];
    if (!fileName) {
        return Promise.resolve();
    }

    const url = imageUrlOf(fileName);

    const pending = new Promise(resolve => {
        atlasDecodeQueue.push({atlasId: atlasId, url: url, release: resolve});
        fillAtlasDecodeQueue();
    });

    atlasLoading.set(atlasId, pending);
    return pending;
}

/* The atlases still waiting for a decode, and how many are decoding. */
const atlasDecodeQueue = [];
let atlasDecodesInFlight = 0;
const ATLAS_DECODE_CONCURRENCY = 3;

/* Start as many of the waiting decodes as there is room for, and keep starting
 * them as they finish. */
function fillAtlasDecodeQueue() {
    while (atlasDecodesInFlight < ATLAS_DECODE_CONCURRENCY && atlasDecodeQueue.length > 0) {
        const job = atlasDecodeQueue.shift();
        atlasDecodesInFlight++;
        decodeAtlasSheet(job).finally(() => {
            atlasDecodesInFlight--;
            fillAtlasDecodeQueue();
        });
    }
}

/**
 * Decode one sheet and hold it, or hold nothing and say so.
 *
 * The bitmap is kept rather than dropped after it is uploaded, because a context
 * that is lost has to be re-uploaded and a second decode of a 4096 square sheet
 * is not a cost worth paying twice.
 */
async function decodeAtlasSheet(job) {
    const {atlasId, url, release} = job;
    try {
        const frames = await decodeBuildingFrames(url);
        if (frames.length === 0) {
            throw new Error('no frames decoded');
        }
        atlasImages[atlasId] = frames[0].bitmap;
    } catch (error) {
        console.error('building atlas ' + url + ' could not be decoded; re-run '
            + 'tools/atlas-generator.py (a url the atlas index no longer names is a'
            + ' stale index):', error);
        atlasImages[atlasId] = null;
    }
    markDirty();
    release();
}

/**
 * Decode every atlas the grid's art is packed into, as soon as it can.
 *
 * Only those, and not the whole index: the portrait sheets and the resource sheet
 * are never sampled by this renderer - see buildAtlasArrayGroups - so decoding
 * them up front buys nothing but a queue the sheets the tiles are actually drawn
 * from then have to wait their turn in. What is drawn from them is DOM, which
 * fetches it itself as a background-image, and scripts/_atlas-preload.js has
 * already put these sheets on the wire by the time this runs - which is why the
 * decoders start with the bytes already in hand.
 */
function loadTileAtlases(index) {
    for (const atlasId of tileAtlasIds(index)) {
        loadAtlas(atlasId);
    }
}

/* Path of the worker that decodes one image, listed in manifest.json beside the
 * scripts that use it.
 *
 * The worker is created at runtime, so play.html's data-manifest pass cannot
 * rewrite this string the way it rewrites the module scripts. The fingerprinted
 * name is therefore read from the <meta> that pass does rewrite; the plain name
 * is the fallback for a working tree that was never fingerprinted. */
const DECODER_WORKER_NAME = 'scripts/webgl-renderer-image-decoder-worker.js';
const DECODER_WORKER_URL =
    document.getElementById('decoder-worker')?.content || DECODER_WORKER_NAME;

/**
 * The URL a building image is read from.
 *
 * Absolute, because the worker that fetches it has no document to resolve a
 * relative URL against: inside scripts/webgl-renderer-image-decoder-worker.js,
 * `buildings/x.gif` asks for scripts/buildings/x.gif. The atlas index is read on
 * the main thread, so that path stays relative as it is.
 */
function imageUrlOf(imageName) {
    if (imageName.indexOf('http') !== -1) {
        return new URL(imageName, document.baseURI).href;
    }
    return new URL(imageName, document.baseURI).href;
}

/**
 * Decode and pack every building image the atlas index does not carry.
 *
 * The prefabs are the list the index was built from, so an image named by one of
 * them and absent from the index is one a mod added. Each is fetched from the
 * same place a prefab image is, decoded in a worker, and packed into an atlas
 * record, so the draw path treats it exactly like a packed building - which is
 * the point: the renderer does not know, and must not care, where a sprite came
 * from.
 */
async function registerModImages() {
    if (!PrefabBuildings || !atlasIndex) {
        return;
    }

    const missing = new Map();
    for (const prefabId of Object.keys(PrefabBuildings)) {
        const imageNames = PrefabBuildings[prefabId].imageName;
        if (!Array.isArray(imageNames)) {
            continue;
        }
        for (const imageName of imageNames) {
            if (typeof imageName !== 'string' || imageName === TRANSPARENT_IMAGE_NAME) {
                continue;
            }
            if (atlasRecords.has(imageName) || missing.has(imageName)) {
                continue;
            }
            missing.set(imageName, imageUrlOf(imageName));
        }
    }

    if (missing.size === 0) {
        return;
    }

    console.log('WebGL building renderer: decoding ' + missing.size + ' image(s) the atlas index does not carry');
    for (const [imageName, url] of missing) {
        try {
            await buildImageRecord(imageName, url);
        } catch (error) {
            console.error('WebGL building renderer: ' + url + ' could not be packed:', error);
        }
    }
}

/* Decoders with nothing to do, kept ready so a frame that arrives while several
 * tiles are still waiting has somewhere to go. */
const decoderPool = [];
const decoderWaiters = new Map();
const decoderPending = new Map();
let nextDecoderJobId = 1;

/* The frames each runtime image was packed from, held so a restored context can
 * rebuild its record without decoding it again. */
const runtimeRecords = new Map();

/** Decode one building image into frames the renderer can upload. */
function decodeBuildingFrames(url) {
    const existing = decoderPending.get(url);
    if (existing) {
        return existing;
    }

    const pending = (async () => {
        try {
            const worker = decoderPool.pop();
            const rented = worker === undefined ? await startDecoder() : worker;
            const jobId = nextDecoderJobId++;

            const frames = await new Promise((resolve, reject) => {
                decoderWaiters.set(jobId, {resolve, worker: rented});
                rented.postMessage({id: jobId, url});
            });

            return frames;
        } catch (error) {
            console.error('WebGL building renderer: ' + url + ' could not be decoded:', error);
            return [];
        }
    })();

    decoderPending.set(url, pending);
    return pending;
}

async function startDecoder() {
    const worker = new Worker(DECODER_WORKER_URL);

    worker.onmessage = event => {
        const {id, frames, error} = event.data;
        const waiter = decoderWaiters.get(id);
        if (!waiter) {
            return;
        }
        decoderWaiters.delete(id);
        decoderPool.push(waiter.worker);

        if (error) {
            console.warn('WebGL building renderer: ' + id + ' could not be decoded:', error);
            waiter.resolve([]);
            return;
        }
        waiter.resolve(frames);
    };

    worker.onerror = error => {
        console.error('WebGL building renderer: the image decoder failed:', error);
        for (const [id, waiter] of decoderWaiters) {
            decoderWaiters.delete(id);
            waiter.resolve([]);
        }
        worker.terminate();
    };

    return worker;
}

/**
 * Decode one image if it is not already built, and give it a record.
 *
 * The decode is kept separate from the record itself so a context restore can
 * rebuild a record from frames it already has, without fetching anything again.
 */
async function buildImageRecord(imageName, url) {
    if (atlasRecords.has(imageName)) {
        return true;
    }

    const frames = await decodeBuildingFrames(url);
    if (frames.length === 0) {
        return false;
    }

    addImageRecord(imageName, frames);
    return true;
}

/* How wide a decoded image's frames are packed, the width the generator packs
 * its atlases into. It caps how many frames fit in a row. */
const FRAME_PACK_WIDTH = 4096;

/**
 * How the frames of one image are laid out in the texture they are packed into.
 *
 * The texture and the record are both derived from this one answer, because a
 * texture whose layout disagrees with the record's UVs puts every frame somewhere
 * other than where the record says it is.
 */
function frameLayout(frames) {
    const frameWidth = frames[0].bitmap.width;
    const frameHeight = frames[0].bitmap.height;
    const columns = Math.max(1, Math.min(frames.length, Math.floor(FRAME_PACK_WIDTH / frameWidth)));
    const rows = Math.ceil(frames.length / columns);
    return {
        columns: columns,
        rows: rows,
        width: columns * frameWidth,
        height: rows * frameHeight,
    };
}

/**
 * Give a decoded image an atlas, a record, and a texture.
 *
 * The record is built first and the atlas uploaded second, because a record the
 * draw path can see before its texture exists asks for the upload itself, which
 * is the same path a packed atlas takes the first time it is requested.
 */
function addImageRecord(imageName, frames) {
    if (atlasRecords.has(imageName)) {
        return;
    }

    const atlasId = atlasTextures.length;
    atlasTextures.push(null);
    atlasImages.push(frames);
    atlasOrder.push(atlasId);

    const frameWidth = frames[0].bitmap.width;
    const frameHeight = frames[0].bitmap.height;
    const layout = frameLayout(frames);
    const frameUv = new Float32Array(frames.length * 4);

    const starts = new Float64Array(frames.length);
    let total = 0;
    for (let i = 0; i < frames.length; i++) {
        starts[i] = total;
        total += frames[i].duration;
    }

    for (let frame = 0; frame < frames.length; frame++) {
        const column = frame % layout.columns;
        const row = (frame - column) / layout.columns;
        const left = (column * frameWidth) / layout.width;
        const top = (row * frameHeight) / layout.height;
        frameUv[frame * 4 + 0] = left;
        frameUv[frame * 4 + 1] = top;
        frameUv[frame * 4 + 2] = left + frameWidth / layout.width;
        frameUv[frame * 4 + 3] = top + frameHeight / layout.height;
    }

    const record = {
        atlas: atlasId,
        frames: frames.length,
        x: 0,
        y: 0,
        w: frameWidth,
        h: frameHeight,
        cols: layout.columns,
        rows: layout.rows,
        atlasW: layout.width,
        atlasH: layout.height,
        animated: frames.length > 1,
        opaque: false,
        total: total,
        starts: starts,
        frameUv: frameUv,
        lastFrame: -1,
        visible: false,
        entries: [],
    };
    record.identity = identityOf(record.atlas);
    record.arrayLayer = arrayLayerOf(record.atlas);
    atlasRecords.set(imageName, record);
    runtimeRecords.set(imageName, frames);

    ensureAtlasResident(atlasId, performance.now());
    markDirty();
}

/* True once the renderer owns the tile images. Only set with a context and a
 * usable atlas index, so the DOM image stays the answer for anything else. */
let rendererActive = false;

/* Whether the game has started, which is what the canvas waits for.
 *
 * Everything the renderer downloads, decodes and builds up to that point - the
 * atlas index, the atlases themselves, the context, the programs, the records -
 * is worth having before the first tile exists, because it is a head start over
 * waiting for the start event to ask for it. A frame is not: there is no grid to
 * draw before the start event, so drawing one is a pass over nothing, and joining
 * the canvas to a grid that is about to be rebuilt drops the placeholders the
 * tiles are still using. So the canvas is attached, and the loop is only kicked,
 * once the start event has been seen - by the listener below, or by the end of
 * init() finding that it already fired. */
let gameStarted = false;

/* The one texture the tile extras are packed into, its atlas id, the version of it
 * that is uploaded, and the record its quads are drawn by.
 *
 * A circle and an icon are all small canvases; drawing them by giving each its own
 * texture would mean a few dozen textures on a castle screen - a bind and a draw
 * call each every frame, and a resident set large enough that the budget below
 * would throw most of them away and upload them again the next frame.
 * scripts/webgl-renderer-overlays.js packs them instead, so one texture serves all of them. */

let packAtlas = -1;
let packTexture = null;
let packVersion = -1;
/* The pack has changed since it was uploaded: one upload per frame carries every
 * sprite placed in it, rather than one per sprite. */
let packDirty = false;
/* The record the packed sprites are drawn by. Its atlas id and its size are set
 * when the pack is first used, because both are properties of the pack rather
 * than constants: the size in particular is the pack canvas's, which is what a
 * UV rectangle of one is a fraction of. */
const packRecord = {atlas: -1, atlasW: 1, atlasH: 1, identity: 0, arrayLayer: 0};

/* Which rebuild last touched each texture the renderer draws, so a texture a
 * hundred quads use is moved to the front of the resident order once and not a
 * hundred times. */
let spriteTouchPass = 0;
const spriteTouchedAt = new Map();

let canvas = null;
let gl = null;
let program = null;
let uniformViewport = null;
let uniformScroll = null;
let uniformTexture = null;
let uniformBounceTime = null;
let uniformBounceHeight = null;
/* Two, because the vertex is split over a buffer that holds what a tile is and a
 * buffer that holds what it shows - see STATIC_FLOATS above. */
let geometryBuffer = null;
let frameBuffer = null;
let indexBuffer = null;
/* The bake: what the tiles that did not move last frame looked like, and the
 * framebuffer it was drawn into. Named apart from frameBuffer above, which is
 * the dynamic half of the vertex buffer and has nothing to do with this. */
let bakeFramebuffer = null;
let bakeTexture = null;
let bakeWidth = 0;
let bakeHeight = 0;
/* Whether the framebuffer still holds the tiles as they are now - the same
 * vertices, at the same scroll, of the same size, over the same textures.
 * Everything that can make the baked picture out of date clears it; the frame
 * that finds it clear draws the still tiles into the framebuffer again.
 *
 * And whether this frame moved the camera, which is a different thing: the bake
 * is a picture of one scroll position, and a pan is a run of frames each of
 * which moved it again. Re-baking for every frame of a pan costs more than the
 * plain redraw the pan would otherwise have done, so a pan draws the plain way
 * and the bake is remade on the first frame that stands still. */
let bakeValid = false;
let bakePanned = false;
/* The program and the buffer the bake is composited back with. */
let blitProgram = null;
let blitBuffer = null;
let uniformBlitTexture = null;
const BLIT_POSITION = 7;

/* The texture currently bound, so a bucket can tell that the run before it already
 * bound the one it needs. The buckets are ordered by layer first, so a texture that
 * serves several layers - the extras' pack serves three - is otherwise bound once
 * per layer, and a bind is a driver round trip the rasterizer does not need. */
let boundTexture = null;

let entryCapacity = 0;
let staticBufferBytes = 0;
let dynamicBufferBytes = 0;
let vertices = null;
let frameData = null;

/* Whether the static half of the vertex buffer still holds the order and the
 * rectangles the current tiles map to. An animation advance with the grid
 * unchanged leaves it true, and only the frame data is rewritten; anything that
 * moves a tile sets it false again. */
let buffersFull = false;

let entryRect = null;
let entryUv = null;
let entryAtlas = null;
let entryIdentity = null;
let entryArrayLayer = null;
let entryTint = null;
let entryLayer = null;
/* Which bucket each quad's run lives in: its layer, its atlas's texture and
 * whether it moves between frames, packed into one index. */
let entryBucket = null;
/* The quads that change between frames without the grid changing: a frame of an
 * animated image turning over, a bobbing icon. These are the ones the bake does
 * not hold, so they are drawn over it on every frame while everything else is
 * composited back from it. */
let entryHot = null;
/* An animated record makes a tile hot: a tile whose art turns over has to be
 * redrawn, and so does everything sitting on top of it - its wall connections and
 * its extras - or the bake would show them underneath the new frame. */
let entryOrder = null;
/* When each entry bobs, as the phase and the period in milliseconds the shader
 * needs: [0, 0] for everything that does not bounce. One pair per entry rather
 * than one per vertex, because all six vertices of a quad bob together. */
let entryBounce = null;
/* How tall one bounce is, in pixels, from the cell size - see syncGeometry. */
let bouncePixels = 0;
/* The moment the bounce is timed against, which stops moving when the game does. */
let bounceTime = 0;
/* The moment the building animations are timed against, which stops moving when
 * the game does - and it has to, or a pause does not hold: the wall clock while
 * the game ticks, and standing still while it does not, like bounceTime beside
 * it. A rebuild then takes the frame the game was paused on, and the tiles
 * arriving agree with the tiles that never left. */
let animationClock = 0;
/* How many bouncers this pass drew, which is what makes the next wake a short one
 * rather than an idle one. */
let bounceCount = 0;

/* The device pixel ratio as of the current rebuild, read once in buildTiles so
 * the per-tile overlay code does not ask the window for it on every building. */
let buildPixelRatio = 1;

/* The pack record resolved once per rebuild, so the append path does not look it
 * up again for every tile that carries extras. */
let buildPackRecord = null;

/* Set while one building's quads are being appended: whether any of them moves
 * between frames. markBuildingHotness then has only one pass to make. */
let tileHot = false;

/* Every phase actually handed out, so the array above has something to copy. */
let atlasCounts = null;
let atlasStarts = null;

/* The grouping drawTiles produced for the last rebuild. It depends on the quad
 * list alone, so an animation-only frame reuses it instead of re-bucketing every
 * quad. */
let groupingValid = false;
let groupedTotalVertices = 0;
let groupedColdLimit = 0;
let groupedHotStart = 0;
let neededAtlasIds = [];

/* Wake handles, one at a time. A frame is requested by the display when the next
 * change is close enough to be worth aligning to it, and a timeout is used when
 * it is far enough out that waiting costs less than redrawing, so an idle canvas
 * costs no composites at all. */
let frameHandle = null;
let timeoutHandle = null;

/* Where #grid-area's padding box sits in the document, and where its first grid
 * cell starts inside it. These are document coordinates, so they change only when
 * the layout does - a zoom, a resize, a tile added - and NOT when the document
 * scrolls. The scroll is applied separately, per frame, as a uniform and as a
 * transform on the canvas, which is what keeps a pan off the CPU. */
let gridDocumentX = 0;
let gridDocumentY = 0;
let gridPaddingLeft = 0;
let viewportWidth = 0;
let viewportHeight = 0;
let lastCellSize = -1;
let lastPixelSize = '';
let lastTransform = '';

let pixelatedFilter = false;

/* Set by whatever changed the picture - a zoom, a resize, a built or demolished
 * tile, a restored context - which is to say by anything that changes the vertex
 * buffer. A pan is not here: it moves a uniform, not the buffer. */
let drawDirty = false;

/* Set by a scroll, which moves the uScrollOffset uniform and the canvas
 * transform and nothing else. Kept apart from drawDirty so a pan does not run
 * syncGeometry, buildTiles and writeVertices - the rebuild the buffer comment
 * above says a pan is not. */
let scrollDirty = false;

/* Set when the clock moved an image to a frame the buffer does not hold yet. */
let animationDirty = false;

/* How many tiles are in the buffer, kept so a frame that changes nothing neither
 * rebuilds nor re-counts them. */
let tileCount = 0;

/* The camera sample the renderer draws from. It is read from the camera module
 * when OnCameraMove fires, so a frame never has to read layout or scroll. */
let cachedScrollX = 0;
let cachedScrollY = 0;
let cachedZoom = 1;

/* The offset currently presented, so a frame that has not moved since the last
 * one writes neither the uniform nor the transform. */
let scrollOffsetX = 0;
let scrollOffsetY = 0;
let appliedZoom = 1;

/* The uniform values already written, so a frame that changes nothing else does
 * not write the same uniform again. NaN means the current program has not been
 * written yet. */
let uniformScrollX = Number.NaN;
let uniformScrollY = Number.NaN;
let uniformViewportWidth = Number.NaN;
let uniformViewportHeight = Number.NaN;
let uniformBounceTimeValue = Number.NaN;
let uniformBounceHeightValue = Number.NaN;

/** The camera position in world-layout pixels, without touching layout. */
export function currentScrollPosition() {
    return {x: cachedScrollX, y: cachedScrollY};
}

function readCamera() {
    const position = currentCameraPosition();
    cachedScrollX = position.x;
    cachedScrollY = position.y;
    cachedZoom = currentCameraZoom();
}

/* Which images were drawn the last time the canvas was built. Kept so the
 * per-frame check for an animation advance only looks at the images that are
 * actually on screen, and so the next wake can be timed to the soonest of them
 * instead of to the display. */
let visibleRecords = [];

async function init() {
    document.addEventListener('OnGameStart', onGameStart);

    if (!createContext()) {
        return;
    }

    try {
        initializeGL();
    } catch (error) {
        console.error('WebGL building renderer is off, its shaders will not compile:', error);
        releaseContext();
        return;
    }

    let index;
    try {
        index = await loadAtlasIndex();
        if (!index || !Array.isArray(index.atlases) || index.atlases.length === 0 ||
            !Array.isArray(index.atlasSizes) || index.atlasSizes.length !== index.atlases.length ||
            !index.atlases.every(name => typeof name === 'string') ||
            !index.atlasSizes.every(size => size > 0) ||
            !index.images) {
            throw new Error('the index carries no usable atlas list');
        }
    } catch (error) {
        console.error('WebGL building renderer is off, its atlas index is unusable:', error);
        releaseContext();
        return;
    }

    atlasIndex = index;
    atlasImages = new Array(index.atlases.length).fill(null);
    atlasTextures = new Array(index.atlases.length).fill(null);
    atlasTouchedAt = [];
    atlasResidentLimit = index.atlases.length + DECODED_ATLAS_HEADROOM;
    buildAtlasArrayGroups(index);

    atlasOrder = [];
    loadTileAtlases(index);

    try {
        atlasRecords = buildAtlasRecords(index);
    } catch (error) {
        console.error('WebGL building renderer is off, it could not build its textures:', error);
        releaseContext();
        return;
    }

    if (atlasRecords.size === 0) {
        console.error('WebGL building renderer is off, the atlas index maps no images');
        releaseContext();
        return;
    }

    readCamera();

    registerListeners();
    rendererActive = true;

    registerModImages();

    if (gameStarted) {
        attachCanvas();
    }
    markDirty();
}

/* The context goes on the canvas that is later attached to the grid, because a WebGL
 * context belongs to the element it was created from and drawing to any other canvas
 * would go nowhere at all.
 *
 * The element is not attached yet - no tile exists at this point, so it only has to
 * join the grid once there is a grid to put it in, which is what attachCanvas does on
 * OnGameStart. Nothing created here is visible before that, so the only thing a
 * caller has to undo after a failure here is the context itself, which
 * releaseContext handles. */
function createContext() {
    const element = document.createElement('canvas');
    for (const type of ['webgl2', 'webgl', 'experimental-webgl']) {
        const context = element.getContext(type, CONTEXT_OPTIONS);
        if (context) {
            gl = context;
            canvas = element;
            canvas.id = 'grid-area-canvas';
            canvas.className = 'grid-area-canvas';
            canvas.setAttribute("inert", "");
            canvas.ariaHidden = 'true';
            canvas.userSelect = 'none';
            canvas.draggable = false;
            return true;
        }
    }

    /* No WebGL at all: the same tile list is drawn with a 2D context instead,
     * so the grid keeps its art rather than going blank. */
    const context2d = element.getContext('2d', {alpha: false});
    if (context2d) {
        using2D = true;
        ctx2d = context2d;
        canvas = element;
        canvas.id = 'grid-area-canvas';
        canvas.className = 'grid-area-canvas';
        canvas.setAttribute("inert", "");
        canvas.ariaHidden = 'true';
        canvas.userSelect = 'none';
        canvas.draggable = false;
        return true;
    }

    console.warn('Building renderer is off, neither a WebGL nor a 2D context is available');
    return false;
}

function releaseContext() {
    if (gl) {
        if (program) {
            gl.deleteProgram(program);
        }
        if (geometryBuffer) {
            gl.deleteBuffer(geometryBuffer);
        }
        if (frameBuffer) {
            gl.deleteBuffer(frameBuffer);
        }
        if (indexBuffer) {
            gl.deleteBuffer(indexBuffer);
        }
        if (blitProgram) {
            gl.deleteProgram(blitProgram);
        }
        if (blitBuffer) {
            gl.deleteBuffer(blitBuffer);
        }
        if (bakeFramebuffer) {
            gl.deleteFramebuffer(bakeFramebuffer);
        }
        if (bakeTexture) {
            gl.deleteTexture(bakeTexture);
        }
        for (const texture of atlasTextures) {
            if (texture) {
                gl.deleteTexture(texture);
            }
        }
    }
    program = null;
    geometryBuffer = null;
    frameBuffer = null;
    indexBuffer = null;
    blitProgram = null;
    blitBuffer = null;
    bakeFramebuffer = null;
    bakeTexture = null;
    bakeWidth = 0;
    bakeHeight = 0;
    bakeValid = false;
    boundTexture = null;
    atlasTextures = [];
    atlasRecords = new Map();
    atlasImages = [];
    atlasOrder = [];
    atlasTouchedAt = [];
    emptyRoomRecords.clear();
    wallRecords.clear();
    groupingValid = false;
    if (gl && packTexture) {
        gl.deleteTexture(packTexture);
    }
    packTexture = null;
    packVersion = -1;
    packAtlas = -1;
    packRecord.atlas = -1;
    packRecord.atlasW = 1;
    packRecord.atlasH = 1;
    resetAtlasArrayGroups();
    gl = null;
    using2D = false;
    ctx2d = null;
    canvas = null;
}

function compileShader(type, source) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
        const log = gl.getShaderInfoLog(shader);
        gl.deleteShader(shader);
        throw new Error('shader compile failed: ' + log);
    }
    return shader;
}

function createProgram(vertexSource, fragmentSource) {
    const vertex = compileShader(gl.VERTEX_SHADER, vertexSource);
    const fragment = compileShader(gl.FRAGMENT_SHADER, fragmentSource);
    const handle = gl.createProgram();
    gl.attachShader(handle, vertex);
    gl.attachShader(handle, fragment);

    for (let i = 0; i < ATTRIBUTE_NAMES.length; i++) {
        gl.bindAttribLocation(handle, i, ATTRIBUTE_NAMES[i]);
    }
    gl.linkProgram(handle);

    gl.deleteShader(vertex);
    gl.deleteShader(fragment);

    if (!gl.getProgramParameter(handle, gl.LINK_STATUS)) {
        const log = gl.getProgramInfoLog(handle);
        gl.deleteProgram(handle);
        throw new Error('program link failed: ' + log);
    }
    return handle;
}

function initializeGL() {
    usingArrays = !using2D && typeof WebGL2RenderingContext !== 'undefined' &&
        gl instanceof WebGL2RenderingContext;

    /* A 2D context has no programs, buffers or textures to set up. */
    if (using2D) {
        return;
    }

    program = usingArrays
        ? createProgram(VERTEX_SHADER_ARRAY, FRAGMENT_SHADER_ARRAY)
        : createProgram(VERTEX_SHADER, FRAGMENT_SHADER);
    gl.useProgram(program);
    uniformViewport = gl.getUniformLocation(program, 'uViewportSize');
    uniformScroll = gl.getUniformLocation(program, 'uScrollOffset');
    uniformTexture = gl.getUniformLocation(program, 'uTexture');
    uniformBounceTime = gl.getUniformLocation(program, 'uBounceTime');
    uniformBounceHeight = gl.getUniformLocation(program, 'uBounceHeight');
    gl.uniform1i(uniformTexture, 0);

    uniformScrollX = Number.NaN;
    uniformScrollY = Number.NaN;
    uniformViewportWidth = Number.NaN;
    uniformViewportHeight = Number.NaN;
    uniformBounceTimeValue = Number.NaN;
    uniformBounceHeightValue = Number.NaN;

    geometryBuffer = gl.createBuffer();
    frameBuffer = gl.createBuffer();
    indexBuffer = gl.createBuffer();
    setVertexPointers();
    buildIndexBuffer();

    gl.disable(gl.DEPTH_TEST);
    gl.disable(gl.CULL_FACE);
    gl.enable(gl.BLEND);
    gl.disable(gl.DITHER);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    setClearColor();
    gl.activeTexture(gl.TEXTURE0);

    blitProgram = createProgram(BLIT_VERTEX_SHADER, BLIT_FRAGMENT_SHADER);
    gl.bindAttribLocation(blitProgram, BLIT_POSITION, 'aPosition');
    gl.linkProgram(blitProgram);
    if (!gl.getProgramParameter(blitProgram, gl.LINK_STATUS)) {
        throw new Error('blit program link failed: ' + gl.getProgramInfoLog(blitProgram));
    }
    uniformBlitTexture = gl.getUniformLocation(blitProgram, 'uTexture');

    blitBuffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, blitBuffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);

    bakeFramebuffer = null;
    bakeTexture = null;
    bakeWidth = 0;
    bakeHeight = 0;
    bakeValid = false;
    bakePanned = false;
}

/**
 * Fill the buffer with the page's background colour rather than with nothing.
 *
 * The canvas is behind the grid and sits in the page's background colour, so the
 * bits of itself it does not draw were showing that page through the transparent
 * buffer. #111616 is #grid-area's own, in styles.css. Colour
 * is set on the context rather than through the shader, so it is re-established
 * wherever a context is born. */
const CLEAR_COLOR = [17 / 255, 22 / 255, 22 / 255, 1.0];

function setClearColor() {
    gl.clearColor(...CLEAR_COLOR);
}

/**
 * Point the attributes at the two buffers.
 *
 * Each attribute reads from whichever buffer was bound when it was pointed, so
 * the two groups are bound and pointed one after the other rather than mixed -
 * which is the whole reason the split is safe to do at all.
 */
function setVertexPointers() {
    const field = (location, size, offset) => {
        gl.enableVertexAttribArray(location);
        gl.vertexAttribPointer(location, size, gl.FLOAT, false, STATIC_BYTES, offset);
    };
    gl.bindBuffer(gl.ARRAY_BUFFER, geometryBuffer);
    field(ATTRIBUTE_CORNER, 2, 0);
    field(ATTRIBUTE_OFFSET, 2, 8);
    field(ATTRIBUTE_SIZE, 2, 16);
    field(ATTRIBUTE_BOUNCE, 2, 24);
    field(ATTRIBUTE_LAYER, 1, 32);

    const dynamic = (location, size, offset) => {
        gl.enableVertexAttribArray(location);
        gl.vertexAttribPointer(location, size, gl.FLOAT, false, DYNAMIC_BYTES, offset);
    };
    gl.bindBuffer(gl.ARRAY_BUFFER, frameBuffer);
    dynamic(ATTRIBUTE_UV, 4, 0);
    dynamic(ATTRIBUTE_TINT, 1, 16);
}

/**
 * Upload one atlas image as a texture.
 *
 * The atlas rows run top to bottom, exactly as the generator packed them, so no row
 * has to be flipped. Clamping keeps the last frame of an atlas from wrapping into
 * the next, and the mip chain the minified filter needs is built here by setFilter,
 * from the pixels this upload just put down.
 *
 * Also the upload for a canvas the tile extras rasterized onto: a person-slot
 * circle and a resource icon. A canvas and a bitmap are both something
 * texImage2D takes, so the one path serves both and a drawn quad cannot be drawn
 * by them apart.
 *
 * Where the context can sample arrays, the texture is the one-layer array every
 * quad is drawn from - the source's own size, exactly as a texture of its own
 * would have been - so the shader has one sampler and the draw loop one code
 * path whichever of the two a quad came from.
 */
function createAtlasTexture(source, pixelated) {
    const texture = gl.createTexture();
    const width = source.width || source.naturalWidth || 0;
    const height = source.height || source.naturalHeight || 0;
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    if (usingArrays) {
        gl.bindTexture(gl.TEXTURE_2D_ARRAY, texture);
        gl.texImage3D(gl.TEXTURE_2D_ARRAY, 0, gl.RGBA, width, height, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, source);
    } else {
        gl.bindTexture(gl.TEXTURE_2D, texture);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
    }
    setFilter(texture, pixelated);
    return texture;
}

/**
 * Upload the frames of a runtime-decoded image as one atlas texture.
 *
 * The frames are laid out in the same grid the record describes, so a frame is at
 * a known place in the texture and the record's UV rectangles point at it. One
 * upload rather than one per frame, because a texture that changes between frames
 * of the animation is the thing being avoided.
 */
function createFrameAtlasTexture(frames, pixelated) {
    const layout = frameLayout(frames);
    const frameWidth = frames[0].bitmap.width;
    const frameHeight = frames[0].bitmap.height;

    const canvas2d = document.createElement('canvas');
    canvas2d.width = layout.width;
    canvas2d.height = layout.height;
    const context = canvas2d.getContext('2d');
    context.clearRect(0, 0, canvas2d.width, canvas2d.height);

    for (let frame = 0; frame < frames.length; frame++) {
        const column = frame % layout.columns;
        const row = (frame - column) / layout.columns;
        context.drawImage(frames[frame].bitmap, column * frameWidth, row * frameHeight);
    }

    const texture = gl.createTexture();
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    if (usingArrays) {
        gl.bindTexture(gl.TEXTURE_2D_ARRAY, texture);
        gl.texImage3D(gl.TEXTURE_2D_ARRAY, 0, gl.RGBA, canvas2d.width, canvas2d.height, 1, 0,
            gl.RGBA, gl.UNSIGNED_BYTE, canvas2d);
    } else {
        gl.bindTexture(gl.TEXTURE_2D, texture);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, canvas2d);
    }
    setFilter(texture, pixelated);
    return texture;
}

/* Bilinear is the default; nearest from 2x zoom up keeps the pixelated look the
 * images had, so zooming in does not turn crisp pixels into mush. */
const MIP_MAX_LEVEL = 2;

function setFilter(texture, pixelated) {
    const filter = pixelated ? gl.NEAREST : gl.LINEAR;
    const target = usingArrays ? gl.TEXTURE_2D_ARRAY : gl.TEXTURE_2D;
    gl.bindTexture(target, texture);
    gl.texParameteri(target, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(target, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(target, gl.TEXTURE_MIN_FILTER, filter);
    gl.texParameteri(target, gl.TEXTURE_MAG_FILTER, filter);
    boundTexture = texture;
}

/**
 * Build the mips of the group arrays, once, when nothing is decoding any more.
 *
 * Never from setFilter or from a layer upload: generateMipmap walks the whole
 * array, and on a machine without a GPU that runs on the CPU. Until it has run,
 * the array samples without mips (see uploadAtlasLayer), so nothing is ever
 * drawn from an incomplete mip chain.
 */
function updateGroupMips() {
    if (!usingArrays || pixelatedFilter ||
        atlasDecodesInFlight > 0 || atlasDecodeQueue.length > 0) {
        return;
    }
    for (const group of atlasArrayGroups) {
        if (!group.texture || !group.mipsDirty) {
            continue;
        }
        gl.bindTexture(gl.TEXTURE_2D_ARRAY, group.texture);
        gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MAX_LEVEL, MIP_MAX_LEVEL);
        gl.generateMipmap(gl.TEXTURE_2D_ARRAY);
        gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
        group.mipsDirty = false;
        boundTexture = group.texture;
        invalidateBake();
    }
}

/**
 * Write the zeros of an empty array texture now, rather than at its first draw.
 *
 * A texture allocated without pixels is not zeroed by the browser until
 * something samples it, and Firefox says as much: "Tex image TEXTURE_2D_ARRAY
 * level 0 is incurring lazy initialization." That zeroing then lands in the
 * first frame that draws the group, and generateMipmap pays it again if it runs
 * before that frame. Clearing every layer through a framebuffer performs the
 * same write on the GPU at allocation time, where an upload already is, so the
 * first draw and the mip build find a fully initialized level.
 *
 * The caller's framebuffer is left bound, and the clear colour restored, because
 * an atlas can arrive in the middle of a frame that is baking into its own.
 */
function initializeAtlasArray(texture, depth) {
    const previousFramebuffer = gl.getParameter(gl.FRAMEBUFFER_BINDING);
    const framebuffer = gl.createFramebuffer();
    if (!framebuffer) {
        return;
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, framebuffer);
    gl.clearColor(0, 0, 0, 0);
    for (let layer = 0; layer < depth; layer++) {
        gl.framebufferTextureLayer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, texture, 0, layer);
        gl.clear(gl.COLOR_BUFFER_BIT);
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, previousFramebuffer);
    gl.deleteFramebuffer(framebuffer);
    setClearColor();
}

/**
 * Upload the atlases of one size group as a single texture array, empty.
 *
 * The whole array is allocated at once - every layer of it, including the ones
 * nothing draws - because a texture array cannot grow a layer later without
 * being made again from scratch, and making one again is every sheet re-uploaded
 * for one more. The layers are filled by uploadAtlasLayer as their tiles are
 * drawn, and an unfilled layer samples as transparent until then - but it is
 * transparent because initializeAtlasArray put the zeros there, not because the
 * first draw was left to do it.
 */
function ensureAtlasArray(group) {
    if (group.texture) {
        return;
    }
    const texture = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D_ARRAY, texture);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    gl.texImage3D(gl.TEXTURE_2D_ARRAY, 0, gl.RGBA, group.size, group.size, group.members.length,
        0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    initializeAtlasArray(texture, group.members.length);
    group.texture = texture;
    group.uploaded = new Uint8Array(group.members.length);
    group.mipsDirty = false;
    setFilter(texture, pixelatedFilter);
}

/**
 * Put one atlas into its group's array, if it is not there already.
 *
 * Uploading a layer means the array is allocated if it was not, which is what
 * the first tile of any sheet in the group pays for and the ones after it do
 * not: six more sheets are a texture each rather than an array apiece.
 */
function uploadAtlasLayer(group, atlasId, image) {
    ensureAtlasArray(group);
    const layer = arrayLayerOf(atlasId);
    if (!group.uploaded[layer]) {
        gl.bindTexture(gl.TEXTURE_2D_ARRAY, group.texture);
        gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, layer,
            group.size, group.size, 1, gl.RGBA, gl.UNSIGNED_BYTE, image);
        group.uploaded[layer] = 1;
        /* The mips no longer match the base level: sample without them until
         * updateGroupMips has rebuilt them. */
        group.mipsDirty = true;
        gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MIN_FILTER,
            pixelatedFilter ? gl.NEAREST : gl.LINEAR);
        boundTexture = group.texture;
    }
    atlasTextures[atlasId] = group.texture;
}

/** Release one whole group, because its layers are one texture. */
function releaseAtlasArray(group) {
    if (group.texture) {
        gl.deleteTexture(group.texture);
    }
    group.texture = null;
    group.uploaded = null;
    for (const member of group.members) {
        atlasTextures[member] = null;
    }
}

/**
 * Group the index's atlases by the size of their texture, one array each.
 *
 * The grouping is what lets the sheets of one size draw in a single call: they
 * all become layers of one TEXTURE_2D_ARRAY, so a quad's layer - carried in its
 * vertex data - says which sheet it samples and no texture is bound between
 * them. The portrait sheets and the resource sheet form a group of their own
 * that is never uploaded, because no building art is drawn from them.
 *
 * An atlas outside the index - the extras' pack, a decoded image - is not in any
 * group and keeps a texture of its own, which is one layer of an array as well;
 * the pack's height is decided at runtime, so it cannot share a fixed-size array
 * with anything.
 */
function buildAtlasArrayGroups(index) {
    atlasArrayGroups = [];
    atlasGroupOf = new Int32Array(index.atlases.length).fill(-1);
    atlasArrayLayer = new Int32Array(index.atlases.length);

    for (let atlas = 0; atlas < index.atlases.length; atlas++) {
        const size = index.atlasSizes[atlas];
        let group = null;
        for (let i = 0; i < atlasArrayGroups.length; i++) {
            if (atlasArrayGroups[i].size === size) {
                group = atlasArrayGroups[i];
                break;
            }
        }
        if (!group) {
            group = {size: size, members: [], texture: null, uploaded: null};
            atlasArrayGroups.push(group);
        }
        group.members.push(atlas);
        atlasGroupOf[atlas] = atlasArrayGroups.length - 1;
        atlasArrayLayer[atlas] = group.members.length - 1;
    }
}

/** Forget every array texture a lost context or a rebuild takes with it. */
function resetAtlasArrayGroups() {
    for (const group of atlasArrayGroups) {
        group.texture = null;
        group.uploaded = null;
    }
}

/** Turn the atlas index into per-image records with every frame UV precomputed. */
function buildAtlasRecords(index) {
    const records = new Map();

    for (const name of Object.keys(index.images)) {
        const image = index.images[name];

        const size = index.atlasSizes[image.atlas];

        const frameMs = image.frameMs;
        const starts = new Float64Array(frameMs.length);
        let total = 0;
        for (let i = 0; i < frameMs.length; i++) {
            starts[i] = total;
            total += frameMs[i];
        }
        if (total <= 0) {
            total = 100 * frameMs.length;
        }

        const frameUv = new Float32Array(image.frames * 4);
        for (let frame = 0; frame < image.frames; frame++) {
            const column = frame % image.cols;
            const row = (frame - column) / image.cols;
            const left = (image.x + column * image.w) / size;
            const top = (image.y + row * image.h) / size;
            frameUv[frame * 4 + 0] = left;
            frameUv[frame * 4 + 1] = top;
            frameUv[frame * 4 + 2] = left + image.w / size;
            frameUv[frame * 4 + 3] = top + image.h / size;
        }

        const record = {
            atlas: image.atlas,
            x: image.x,
            y: image.y,
            w: image.w,
            h: image.h,
            cols: image.cols,
            rows: image.rows,
            atlasW: size,
            atlasH: size,
            frames: image.frames,
            animated: image.frames > 1 && !image.tileset,
            tileset: !!image.tileset,
            opaque: !!image.opaque,
            total: total,
            starts: starts,
            frameUv: frameUv,
            lastFrame: -1,
            visible: false,
            entries: [],
        };
        /* Both depend on the atlas only, so they are worked out once here rather
         * than for every quad of every rebuild. */
        record.identity = identityOf(record.atlas);
        record.arrayLayer = arrayLayerOf(record.atlas);
        records.set(name, record);
    }

    return records;
}

function registerListeners() {

    document.addEventListener('OnCameraMove', onCameraMove);
    window.addEventListener('resize', markDirty);
    document.addEventListener('OnCameraZoomChanged', onCameraZoomChanged);
    document.addEventListener('OnTogglePause', scheduleRendering);

    document.addEventListener('OnBuildingChange', onBuildingDirty);
    document.addEventListener('OnBuildingConstruction', onBuildingDirty);
    document.addEventListener('OnBuildingConstructionFinish', onBuildingDirty);
    document.addEventListener('OnBuildingReplaced', onBuildingDirty);
    document.addEventListener('OnEmptyDummieSplit', onBuildingDirty);
    document.addEventListener('OnGameAreaSizeChange', markDirty);
    document.addEventListener('OnReachedRockBottom', markDirty);

    document.addEventListener('OnProductionOverlayUpdated', onProductionOverlayUpdated);
    document.addEventListener('OnSlotHoverChanged', onSlotHoverChanged);

    onSpritesReady(markDirty);

    canvas.addEventListener('webglcontextlost', onContextLost);
    canvas.addEventListener('webglcontextrestored', onContextRestored);
}

function onProductionOverlayUpdated(event) {
    const building = event.detail && event.detail.building;
    if (building) {
        dropTileExtrasFor(building);
    }
    drawDirty = true;
    scheduleRendering();
}

/* Which empty slot the pointer is over is drawn, not game state, but it changes
 * one circle's border and so has to re-measure the tile it is on. */
function onSlotHoverChanged(event) {
    const {building, slotIndex, previousBuilding} = event.detail || {};
    if (previousBuilding) {
        setHoveredEmptySlot(previousBuilding, -1);
        dropTileExtrasFor(previousBuilding);
    }
    if (building) {
        setHoveredEmptySlot(building, slotIndex ?? -1);
        dropTileExtrasFor(building);
    }
    markDirtyWithoutClear();
}

/**
 * A building event only changes the extras of the building (or buildings) it
 * names, so dropping every measurement is not necessary. If the event carries no
 * building, fall back to the global clear.
 */
function onBuildingDirty(event) {
    const detail = event.detail || {};
    let dropped = false;
    const drop = building => {
        if (building) {
            dropTileExtrasFor(building);
            dropped = true;
        }
    };

    drop(detail.building);
    drop(detail.newBuilding);
    drop(detail.previousBuilding);
    if (detail.coords) {
        for (let i = 0; i < detail.coords.length; i++) {
            const coords = detail.coords[i];
            drop(Buildings[coords[0] + ',' + coords[1]]);
        }
    }
    /* A replacement names only the new building, so the old object can no longer
     * be dropped by identity. This event is rare enough to clear the cache. */
    if (!dropped || event.type === 'OnBuildingReplaced') {
        clearTileExtras();
    }
    markDirtyWithoutClear();
}

function markDirtyWithoutClear() {
    drawDirty = true;
    invalidateBake();
    scheduleRendering();
}

function markDirty() {
    clearTileExtras();
    markDirtyWithoutClear();
}

/**
 * A zoom changes the size the tiles are drawn at, and nothing about the overlays.
 *
 * Their quads are fractions of the cell and their rasters are made once at
 * RASTER_CELL, so the measurement is still valid: unlike markDirty, this keeps it.
 */
function onCameraZoomChanged() {
    drawDirty = true;
    invalidateBake();
    scheduleRendering();
}

/* The camera listener keeps the cache current between frames without reading
 * layout inside them, and it is also what asks for a frame. A camera move is the
 * one thing that changes the screen without changing anything else. */
function onCameraMove() {
    readCamera();
    /* A zoom change also changes TileSizeCurrent, and the vertex buffer bakes
     * that size in, so it needs the same rebuild a dirty frame gets. */
    if (cachedZoom !== appliedZoom) {
        drawDirty = true;
    }
    scrollDirty = true;
    scheduleRendering();
}

function onGameStart() {
    gameStarted = true;
    if (!canvas) {
        return;
    }
    attachCanvas();
    registerModImages();
    drawDirty = true;
    scheduleRendering();
}

function attachCanvas() {
    if (!GridArea || canvas.parentNode === GridArea) {
        return;
    }
    GridArea.insertBefore(canvas, GridArea.firstChild);
    drawDirty = true;
}

function detachCanvas() {
    if (canvas && canvas.parentNode) {
        canvas.parentNode.removeChild(canvas);
    }
}

/* The program and every atlas texture live on the context, so losing it loses the
 * whole renderer until it comes back. */
function onContextLost(event) {
    event.preventDefault();
    console.warn('WebGL building renderer lost its context; the tiles will come back when it is restored');
    invalidateBake();
    if (frameHandle !== null) {
        cancelAnimationFrame(frameHandle);
        frameHandle = null;
    }
}

function onContextRestored() {
    try {
        initializeGL();
        atlasTextures = new Array(atlasImages.length).fill(null);
        atlasOrder = [];
        atlasTouchedAt = [];
        resetAtlasArrayGroups();
        packTexture = null;
        packVersion = -1;
        emptyRoomRecords.clear();
        wallRecords.clear();
        groupingValid = false;
        atlasRecords = buildAtlasRecords(atlasIndex);
        rebuildRuntimeRecords();
        markDirty();
    } catch (error) {
        console.error('WebGL building renderer could not recover from a lost context:', error);
        detachCanvas();
        rendererActive = false;
    }
}

/**
 * Rebuild the records of the runtime-decoded images after a context restore.
 *
 * The frames they were packed from are still held, so the record's geometry is
 * recomputed from them exactly as it was the first time - which is why a
 * restored context draws the same picture it lost.
 */
function rebuildRuntimeRecords() {
    for (const [imageName, frames] of runtimeRecords) {
        if (atlasRecords.has(imageName)) {
            continue;
        }
        addImageRecord(imageName, frames);
    }
}

/* The fault already reported, so a repeating one is only reported once. */
let lastFrameFault = '';

function reportFrameFault(error) {
    const message = String(error && error.message ? error.message : error);
    if (message === lastFrameFault) {
        return;
    }
    lastFrameFault = message;
    console.error('WebGL building renderer could not draw a frame:', error);
}

/**
 * Entry point for a wake the display asked for.
 *
 * The display is asked only when a change is close enough to alias to it - a pan,
 * a zoom, an animation frame about to land - so the number of frames is driven by
 * the work rather than by the refresh rate.
 */
function frameWake() {
    frameHandle = null;
    const now = performance.now();
    step(now);
    scheduleWake(now);
}

/** Entry point for a wake a timer asked for. */
function timerWake() {
    timeoutHandle = null;
    const now = performance.now();
    step(now);
    scheduleWake(now);
}

/**
 * Do the work one wake is worth, and no more.
 *
 * The whole point of waking selectively: when nothing the canvas shows has
 * changed, this draws nothing at all, so the browser has nothing to composite for
 * the canvas and the frame costs one cheap pass rather than a redraw. Redrawing
 * unchanged pixels is the cost being removed - not the arithmetic of working out
 * that they are unchanged, which is cheap.
 */
function step(now) {
    if (!rendererActive) {
        return;
    }
    if (!using2D && (!gl || gl.isContextLost())) {
        return;
    }

    if (Ticking) {
        animationClock = now;
    }

    try {
        if (drawDirty) {
            syncGeometry();
        }

        evictAtlases(now);

        animationDirty = false;
        advanceRecords(animationClock);

        const bouncing = Ticking && bounceCount > 0;

        if (!drawDirty && !scrollDirty && !animationDirty && !bouncing) {
            return;
        }

        const rebuild = drawDirty || !buffersFull;
        if (rebuild) {
            tileCount = buildTiles(now);
        }
        const framesChanged = animationDirty;
        drawDirty = false;
        applyScroll();
        scrollDirty = false;

        if (tileCount === 0) {
            if (using2D) {
                if (ctx2d) {
                    ctx2d.setTransform(1, 0, 0, 1, 0, 0);
                    ctx2d.fillStyle = pageBackgroundColor();
                    ctx2d.fillRect(0, 0, canvas.width, canvas.height);
                }
            } else {
                gl.clear(gl.COLOR_BUFFER_BIT);
            }
            buffersFull = false;
            invalidateBake();
        } else {
            drawTiles(tileCount, rebuild, framesChanged, now);
            buffersFull = true;
        }
    } catch (error) {
        reportFrameFault(error);
    }
}

/**
 * Ask for the next wake, as far out as the work allows.
 *
 * The next change is the soonest animation frame of an image on screen. Waiting
 * for that with a timer rather than redrawing sixty times on the way there is the
 * whole saving; when nothing on screen animates there is no timer at all, and a
 * camera event is the only thing left that can change the picture.
 */
function scheduleWake(now) {
    if (frameHandle !== null || timeoutHandle !== null || !rendererActive) {
        return;
    }

    const delay = nextAnimationDelay(now);
    if (delay <= FRAME_ALIAS_MS) {
        frameHandle = requestAnimationFrame(frameWake);
    } else if (delay !== Infinity) {
        timeoutHandle = setTimeout(timerWake, delay);
    }
}

/** A delay this close to the display is worth aligning to it rather than timing. */
const FRAME_ALIAS_MS = 16;

/**
 * How long until something on screen changes.
 *
 * Infinity when nothing on screen animates. The walk is per image, over its own
 * frame boundaries, so images with different rates and different frame counts
 * each keep their own timing rather than being rounded to a common one.
 *
 * A tile with a bouncing resource icon has no boundary to walk to: it moves on
 * every frame it is drawn, so the answer for it is zero - which is the request for
 * a display-paced frame. A bouncer is held by a pause, so that
 * answer is only given while the game is ticking.
 */
function nextAnimationDelay(now) {
    let soonest = Infinity;

    if (Ticking && bounceCount > 0 && bouncePixels > 0) {
        return 0;
    }

    if (!Ticking) {
        return soonest;
    }

    const records = visibleRecords;
    for (let r = 0; r < records.length; r++) {
        const record = records[r];
        if (!record.animated) {
            continue;
        }
        const phase = now % record.total;
        let index = 0;
        const last = record.frames - 1;
        while (index < last && record.starts[index + 1] <= phase) {
            index++;
        }
        const nextStart = index === last ? record.total : record.starts[index + 1];
        const delay = nextStart - phase;
        if (delay > 0 && delay < soonest) {
            soonest = delay;
        }
    }

    return soonest;
}

/** Drop whatever wake is pending. */
function clearWake() {
    if (frameHandle !== null) {
        cancelAnimationFrame(frameHandle);
        frameHandle = null;
    }
    if (timeoutHandle !== null) {
        clearTimeout(timeoutHandle);
        timeoutHandle = null;
    }
}

/**
 * Ask for a frame because something outside the animation clock has changed.
 *
 * A pending animation timer is dropped rather than waited out, because an input
 * that has to wait for a frame it did not ask for is exactly the latency this
 * renderer is supposed to be saving.
 */
function scheduleRendering() {
    if (!canvas || !canvas.parentNode) {
        return;
    }
    clearWake();
    if (frameHandle === null && timeoutHandle === null) {
        frameHandle = requestAnimationFrame(frameWake);
    }
}

/**
 * Apply the current scroll to the canvas and to the shader, without touching the
 * vertex buffer.
 *
 * The tiles are stored in grid coordinates and the shader subtracts this offset, so
 * the same buffer is correct at every scroll position. The canvas itself is moved by
 * a transform rather than by left/top, so it is a compositor operation with no layout
 * behind it - which is the whole reason a pan is cheap.
 */
function applyScroll() {
    /* The canvas counter-scales the world transform: its local pixels are screen
     * pixels, so the shader draws at TileSizeCurrent and the canvas stays sharp
     * at every zoom. The translate places the canvas so its origin is screen
     * (0, 0); the uniform is the same offset in visual pixels. */
    const offsetX = cachedScrollX - gridDocumentX;
    const offsetY = cachedScrollY - gridDocumentY;

    if (offsetX !== scrollOffsetX || offsetY !== scrollOffsetY || cachedZoom !== appliedZoom) {
        scrollOffsetX = offsetX;
        scrollOffsetY = offsetY;
        appliedZoom = cachedZoom;
        const transform =
            'translate3d(' + offsetX.toFixed(2) + 'px, ' + offsetY.toFixed(2) + 'px, 0) scale(' +
            (1 / cachedZoom).toFixed(6) + ')';
        if (transform !== lastTransform) {
            lastTransform = transform;
            canvas.style.transform = transform;
        }
        invalidateBake();
        bakePanned = true;
    }

    const uniformX = offsetX * cachedZoom;
    const uniformY = offsetY * cachedZoom;
    if (uniformX !== uniformScrollX || uniformY !== uniformScrollY) {
        uniformScrollX = uniformX;
        uniformScrollY = uniformY;
        if (!using2D) {
            gl.uniform2f(uniformScroll, uniformX, uniformY);
        }
    }
}

/**
 * Place the canvas on the viewport and work out where the grid's first cell sits in
 * it.
 *
 * #grid-area carries transform: translateZ(0), which makes it the containing block
 * for positioned descendants, so the canvas is a child of the grid rather than of
 * the body and is positioned with the grid, not against the viewport. Everything the
 * drawing needs is read off the grid's own layout: its padding box gives where its
 * cells start, and TileSizeCurrent is the same number the grid sizes its cells from,
 * so the two walk in step whatever the zoom does. The camera is a transform, so the
 * grid's rect is in viewport pixels and has to be divided back out of the zoom.
 */
function syncGeometry() {
    if (!GridArea) {
        return;
    }

    readCamera();
    const rect = GridArea.getBoundingClientRect();
    const documentX = rect.left / cachedZoom + cachedScrollX + GridArea.clientLeft;
    const documentY = rect.top / cachedZoom + cachedScrollY + GridArea.clientTop;

    if (gridDocumentX !== documentX || gridDocumentY !== documentY) {
        gridDocumentX = documentX;
        gridDocumentY = documentY;
        scrollOffsetX = Number.NaN;
        drawDirty = true;
    }

    const pixelRatio = window.devicePixelRatio || 1;
    const width = window.innerWidth;
    const height = window.innerHeight;
    const pixelWidth = Math.max(1, Math.ceil(width * pixelRatio));
    const pixelHeight = Math.max(1, Math.ceil(height * pixelRatio));
    const pixelSize = pixelWidth + 'x' + pixelHeight;

    viewportWidth = width;
    viewportHeight = height;

    if (lastPixelSize !== pixelSize) {
        lastPixelSize = pixelSize;
        canvas.width = pixelWidth;
        canvas.height = pixelHeight;
        canvas.style.width = width + 'px';
        canvas.style.height = height + 'px';
        canvas.style.top = '0px';
        canvas.style.left = '0px';
        if (!using2D) {
            gl.viewport(0, 0, pixelWidth, pixelHeight);
        }
        staticBufferBytes = 0;
        dynamicBufferBytes = 0;
        drawDirty = true;
        invalidateBake();
    }

    if (lastCellSize !== TileSizeCurrent) {
        lastCellSize = TileSizeCurrent;
        /* Padding is a layout length; the shader draws in viewport pixels. */
        gridPaddingLeft = (parseFloat(getComputedStyle(GridArea).paddingLeft) || 0) * cachedZoom;
        bouncePixels = bounceHeight(TileSizeCurrent);
        const pixelated = TileSizeCurrent / TileSizeDefault >= 2;
        if (pixelated !== pixelatedFilter) {
            pixelatedFilter = pixelated;
            for (const texture of atlasTextures) {
                if (texture) {
                    setFilter(texture, pixelated);
                }
            }
            for (const group of atlasArrayGroups) {
                if (group.texture) {
                    group.mipsDirty = true;
                }
            }
        }
    }
}

/**
 * Which frame of an image a moment lands on.
 *
 * The moment is the animation clock rather than the wall clock - see
 * animationClock - so a paused game lands on the frame it was paused on, here and
 * everywhere else a frame is picked.
 */
function frameIndexAt(record, moment) {
    const time = moment % record.total;
    const starts = record.starts;
    let index = 0;
    const last = record.frames - 1;
    while (index < last && starts[index + 1] <= time) {
        index++;
    }
    return index;
}

/**
 * Step the animation of the images on screen to the frame the animation clock
 * says they are on.
 *
 * Frames are a property of the image, not of the tile, and all tiles of one image
 * share the record and the clock, so stepping the records rather than the tiles
 * costs one pass over the images on screen instead of one over every tile in
 * the grid.
 *
 * Only the images that were drawn last time are stepped - that is what
 * visibleRecords is: an image that is off screen has nothing to advance for, and
 * stepping it would both cost the loop and leave a stale frame to be drawn when it
 * comes back - which is why buildTiles computes a tile's frame from the clock
 * rather than trusting this one.
 *
 * The new UV rectangle is written as four scalars, with the half-texel inset
 * applied in place: nothing is allocated per frame change.
 *
 * A paused game holds the frame it is on. The whole renderer still draws
 * everything else.
 */
function advanceRecords(clock) {
    animationDirty = false;

    if (!Ticking) {
        return;
    }

    const records = visibleRecords;
    for (let r = 0; r < records.length; r++) {
        const record = records[r];
        if (!record.animated) {
            continue;
        }
        const frame = frameIndexAt(record, clock);
        if (record.lastFrame === frame) {
            continue;
        }
        record.lastFrame = frame;
        animationDirty = true;

        const source = record.frameUv;
        const base = frame * 4;
        const insetX = 0.5 / record.atlasW;
        const insetY = 0.5 / record.atlasH;
        const u0 = source[base] + insetX;
        const v0 = source[base + 1] + insetY;
        const u1 = Math.max(u0, source[base + 2] - insetX);
        const v1 = Math.max(v0, source[base + 3] - insetY);

        const entries = record.entries;
        for (let i = 0; i < entries.length; i++) {
            const rect = entries[i] * RECT_FLOATS;
            entryUv[rect] = u0;
            entryUv[rect + 1] = v0;
            entryUv[rect + 2] = u1;
            entryUv[rect + 3] = v1;
        }
    }
}

/** A typed array of the same kind and length, with the old contents copied in. */
function growFloatArray(previous, length) {
    const grown = new Float32Array(length);
    if (previous) {
        grown.set(previous.subarray(0, length));
    }
    return grown;
}

function growIntArray(previous, length) {
    const grown = new Int32Array(length);
    if (previous) {
        grown.set(previous.subarray(0, length));
    }
    return grown;
}

function growByteArray(previous, length) {
    const grown = new Uint8Array(length);
    if (previous) {
        grown.set(previous.subarray(0, length));
    }
    return grown;
}

/* Grow the quad arrays to hold at least `needed` of them.
 *
 * This is called from the append path, not from a count taken up front, because a tile
 * is not one quad: an empty-room background, the tile, its wall connections and, for
 * tunnels, two tileset layers are each their own quad. A capacity taken from the
 * number of buildings drops every quad past it silently - a typed array ignores a
 * write past its end - which leaves the remaining tiles as squares of the grid's own
 * background. */
function growEntryArrays(needed) {
    if (needed <= entryCapacity) {
        return;
    }
    while (entryCapacity < needed) {
        entryCapacity = Math.max(needed, entryCapacity === 0 ? 256 : entryCapacity * 2);
    }
    entryRect = growFloatArray(entryRect, entryCapacity * RECT_FLOATS);
    entryUv = growFloatArray(entryUv, entryCapacity * RECT_FLOATS);
    entryAtlas = growIntArray(entryAtlas, entryCapacity);
    entryIdentity = growIntArray(entryIdentity, entryCapacity);
    entryArrayLayer = growIntArray(entryArrayLayer, entryCapacity);
    entryTint = growByteArray(entryTint, entryCapacity);
    entryLayer = growIntArray(entryLayer, entryCapacity);
    entryBucket = growIntArray(entryBucket, entryCapacity);
    entryHot = growByteArray(entryHot, entryCapacity);
    entryOrder = growIntArray(entryOrder, entryCapacity);
    entryBounce = growFloatArray(entryBounce, entryCapacity * 2);
    vertices = growFloatArray(vertices, entryCapacity * VERTICES_PER_TILE * STATIC_FLOATS);
    frameData = growFloatArray(frameData, entryCapacity * VERTICES_PER_TILE * DYNAMIC_FLOATS);

    if (gl) {
        gl.bindBuffer(gl.ARRAY_BUFFER, geometryBuffer);
        gl.bufferData(gl.ARRAY_BUFFER, vertices, gl.DYNAMIC_DRAW);
        gl.bindBuffer(gl.ARRAY_BUFFER, frameBuffer);
        gl.bufferData(gl.ARRAY_BUFFER, frameData, gl.DYNAMIC_DRAW);
        buildIndexBuffer();
        staticBufferBytes = vertices.byteLength;
        dynamicBufferBytes = frameData.byteLength;
    }
}

/**
 * Fill the index buffer with the triangle pattern of every quad at once.
 *
 * 0,1,2 and 2,3,0 for each, offset by four times its position - a pattern with no
 * input from the frame, so it is written when the capacity grows and when a new
 * context is made, and never otherwise: the buffer holds the pattern for the whole
 * capacity and a draw uses the slice of it belonging to the quads it draws. A
 * drawElements offset that is not a whole multiple of that pattern reads a quad's
 * pair of triangles out of a neighbour's, so the offset is computed in index units
 * rather than in vertex units at the call site. */
function buildIndexBuffer() {
    const uintType = usingArrays
        ? gl.UNSIGNED_INT
        : (gl.getExtension('OES_element_index_uint') ? gl.UNSIGNED_INT : null);
    const wide = uintType && entryCapacity * VERTICES_PER_TILE > 0xFFFF;
    indexStride = wide ? 4 : 2;
    indexType = wide ? uintType : gl.UNSIGNED_SHORT;

    const data = wide
        ? new Uint32Array(entryCapacity * INDICES_PER_TILE)
        : new Uint16Array(entryCapacity * INDICES_PER_TILE);
    for (let quad = 0; quad < entryCapacity; quad++) {
        const first = quad * VERTICES_PER_TILE;
        const at = quad * INDICES_PER_TILE;
        data[at + 0] = first;
        data[at + 1] = first + 1;
        data[at + 2] = first + 2;
        data[at + 3] = first + 2;
        data[at + 4] = first + 3;
        data[at + 5] = first;
    }
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, indexBuffer);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, data, gl.STATIC_DRAW);
}

/* How many passes there are, and what each draws.
 *
 * Three: the tile and its wall-connections first, then the tile's extras on top
 * of both. The extras are one run out of the extras' pack, in the icon, slot
 * order the tile extras module measures a tile in - and within a run draw order
 * is append order, so they stack in that order. Which matters, because a
 * quad never leaves the tile it sits on and nothing of one tile overlaps the
 * quads of another.
 *
 * Every pass exists twice: once for the quads that move between frames and once
 * for the ones that do not, so the bake can be drawn into a framebuffer while the
 * moving quads are drawn over what it composited back. */
const LAYER_COUNT = 3;
const BUCKET_AXES = 2;
const LAYER_TILE = 0;
const LAYER_CONNECTOR = 1;
const LAYER_PACK = 2;
/* The first bucket of the moving quads: everything below this index is still,
 * everything from it up moves and is drawn over the bake. */
const AXIS_COLD = 0;
const AXIS_HOT = 1;

/* Which atlases this frame draws, so every texture they need is uploaded before
 * the first run asks for one. */
let neededAtlases = null;

/* One bucket per texture per pass, so a run of quads can be drawn with one
 * texture each. A group of atlases that share a texture array is one bucket
 * between them, which is the whole point of the array. */
function allocateAtlasBuckets() {
    const count = Math.max(1, atlasBucketCount()) * LAYER_COUNT * BUCKET_AXES;
    if (!atlasCounts || atlasCounts.length < count) {
        atlasCounts = new Int32Array(count);
        atlasStarts = new Int32Array(count + 1);
    }
    const atlases = Math.max(1, atlasTextures.length);
    if (!neededAtlases || neededAtlases.length < atlases) {
        neededAtlases = new Uint8Array(atlases);
    }
}

/**
 * Rebuild the vertex buffer for every tile the renderer draws, and return how many
 * there are.
 *
 * Positions are in grid coordinates, measured from the grid's first cell and in
 * pixels, and they do not depend on where the viewport is scrolled to. That is
 * deliberate: a buffer that is only valid for one scroll position has to be
 * rewritten on every scroll frame, and rewriting it is the expensive part. The grid
 * is small - 13 cells wide and however deep the player has dug - so there is nothing
 * to be gained by culling it here. Tiles off the edge of the screen are discarded by
 * the GPU's view transform, and the ones past the grid's own boundary are clipped off
 * by the grid's overflow: hidden, which is where the fog of war already puts the same
 * cut.
 *
 * The tiles' art comes off the animation clock, which stops with the game: a
 * rebuild is what the camera causes, so a paused game that pans still rebuilds,
 * and its tiles must take the frame they were frozen on.
 */
function buildTiles(now) {
    if (!Buildings || atlasRecords.size === 0 || TileSizeCurrent <= 0) {
        return 0;
    }

    allocateAtlasBuckets();

    for (const record of visibleRecords) {
        record.visible = false;
        record.entries.length = 0;
    }
    visibleRecords.length = 0;

    groupingValid = false;
    buildPackRecord = null;
    bounceCount = 0;
    spriteTouchPass++;
    buildPixelRatio = window.devicePixelRatio || 1;

    const cell = TileSizeCurrent;
    const originX = gridPaddingLeft;
    const originY = 0;

    let count = 0;
    for (const key in Buildings) {
        const building = Buildings[key];
        if (!building || building.partOfLargerBuilding) {
            continue;
        }

        const width = building.width * cell;
        const height = building.height * cell;
        const x = originX + building.x * cell;
        const y = originY + building.y * cell;

        const firstEntry = count;
        tileHot = false;

        count = appendTileOverlays(count, building, x, y, width, height, now);

        if (building.imageName === TRANSPARENT_IMAGE_NAME) {
            if (isTunnelTile(building)) {
                count = appendTunnel(count, building, x, y, width, height);
            } else {
                count = appendRoomBackground(count, building, x, y, width, height);
            }
            markBuildingHotness(firstEntry, count);
            continue;
        }

        const record = atlasRecords.get(building.imageName);
        if (!record) {
            markBuildingHotness(firstEntry, count);
            continue;
        }

        drawFrame(record);
        const uvs = record.frameUv;
        const at = frameOf(record) * 4;
        const tileEntry = count;
        count = appendQuad(
            count, x, y, width, height,
            record, uvs[at], uvs[at + 1], uvs[at + 2], uvs[at + 3],
            building.inConstruction ? 1 : 0, LAYER_TILE
        );
        if (record.animated && count !== tileEntry) {
            record.entries.push(tileEntry);
        }

        count = appendWallOverlays(count, building, x, y, width, height);

        markBuildingHotness(firstEntry, count);
    }

    return count;
}

/**
 * Decide whether one building's quads move between frames, and mark them.
 *
 * A building is hot when any of its quads changes without the grid changing: the
 * art turns a frame over, an icon bobs. Its whole set is marked together,
 * connections and extras included, because a quad drawn over a hot one has to move
 * with it - a new frame of the art drawn under the baked connections above it
 * would show them on top of the wall they belong to, which is the order the two
 * layers exist to keep.
 *
 * A building that stops being hot is marked cold again and joins the bake on the
 * frame after, so nothing is drawn fresh forever for something that happened once.
 */
function markBuildingHotness(firstEntry, count) {
    /* tileHot is set while the quads are appended, so a cold building costs no
     * pass at all and a hot one only the pass that marks its entries. */
    if (!tileHot) {
        return;
    }
    for (let entry = firstEntry; entry < count; entry++) {
        entryHot[entry] = 1;
    }
}

/** A size or a position at a whole pixel of the drawing buffer. */
function pixelSnap(value, pixelRatio) {
    return Math.round(value * pixelRatio) / pixelRatio;
}

/**
 * Append the quads the tile extras module measured for one tile.
 *
 * What the measurement produced is geometry plus where in the pack each quad's
 * pixels are, and the pack itself is one texture the renderer uploads when the
 * module says it has changed. Nothing below needs to know these were rasterized:
 * a circle or icon is drawn from the pack the way a tile is drawn from an atlas.
 */
function appendTileOverlays(count, building, x, y, width, height, now) {
    if (!building.Element) {
        return count;
    }
    /* Nothing below can produce a quad for a tile with no slots and no
     * production, which is most rocks. */
    if (!(building.slots > 0) && !(building.special && building.special.production)) {
        return count;
    }

    const pixelRatio = buildPixelRatio;
    const quads = tileExtras(building, TileSizeCurrent, pixelRatio);
    const quadCount = quads.length;
    if (quadCount === 0) {
        return count;
    }

    const record = buildPackRecord || (buildPackRecord = overlayRecord(now));
    if (!record) {
        return count;
    }

    for (let i = 0; i < quadCount; i++) {
        const quad = quads[i];
        const uv = quad.uv;
        if (!uv || uv.length !== 4) {
            continue;
        }

        const entry = count;
        count = appendQuad(
            count,
            pixelSnap(x + quad.x * width, pixelRatio),
            pixelSnap(y + quad.y * height, pixelRatio),
            quad.width * width,
            quad.height * height,
            record,
            uv[0], uv[1], uv[2], uv[3],
            0,
            LAYER_PACK
        );
        if (count === entry) {
            /* The quad was rejected, so `entry` is not a quad of this tile. */
            continue;
        }

        if (quad.bounce) {
            setEntryBounce(entry, quad.bounce);
            bounceCount++;
        }
    }

    return count;
}

/**
 * The record the tile extras are drawn by: one atlas, one texture, for all of them.
 *
 * The atlas is created the first time a quad needs one, and the pack is uploaded
 * once per frame rather than once per sprite placed in it: a cell size change
 * re-packs every circle there is, and each of them is packed on its own step of
 * the same rebuild.
 *
 * Its atlas is never released, because it is a single slot for every circle on
 * screen and re-uploading it would re-upload all of them, which is the cost the
 * pack exists to avoid.
 */
function overlayRecord(now) {
    const pack = overlayPack();
    if (packAtlas === -1) {
        packAtlas = atlasTextures.length;
        atlasTextures.push(null);
        atlasImages.push(pack.canvas);
        atlasOrder.push(packAtlas);
        packRecord.atlas = packAtlas;
        packRecord.identity = identityOf(packAtlas);
        packRecord.arrayLayer = arrayLayerOf(packAtlas);
    }
    packRecord.atlasW = pack.canvas.width;
    packRecord.atlasH = pack.canvas.height;

    if (packVersion !== pack.version) {
        packDirty = true;
    }

    if (spriteTouchedAt.get(packAtlas) !== spriteTouchPass) {
        spriteTouchedAt.set(packAtlas, spriteTouchPass);
        touchAtlas(packAtlas, now);
    }
    return packRecord;
}

/** Upload the pack, once per frame, when the module has changed it. */
function uploadOverlayPack() {
    if (using2D) {
        if (packDirty && packAtlas !== -1) {
            atlasImages[packAtlas] = overlayPack().canvas;
            packVersion = overlayPack().version;
            packDirty = false;
        }
        return;
    }

    if (!packDirty || packAtlas === -1) {
        return;
    }

    const pack = overlayPack();
    try {
        if (packTexture) {
            gl.deleteTexture(packTexture);
        }
        packTexture = createAtlasTexture(pack.canvas, pixelatedFilter);
        packVersion = pack.version;
        atlasImages[packAtlas] = pack.canvas;
        atlasTextures[packAtlas] = packTexture;
        packDirty = false;
        invalidateBake();
        if (consumeOverlayPackGrowth()) {
            drawDirty = true;
            scheduleRendering();
        }
    } catch (error) {
        console.error('uploading the tile extras pack failed:', error);
    }
}

/**
 * Mark one image as on screen and step its record to the frame it should show.
 *
 * Called while the buffer is being filled, so the visibility this records is the
 * visibility the next wake will time itself against.
 *
 * The frame comes off the animation clock and not off the wall clock: a rebuild
 * happens whenever the camera moves, whether or not the game is paused, and it is
 * what gives every image that has just scrolled into view its frame. A paused
 * game takes the frame it was frozen on, so the tiles arriving agree with the
 * tiles that never left instead of jumping to wherever the wall clock has got to.
 */
function drawFrame(record) {
    if (record.visible) {
        return;
    }
    record.visible = true;
    visibleRecords.push(record);

    const frame = record.animated ? frameIndexAt(record, animationClock) : 0;
    if (record.lastFrame !== frame) {
        record.lastFrame = frame;
        animationDirty = true;
    }
}

/**
 * Whether a tile needs the empty-room background at all.
 *
 * Only a tile with no image of its own does. A rock, a building and an excavated
 * room's own art each are the picture that tile shows - drawing an empty room behind
 * one of them would put a second, unrelated room on top of the first.
 *
 * The class test comes from setTile(), where the prefab's additionalClass is applied,
 * which is what the tunnel/cave tilesets are keyed on too.
 */
function isTunnelTile(building) {
    return !!building.Element && building.Element.classList.contains('tunnel');
}

/**
 * Draw the empty-room background for a tile that has no image of its own.
 *
 * grid-building.css sizes it `contain` and centres it, and picks it by tile size -
 * building-empty-1 for 1x1, building-empty-<w>x<h> otherwise. The
 * multi-cell empty prefabs are the tiles this exists for: their image is the
 * transparent pixel, so without it they would be blank holes in the rock. The 1x1
 * `empty` prefab is not one of them - it has fifteen variants of art of its own, so
 * it shows that instead.
 */
function appendRoomBackground(count, building, x, y, width, height) {
    const background = emptyRoomRecord(building.width, building.height);
    if (!background || background.opaque) {
        return count;
    }

    const blockWidth = background.w * background.cols;
    const blockHeight = background.h * background.rows;
    const scale = Math.min(width / blockWidth, height / blockHeight);
    const drawnWidth = blockWidth * scale;
    const drawnHeight = blockHeight * scale;
    const uvs = background.frameUv;
    return appendQuad(
        count,
        x + (width - drawnWidth) / 2,
        y + (height - drawnHeight) / 2,
        drawnWidth,
        drawnHeight,
        background,
        uvs[0], uvs[1], uvs[2], uvs[3],
        0,
        LAYER_TILE
    );
}

/** The atlas key of the empty-room background for one tile size. */
function EMPTY_ROOM_KEY(width, height) {
    if (width === 1 && height === 1) {
        return 'buildings/webp/building-empty-1.webp';
    }
    return 'buildings/webp/building-empty-' + width + 'x' + height + '.webp';
}

/* The empty-room records already resolved, by tile size. They are part of the
 * atlas index, so a lookup is only needed once per size and rebuild. */
const emptyRoomRecords = new Map();

function emptyRoomRecord(width, height) {
    const key = width * 256 + height;
    let record = emptyRoomRecords.get(key);
    if (record === undefined) {
        record = atlasRecords.get(EMPTY_ROOM_KEY(width, height)) || null;
        if (record) {
            emptyRoomRecords.set(key, record);
        }
    }
    return record;
}

/**
 * The two layers a tunnel tile is drawn from.
 *
 * dynamic-tileset-image.js matches the neighbours - which rock sits around the tile
 * for the floor art, which player building for the border - and records the tile
 * numbers it found on the building. Both tunnel images are a 6x8 grid of whole
 * tiles, so a number is a frame index of its own atlas and the tile is drawn whole,
 * at the size of the tile it sits on: the frame pick every other tile's art uses,
 * with nothing positioned by hand.
 *
 * The border is drawn first and the floor over it, the order the two background
 * layers of the old CSS had. A number the recalculation has not written yet draws
 * neither layer - the frame would be a guess - because the patterns in
 * dynamic-tileset-image.js cover every neighbourhood, so a tile that has been
 * matched always has a number.
 */
function appendTunnel(count, building, x, y, width, height) {
    const border = atlasRecords.get(TUNNEL_BORDER_KEY);
    if (border) {
        count = appendTunnelLayer(count, building.tunnelBorderTileNumber, border, x, y, width, height);
    }

    const tunnel = atlasRecords.get(TUNNEL_KEY);
    if (tunnel) {
        count = appendTunnelLayer(count, building.tunnelTileNumber, tunnel, x, y, width, height);
    }

    return count;
}

/** One tunnel layer: the whole tile its 1-based number names, over the whole building. */
function appendTunnelLayer(count, tileNumber, record, x, y, width, height) {
    const frame = tileNumber - 1;
    if (!(frame >= 0 && frame < record.frames)) {
        return count;
    }
    const uvs = record.frameUv;
    const at = frame * 4;
    return appendQuad(
        count, x, y, width, height, record,
        uvs[at], uvs[at + 1], uvs[at + 2], uvs[at + 3],
        0, LAYER_TILE
    );
}

/**
 * The frame a record is currently showing.
 *
 * `advanceRecords` has already stepped it by the time this runs, so a frame is a read
 * rather than a recompute.
 */
function frameOf(record) {
    return record.lastFrame < 0 ? 0 : record.lastFrame;
}

/**
 * Append one quad, and return the next free slot - which is the slot it was given
 * if the quad was rejected, so a caller can tell the two apart by comparing.
 *
 * The UV rectangle is four scalars rather than an array, because this runs for
 * every quad of every rebuild and an array per call is the garbage a rebuild
 * would otherwise make. It is a rectangle of the *source image* rather than a
 * frame index, because several of these are not frame-aligned: a wall-connection
 * overlay is positioned off-grid by the CSS, so only part of the source image is
 * ever visible, and the sub-rectangle has to be carried directly.
 *
 * The half-texel inset (see advanceRecords, which applies the same one) is
 * applied here as the rectangle is written.
 *
 * Pulling a UV rectangle in by half a texel on every side keeps bilinear's 2x2
 * footprint from reading the block beside it - the next building's art, or the
 * transparent gap between shelves - which shows as a thin line of the wrong pixels
 * along every edge that has a neighbour, exactly where the zoom factor does not put
 * sample centres on texel centres. The divisor is the record's own texture size,
 * because a packed atlas and a decoded image's pack are different sizes and the
 * inset is in texels of whichever one is being sampled.
 */
function appendQuad(count, x, y, width, height, record, u0, v0, u1, v1, tint, layer) {
    if (!(width > 0) || !(height > 0) ||
        !(record.atlasW > 0) || !(record.atlasH > 0) ||
        !isFinite(u0) || !isFinite(v0) || !isFinite(u1) || !isFinite(v1)) {
        return count;
    }

    if (count >= entryCapacity) {
        growEntryArrays(count + 1);
    }

    const atlas = record.atlas;
    const identity = record.identity;
    if (identity * LAYER_COUNT * BUCKET_AXES >= atlasCounts.length) {
        const size = Math.max(identity + 1, atlasBucketCount()) * LAYER_COUNT * BUCKET_AXES;
        atlasCounts = new Int32Array(size);
        atlasStarts = new Int32Array(size + 1);
        groupingValid = false;
    }

    const insetX = 0.5 / record.atlasW;
    const insetY = 0.5 / record.atlasH;
    const insetU0 = u0 + insetX;
    const insetV0 = v0 + insetY;

    const rect = count * RECT_FLOATS;
    entryRect[rect] = x;
    entryRect[rect + 1] = y;
    entryRect[rect + 2] = width;
    entryRect[rect + 3] = height;
    entryUv[rect] = insetU0;
    entryUv[rect + 1] = insetV0;
    entryUv[rect + 2] = Math.max(insetU0, u1 - insetX);
    entryUv[rect + 3] = Math.max(insetV0, v1 - insetY);
    entryAtlas[count] = atlas;
    entryIdentity[count] = identity;
    entryArrayLayer[count] = record.arrayLayer;
    entryTint[count] = tint;
    entryLayer[count] = layer;
    entryHot[count] = 0;
    if (record.animated) {
        tileHot = true;
    }
    entryBounce[count * 2] = 0;
    entryBounce[count * 2 + 1] = 0;
    return count + 1;
}

/**
 * Give one entry the phase it bobs at, or takes it away again.
 *
 * Written once per rebuild and never again: the shader turns the phase and a time
 * uniform into a lift for every frame after that.
 */
function setEntryBounce(entry, phase) {
    const offset = phase ? phase.offset : 0;
    const period = phase ? phase.period : 0;
    entryBounce[entry * 2 + 0] = offset;
    entryBounce[entry * 2 + 1] = period;
    if (period > 0) {
        tileHot = true;
    }
}

/**
 * The overlays of one tile, drawn on top of the tile they sit on.
 *
 * Up to twelve layers: a blocker on each side of every row of the building, and a
 * door sprite in the colour of the wall it connects to. Their sizes and positions
 * are percentages of the tile, so they land off-grid on purpose - that is what
 * connects neighbouring tiles seamlessly.
 *
 * webgl-renderer-overlays.js says which layers a tile has and what percentage each sits
 * at. What is left here is the part that needs the atlas in hand: where a layer
 * lands inside the tile, and which part of its sprite that shows.
 */
/* Wall sprites are part of the atlas index, so a layer's record is resolved once
 * and reused by every tile that draws that layer. */
const wallRecords = new Map();

function wallRecord(layer) {
    let record = wallRecords.get(layer.key);
    if (record === undefined) {
        record = atlasRecords.get(layer.key) || null;
        if (record) {
            wallRecords.set(layer.key, record);
        }
    }
    return record;
}

function appendWallOverlays(count, building, x, y, width, height) {
    const layers = wallOverlayLayers(building);
    if (!layers) {
        return count;
    }

    for (let i = 0; i < layers.length; i++) {
        const layer = layers[i];
        const record = wallRecord(layer);
        if (!record) {
            continue;
        }
        const placed = overlayPlacement(layer, building, record);
        if (placed === null) {
            continue;
        }
        const uv = placed.uv;
        count = appendQuad(
            count,
            x + placed.x * width,
            y + placed.y * height,
            placed.width * width,
            placed.height * height,
            record,
            uv[0], uv[1], uv[2], uv[3],
            0,
            LAYER_CONNECTOR
        );
    }
    return count;
}

/* Where each layer lands, by the tile it sits on. The percentages a layer is drawn
 * with do not depend on the cell size, and the rectangle they resolve to is a
 * fraction of the tile - so what such a rectangle is depends on nothing but the
 * shape of the tile and what the layer is, and one is worked out once per building
 * shape rather than once per cell size.
 *
 * Keyed without building a string: the tile's shape as one number, then the
 * layer's sprite key, then a short list compared on the three percentages. A
 * layer list is one to three entries long, so a linear compare is cheaper than the
 * concatenation and hash an composed key costs on every layer of every tile of
 * every rebuild. */
const overlayPlacements = new Map();

/**
 * One layer's rectangle inside its tile, as fractions of the tile, and the UV
 * rectangle of the part of its sprite that shows.
 *
 * Both come out of the same arithmetic. A background-size percentage is the width
 * and the height follows the sprite's own aspect, which is what the overlays rely
 * on: a 32x96 strip drawn an eighth of a cell wide is three eighths tall, at any
 * tile size. A background-position percentage aligns that point of the layer with
 * the same point of the tile, so it is a percentage of the room the tile has left
 * over and not of the tile. And a layer is drawn only where it lands inside the
 * tile, so both rectangles are clipped to it - which is why a strip that hangs over
 * the tile's edge shows part of its sprite rather than all of it.
 *
 * The record is passed in by the caller, which has already looked it up: a layer
 * whose sprite is not known yet is not cached, so it is worked out again once the
 * sprite arrives instead of staying empty for good.
 */
function overlayPlacement(layer, building, record) {
    const shape = building.width * 256 + building.height;
    let placements = layer.placements;
    if (placements === undefined) {
        placements = new Map();
        layer.placements = placements;
    } else {
        const cached = placements.get(shape);
        if (cached !== undefined) {
            return cached;
        }
    }

    let byKey = overlayPlacements.get(shape);
    if (byKey === undefined) {
        byKey = new Map();
        overlayPlacements.set(shape, byKey);
    }
    let list = byKey.get(layer.key);
    if (list === undefined) {
        list = [];
        byKey.set(layer.key, list);
    }

    const widthPercent = layer.widthPercent;
    const leftPercent = layer.leftPercent;
    const topPercent = layer.topPercent;
    for (let i = 0; i < list.length; i++) {
        const entry = list[i];
        if (entry.widthPercent === widthPercent &&
            entry.leftPercent === leftPercent &&
            entry.topPercent === topPercent) {
            placements.set(shape, entry.placed);
            return entry.placed;
        }
    }

    const placed = computeOverlayPlacement(building, record, widthPercent, leftPercent, topPercent);
    list.push({widthPercent: widthPercent, leftPercent: leftPercent, topPercent: topPercent, placed: placed});
    placements.set(shape, placed);
    return placed;
}

function computeOverlayPlacement(building, record, widthPercent, leftPercent, topPercent) {
    const sourceX = record.x;
    const sourceY = record.y;
    const sourceWidth = record.w * record.cols;
    const sourceHeight = record.h * record.rows;

    const tileWidth = building.width;
    const tileHeight = building.height;
    const drawnWidth = tileWidth * widthPercent / 100;
    const drawnHeight = drawnWidth * (sourceHeight / sourceWidth);

    const offsetX = leftPercent / 100 * (tileWidth - drawnWidth);
    const offsetY = topPercent / 100 * (tileHeight - drawnHeight);
    const left = Math.max(0, offsetX);
    const top = Math.max(0, offsetY);
    const right = Math.min(tileWidth, offsetX + drawnWidth);
    const bottom = Math.min(tileHeight, offsetY + drawnHeight);
    if (right <= left || bottom <= top) {
        return null;
    }

    return {
        x: left / tileWidth,
        y: top / tileHeight,
        width: (right - left) / tileWidth,
        height: (bottom - top) / tileHeight,
        uv: [
            (sourceX + (left - offsetX) / drawnWidth * sourceWidth) / record.atlasW,
            (sourceY + (top - offsetY) / drawnHeight * sourceHeight) / record.atlasH,
            (sourceX + (right - offsetX) / drawnWidth * sourceWidth) / record.atlasW,
            (sourceY + (bottom - offsetY) / drawnHeight * sourceHeight) / record.atlasH,
        ],
    };
}

/**
 * Issue the draws, grouped by the texture each quad samples.
 *
 * Grouping is what makes this cheap: every quad that samples one texture is drawn
 * in a single call, so a whole castle costs one call per texture - and the sheets
 * of one size are layers of one array, so all of them are one of those - rather
 * than one per tile, and each texture is bound only when the run before it was a
 * different one.
 *
 * The quads that move between frames are drawn again every frame and the rest are
 * drawn once into the bake, so the second half of this splits the buckets into
 * the two and composites the still half back under the moving one. */
function drawTiles(count, rebuild, framesChanged, now) {
    const identityCount = atlasCounts.length / (LAYER_COUNT * BUCKET_AXES);
    const coldLimit = LAYER_COUNT * identityCount;

    if (rebuild || !groupingValid) {
        atlasCounts.fill(0);
        for (let i = 0; i < count; i++) {
            entryBucket[i] = ((entryHot[i] ? AXIS_HOT : AXIS_COLD) * LAYER_COUNT + entryLayer[i]) *
                identityCount + entryIdentity[i];
            atlasCounts[entryBucket[i]]++;
            if (entryAtlas[i] >= neededAtlases.length) {
                neededAtlases = growByteArray(neededAtlases, entryAtlas[i] + 1);
            }
            neededAtlases[entryAtlas[i]] = 1;
        }

        atlasStarts[0] = 0;
        for (let atlas = 0; atlas < atlasCounts.length; atlas++) {
            atlasStarts[atlas + 1] = atlasStarts[atlas] + atlasCounts[atlas] * VERTICES_PER_TILE;
        }

        /* Order within each run, filling backwards from the run's end: the counts are
         * decremented as they are consumed, so walking the quads backwards leaves the
         * first one in the first slot. Walking them forwards instead reverses each
         * run, which draws a tile after the wall connection sitting on top of it and
         * hides that connection under the tile whenever the two share an atlas. */
        for (let i = count - 1; i >= 0; i--) {
            const bucket = entryBucket[i];
            const run = atlasStarts[bucket] / VERTICES_PER_TILE;
            entryOrder[run + --atlasCounts[bucket]] = i;
        }

        groupedTotalVertices = atlasStarts[atlasCounts.length];
        groupedColdLimit = coldLimit;
        groupedHotStart = atlasStarts[coldLimit] / VERTICES_PER_TILE;

        neededAtlasIds.length = 0;
        for (let atlas = 0; atlas < neededAtlases.length; atlas++) {
            if (neededAtlases[atlas]) {
                neededAtlasIds.push(atlas);
                neededAtlases[atlas] = 0;
            }
        }
        groupingValid = true;
    }

    if (using2D) {
        for (let i = 0; i < neededAtlasIds.length; i++) {
            ensureAtlasResident(neededAtlasIds[i], now);
        }
        drawTiles2D(count, now);
        return;
    }

    writeVertices(count, groupedTotalVertices, rebuild, framesChanged, groupedHotStart);

    gl.useProgram(program);
    if (viewportWidth !== uniformViewportWidth || viewportHeight !== uniformViewportHeight) {
        uniformViewportWidth = viewportWidth;
        uniformViewportHeight = viewportHeight;
        gl.uniform2f(uniformViewport, viewportWidth, viewportHeight);
    }
    if (Ticking) {
        bounceTime = now;
    }
    if (bounceTime !== uniformBounceTimeValue) {
        uniformBounceTimeValue = bounceTime;
        gl.uniform1f(uniformBounceTime, bounceTime);
    }
    if (bouncePixels !== uniformBounceHeightValue) {
        uniformBounceHeightValue = bouncePixels;
        gl.uniform1f(uniformBounceHeight, bouncePixels);
    }

    uploadOverlayPack();

    for (let i = 0; i < neededAtlasIds.length; i++) {
        ensureAtlasResident(neededAtlasIds[i], now);
    }
    updateGroupMips();

    if (bakePanned) {
        bakePanned = false;
        gl.clear(gl.COLOR_BUFFER_BIT);
        drawBuckets(0, atlasCounts.length, null);
        return;
    }

    if (!USE_STATIC_LAYER || !ensureBakeTarget()) {
        gl.clear(gl.COLOR_BUFFER_BIT);
        drawBuckets(0, atlasCounts.length, null);
        return;
    }

    if (!bakeValid) {
        drawBuckets(0, groupedColdLimit, bakeFramebuffer);
        gl.bindFramebuffer(gl.FRAMEBUFFER, null);
        bakeValid = true;
    }

    blitBake();
    drawBuckets(groupedColdLimit, atlasCounts.length, null);
}

/**
 * Draw a range of buckets, into the canvas or into the bake.
 *
 * The two are the same walk with a different framebuffer bound, which is why the
 * bake costs no code of its own: a still quad is drawn exactly as it would have
 * been straight to the screen.
 */
/* Frame canvases for the 2D fallback, keyed by the frames array they were packed
 * from, so an animated image is composited once rather than every frame. */
const frameCanvases = new WeakMap();

function atlasSource2D(atlasId) {
    const image = atlasImages[atlasId];
    if (!image) {
        return null;
    }

    if (!Array.isArray(image)) {
        return image;
    }

    let surface = frameCanvases.get(image);
    if (!surface) {
        const layout = frameLayout(image);
        const frameWidth = image[0].bitmap.width;
        const frameHeight = image[0].bitmap.height;
        surface = document.createElement('canvas');
        surface.width = layout.width;
        surface.height = layout.height;
        const context = surface.getContext('2d');
        for (let frame = 0; frame < image.length; frame++) {
            const column = frame % layout.columns;
            const row = (frame - column) / layout.columns;
            context.drawImage(image[frame].bitmap, column * frameWidth, row * frameHeight);
        }
        frameCanvases.set(image, surface);
    }
    return surface;
}

/** The page colour the WebGL clear uses, read the same way for a 2D fill. */
function pageBackgroundColor() {
    const style = getComputedStyle(document.body);
    return style.backgroundColor || '#000';
}

/**
 * Draw the tile list on a 2D canvas.
 *
 * The entries hold everything the shader used to read - rectangle, UV rectangle,
 * atlas, layer order, bounce phase and tint - so the fallback is the same walk
 * with drawImage in place of the instanced draw call. There is no static bake and
 * no bucketing beyond the entry order the grouping pass already produced: on a
 * device with no WebGL the simplicity is worth more than the composites.
 */
function drawTiles2D(count, now) {
    if (!ctx2d) {
        return;
    }

    const pixelRatio = window.devicePixelRatio || 1;
    ctx2d.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
    ctx2d.imageSmoothingEnabled = !pixelatedFilter;
    ctx2d.globalAlpha = 1;
    ctx2d.filter = 'none';
    ctx2d.fillStyle = pageBackgroundColor();
    ctx2d.fillRect(0, 0, viewportWidth, viewportHeight);

    if (packAtlas !== -1) {
        atlasImages[packAtlas] = overlayPack().canvas;
    }

    if (Ticking) {
        bounceTime = now;
    }

    const uniformX = scrollOffsetX * appliedZoom;
    const uniformY = scrollOffsetY * appliedZoom;
    const tintFilter = 'grayscale(0.5) sepia(0.5)';
    const supportsFilter = 'filter' in ctx2d;
    let filter = 'none';

    for (let i = 0; i < count; i++) {
        const entry = entryOrder[i];
        const source = atlasSource2D(entryAtlas[entry]);
        if (!source) {
            continue;
        }

        const sourceWidth = source.width || source.naturalWidth || 0;
        const sourceHeight = source.height || source.naturalHeight || 0;
        if (!(sourceWidth > 0) || !(sourceHeight > 0)) {
            continue;
        }

        const rect = entry * RECT_FLOATS;
        const x = entryRect[rect] - uniformX;
        const y = entryRect[rect + 1] - uniformY;
        const width = entryRect[rect + 2];
        const height = entryRect[rect + 3];

        if (x > viewportWidth || y > viewportHeight || x + width < 0 || y + height < 0) {
            continue;
        }

        const period = entryBounce[entry * 2 + 1];
        const lift = period > 0
            ? Math.sin(6.28318530718 * (bounceTime + entryBounce[entry * 2]) / period) * bouncePixels
            : 0;

        if (supportsFilter) {
            const wanted = entryTint[entry] > 0.5 ? tintFilter : 'none';
            if (wanted !== filter) {
                filter = wanted;
                ctx2d.filter = wanted;
            }
        }

        ctx2d.drawImage(
            source,
            entryUv[rect] * sourceWidth,
            entryUv[rect + 1] * sourceHeight,
            (entryUv[rect + 2] - entryUv[rect]) * sourceWidth,
            (entryUv[rect + 3] - entryUv[rect + 1]) * sourceHeight,
            x,
            y + lift,
            width,
            height
        );
    }

    if (supportsFilter && filter !== 'none') {
        ctx2d.filter = 'none';
    }
}

function drawBuckets(from, to, target) {
    gl.bindFramebuffer(gl.FRAMEBUFFER, target);
    if (target) {
        gl.clear(gl.COLOR_BUFFER_BIT);
    }
    const identityCount = atlasCounts.length / (LAYER_COUNT * BUCKET_AXES);
    for (let bucket = from; bucket < to; bucket++) {
        const identity = bucket % identityCount;
        const start = atlasStarts[bucket];
        const end = atlasStarts[bucket + 1];
        if (end === start) {
            continue;
        }
        const texture = identity < atlasArrayGroups.length
            ? atlasArrayGroups[identity].texture
            : atlasTextures[identity - atlasArrayGroups.length];
        if (!texture) {
            continue;
        }
        if (texture !== boundTexture) {
            gl.bindTexture(usingArrays ? gl.TEXTURE_2D_ARRAY : gl.TEXTURE_2D, texture);
            boundTexture = texture;
        }

        /* The run is a range of vertices and the indices address vertices, so
         * every count and offset crosses through the ratio between the two - four
         * vertices make a quad and six indices draw it. Getting that wrong reads
         * one run's triangles out of the quads of the next, which is why both
         * halves of the conversion are written out rather than folded together
         * into a single number that looks plausible. */
        const firstIndex = start / VERTICES_PER_TILE * INDICES_PER_TILE;
        const indexCount = (end - start) / VERTICES_PER_TILE * INDICES_PER_TILE;
        gl.drawElements(gl.TRIANGLES, indexCount, indexType, firstIndex * indexStride);
    }
}

/** The bake, composited back over the canvas as one textured quad. */
function blitBake() {
    gl.useProgram(blitProgram);
    gl.disable(gl.BLEND);
    gl.bindBuffer(gl.ARRAY_BUFFER, blitBuffer);
    gl.enableVertexAttribArray(BLIT_POSITION);
    gl.vertexAttribPointer(BLIT_POSITION, 2, gl.FLOAT, false, 0, 0);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, bakeTexture);
    gl.uniform1i(uniformBlitTexture, 0);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    gl.enable(gl.BLEND);

    setVertexPointers();
    boundTexture = null;
    gl.useProgram(program);
}

/**
 * Make the bake the size of the drawing buffer, or fail.
 *
 * The framebuffer is made against the canvas's size, which is a property of the
 * viewport rather than of the renderer, so it is remade whenever the size moves
 * rather than when a frame asks. False means there is no bake this frame and the
 * caller draws straight to the canvas instead - the framebuffer is an
 * optimisation, and a machine that will not give one is no worse off than it was
 * without it.
 */
function ensureBakeTarget() {
    if (!canvas) {
        return false;
    }
    if (bakeFramebuffer && bakeWidth === canvas.width && bakeHeight === canvas.height) {
        return true;
    }

    if (bakeFramebuffer) {
        gl.deleteFramebuffer(bakeFramebuffer);
        gl.deleteTexture(bakeTexture);
        bakeFramebuffer = null;
        bakeTexture = null;
    }

    let texture = null;
    let framebuffer = null;
    try {
        texture = gl.createTexture();
        gl.bindTexture(gl.TEXTURE_2D, texture);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, canvas.width, canvas.height, 0,
            gl.RGBA, gl.UNSIGNED_BYTE, null);
        framebuffer = gl.createFramebuffer();
        gl.bindFramebuffer(gl.FRAMEBUFFER, framebuffer);
        gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0);
        if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) {
            throw new Error('the bake framebuffer is incomplete');
        }
        gl.bindFramebuffer(gl.FRAMEBUFFER, null);
        bakeFramebuffer = framebuffer;
        bakeTexture = texture;
        bakeWidth = canvas.width;
        bakeHeight = canvas.height;
        boundTexture = null;
        bakeValid = false;
        return true;
    } catch (error) {
        console.error('WebGL building renderer has no framebuffer to bake into:', error);
        if (texture) {
            gl.deleteTexture(texture);
        }
        if (framebuffer) {
            gl.deleteFramebuffer(framebuffer);
        }
        bakeFramebuffer = null;
        bakeTexture = null;
        bakeValid = false;
        return false;
    }
}

/** Whatever the baked picture is, it is no longer the current one. */
function invalidateBake() {
    bakeValid = false;
}

/**
 * Fill the vertex buffers from the grouped quad order.
 *
 * Only what has changed is uploaded. A rebuild - a pan, a zoom, a tile built -
 * rewrites the geometry and then the frame data, because the order of the quads
 * has changed too. An animation advance rewrites the frame data alone: the order
 * and the rectangles are the ones already uploaded, so their half of the buffer
 * is left where it is. A frame that changed neither - a row of icons bobbing on a
 * shader uniform, say - uploads nothing at all.
 */
function writeVertices(count, totalVertices, rebuilt, framesChanged, hotStart) {
    const usedVertices = Math.min(totalVertices, count * VERTICES_PER_TILE);

    if (rebuilt) {
        let target = 0;
        for (let i = 0; i < count; i++) {
            const entry = entryOrder[i];
            const rect = entry * RECT_FLOATS;
            const x = entryRect[rect + 0];
            const y = entryRect[rect + 1];
            const width = entryRect[rect + 2];
            const height = entryRect[rect + 3];
            const bounceAt = entry * 2;
            const bounceOffset = entryBounce[bounceAt];
            const bouncePeriod = entryBounce[bounceAt + 1];
            const layer = entryArrayLayer[entry];

            for (let vertex = 0; vertex < VERTICES_PER_TILE; vertex++) {
                const corner = vertex * 2;
                vertices[target + 0] = QUAD_CORNERS[corner + 0];
                vertices[target + 1] = QUAD_CORNERS[corner + 1];
                vertices[target + 2] = x;
                vertices[target + 3] = y;
                vertices[target + 4] = width;
                vertices[target + 5] = height;
                vertices[target + 6] = bounceOffset;
                vertices[target + 7] = bouncePeriod;
                vertices[target + 8] = layer;
                target += STATIC_FLOATS;
            }
        }

        gl.bindBuffer(gl.ARRAY_BUFFER, geometryBuffer);
        if (staticBufferBytes !== vertices.byteLength) {
            gl.bufferData(gl.ARRAY_BUFFER, vertices, gl.DYNAMIC_DRAW);
            staticBufferBytes = vertices.byteLength;
        }
        const staticLength = usedVertices * STATIC_FLOATS;
        if (usingArrays) {
            gl.bufferSubData(gl.ARRAY_BUFFER, 0, vertices, 0, staticLength);
        } else {
            gl.bufferSubData(gl.ARRAY_BUFFER, 0, vertices.subarray(0, staticLength));
        }
    }

    if (rebuilt || framesChanged) {
        /* Cold quads come first in entryOrder, so an animation-only frame only
         * has to rewrite the hot tail of the dynamic buffer. */
        const firstEntry = rebuilt ? 0 : Math.min(hotStart, count);
        const firstFloat = firstEntry * VERTICES_PER_TILE * DYNAMIC_FLOATS;
        let target = firstFloat;
        for (let i = firstEntry; i < count; i++) {
            const entry = entryOrder[i];
            const rect = entry * RECT_FLOATS;
            const u0 = entryUv[rect + 0];
            const v0 = entryUv[rect + 1];
            const u1 = entryUv[rect + 2];
            const v1 = entryUv[rect + 3];
            const tint = entryTint[entry];

            for (let vertex = 0; vertex < VERTICES_PER_TILE; vertex++) {
                frameData[target + 0] = u0;
                frameData[target + 1] = v0;
                frameData[target + 2] = u1;
                frameData[target + 3] = v1;
                frameData[target + 4] = tint;
                target += DYNAMIC_FLOATS;
            }
        }

        const endFloat = usedVertices * DYNAMIC_FLOATS;
        if (firstFloat < endFloat) {
            gl.bindBuffer(gl.ARRAY_BUFFER, frameBuffer);
            if (dynamicBufferBytes !== frameData.byteLength) {
                gl.bufferData(gl.ARRAY_BUFFER, frameData, gl.DYNAMIC_DRAW);
                dynamicBufferBytes = frameData.byteLength;
            }
            if (usingArrays) {
                gl.bufferSubData(gl.ARRAY_BUFFER, firstFloat * 4, frameData, firstFloat, endFloat - firstFloat);
            } else {
                gl.bufferSubData(gl.ARRAY_BUFFER, firstFloat * 4, frameData.subarray(firstFloat, endFloat));
            }
        }
    }
}

init();