import {Buildings, GridColumns, GridRows, UnlockedFeatures} from './state.db96310d5d48.js';
import {getBuildingDimensionsFromCenter, getBuildingDimensionsFromOrigin} from './building-rules-grid.490482464cef.js';
import {getConstructionTimeAtDepth} from './building-rules-economy.d6949d99d4f3.js';
import {setTile, setBuildingNameText, updateConstructionNamePlate} from './grid-building.ff62c4be426c.js';
import {PrefabBuildings, decodeGameDataText} from './_game-data.edf2159c5424.js';
import {createImage} from './ui-html.deb034b8b25e.js';
import {createDraggable} from './input-drag-and-drop.502f9e037bf9.js';
import {cameraController} from './camera.cb3151c166c3.js';
import {setActiveBuildTool} from './build-tools.6230c2ab1d23.js';
import {unassignAllWorkersFromBuilding} from './person-assignment-work.872ac5885504.js';
import {t} from './i18n.a04ffa4ca42e.js';


/* The move tool is a planning mode. It renders a copy of the grid area above the
 * real one, lets the player drag buildings around in that copy, and only writes
 * to the game state when the plan is confirmed. Nothing in here is saved: the
 * plan is rebuilt from Buildings whenever the tool is opened. */

const gridArea = document.getElementById('grid-area');
const confirmButton = document.getElementById('move-tool-confirm');
const abortButton = document.getElementById('move-tool-abort');
const budgetDisplay = document.getElementById('move-tool-budget');
const moveToolButton = document.querySelector('[data-build-tool="move"]');

export const MOVE_TOOL_FEATURE_ID = 'move-tool';

export function isMoveToolUnlocked() {
    return UnlockedFeatures.includes(MOVE_TOOL_FEATURE_ID);
}

export function refreshMoveToolAvailability() {
    if (!moveToolButton)
        return;

    const unlocked = isMoveToolUnlocked();
    /* aria-disabled instead of the disabled attribute: a natively disabled
     * button does not receive the hover events the locked tooltip needs. The
     * click handler in build-tools.js refuses an aria-disabled button. */
    moveToolButton.setAttribute('aria-disabled', String(!unlocked));
    moveToolButton.classList.toggle('is-locked', !unlocked);
    moveToolButton.dataset.tooltip = unlocked ? t('game.move.unlockedTooltip') : t('game.move.lockedTooltip');

    if (!unlocked && plan)
        setActiveBuildTool(null);
}

let plan = null;
let activeDrag = null;
let registeredDragHandlers = false;

function isMovableBuilding(building) {
    if (!building || !building.Element)
        return false;
    if (building.partOfLargerBuilding || building.inConstruction)
        return false;
    if (building.isEmpty || building.isRock)
        return false;
    if (building.prefabId === 'cave')
        return false;
    /* The entrance is the castle's anchor and must stay where it is. */
    if (building.buildingOriginX === 0 && building.buildingOriginY === 0)
        return false;
    return true;
}

function buildingDisplayName(building) {
    return decodeGameDataText(building.name || PrefabBuildings[building.prefabId]?.name || building.prefabId);
}

/* Outline categories, applied in the requested order: every later category
 * overrides the earlier ones. */
const PLANNING_COLOR_VALUES = {
    gray: '#6b6b6b',
    blue: '#42b2bd',
    yellow: '#e6c84a',
    orange: '#e08a2e',
    green: '#5fbf63',
    red: '#d24545'
};

function planningColor(building) {
    const special = building.special || {};
    const aura = special.vicinityAura?.name;
    let color = 'gray';

    if (special.production || special.collector)
        color = 'blue';
    if (special.school || building.isUnique)
        color = 'yellow';
    if (aura)
        color = 'orange';
    if (special.lifter
        || aura === 'vicinity-building-workshop'
        || aura === 'vicinity-building-storage')
        color = 'green';
    if (aura === 'vicinity-building-sun'
        || aura === 'vicinity-building-sunforge-smelter')
        color = 'red';

    return color;
}

function activatePlanningMode() {
    if (plan || !isMoveToolUnlocked())
        return;

    plan = {
        overlay: document.createElement('div'),
        entries: new Map(),
        cells: new Map(),
        cellKeys: []
    };
    plan.overlay.id = 'move-planning-area';
    plan.overlay.setAttribute('aria-hidden', 'true');

    for (let y = 0; y < GridRows; y++) {
        for (let x = 0; x < GridColumns; x++) {
            const key = `${x},${y}`;
            plan.cellKeys.push(key);
            plan.cells.set(key, null);

            const tile = document.createElement('div');
            tile.className = 'move-plan-tile';
            tile.dataset.coords = key;
            tile.style.gridColumn = String(x + 1);
            tile.style.gridRow = String(y + 1);
            plan.overlay.appendChild(tile);
        }
    }

    for (const building of Object.values(Buildings)) {
        if (!building?.Element || building.partOfLargerBuilding)
            continue;

        const x = building.buildingOriginX;
        const y = building.buildingOriginY;
        if (!Number.isFinite(x) || !Number.isFinite(y))
            continue;

        const key = `${x},${y}`;
        if (plan.entries.has(key))
            continue;

        const movable = isMovableBuilding(building);
        /* Empty tunnels are the ground a building may be placed on, so they are
         * free in the plan instead of blocking it like a rock. Caves look empty
         * but cannot be built on. */
        const isFreeGround = building.isEmpty && !building.inConstruction && building.prefabId !== 'cave';
        const kind = movable ? 'movable' : (isFreeGround ? 'empty' : 'static');
        const inConstruction = Boolean(building.inConstruction);
        /* A construction is not movable, and it gets its own orange striped
         * look regardless of the specials its finished form would have. */
        const color = inConstruction ? 'orange' : planningColor(building);
        const element = document.createElement('div');
        element.className = `move-plan-building ${kind} move-plan-color-${color}`;
        if (building.width === 1)
            element.classList.add('move-plan-narrow');
        if (inConstruction)
            element.classList.add('move-plan-construction');
        element.dataset.origin = key;
        element.dataset.prefabId = building.prefabId;
        element.innerHTML = `<div class="move-plan-name">${buildingDisplayName(building)}</div>`
            + (inConstruction ? `<div class="move-plan-subtitle">${t('game.move.underConstruction')}</div>` : '');

        const entry = {
            key,
            prefabId: building.prefabId,
            width: building.width,
            height: building.height,
            x,
            y,
            originalX: x,
            originalY: y,
            movable,
            kind,
            color,
            inConstruction,
            element
        };

        plan.entries.set(key, entry);
        plan.overlay.appendChild(element);
        renderEntry(entry);
    }

    plan.overlay.addEventListener('pointerdown', event => {
        /* Stop the camera before its own mousedown handler can start a pan. */
        if (event.target.closest('.move-plan-building.movable')) {
            cameraController.toggleDrag(false);
            cameraController.toggleKeyboard(false);
        }
    });
    plan.overlay.addEventListener('pointerup', restoreCameraIfIdle);
    plan.overlay.addEventListener('pointercancel', restoreCameraIfIdle);

    /* The overlay is a child of the grid so its content box is the grid's
     * content box by construction. It is lifted above #ui-layer-world-space by
     * body.build-tool-move #grid-area in build-tools.css. */
    gridArea.appendChild(plan.overlay);
    rebuildOccupancy();
    updateBudget();
    registerDragHandlers();
}

function restoreCameraIfIdle() {
    if (activeDrag)
        return;
    cameraController.toggleDrag(true);
    cameraController.toggleKeyboard(true);
}

function deactivatePlanningMode() {
    if (!plan)
        return;

    /* Aborting the tool must not commit whatever was last hovered. */
    if (activeDrag) {
        activeDrag.candidate = null;
        finishDragging();
    }

    plan.overlay.remove();
    plan = null;
    clearHighlights();
    bodyDraggingClass(false);
    restoreCameraIfIdle();
}

function renderEntry(entry) {
    entry.element.style.gridColumn = `${entry.x + 1} / span ${entry.width}`;
    entry.element.style.gridRow = `${entry.y + 1} / span ${entry.height}`;
}

function rebuildOccupancy() {
    for (const key of plan.cellKeys)
        plan.cells.set(key, null);

    for (const entry of plan.entries.values()) {
        if (entry.kind === 'empty')
            continue;
        for (const [x, y] of getBuildingDimensionsFromOrigin(entry.x, entry.y, entry.width, entry.height))
            plan.cells.set(`${x},${y}`, entry);
    }

    /* An empty tile that a planned building now covers is no longer drawn. */
    for (const entry of plan.entries.values()) {
        if (entry.kind !== 'empty')
            continue;
        let covered = false;
        for (const [x, y] of getBuildingDimensionsFromOrigin(entry.x, entry.y, entry.width, entry.height)) {
            if (plan.cells.get(`${x},${y}`)) {
                covered = true;
                break;
            }
        }
        entry.element.classList.toggle('covered', covered);
    }
}

function originFromCenter(x, y, width, height) {
    const cells = getBuildingDimensionsFromCenter(x, y, width, height);
    let originX = Infinity;
    let originY = Infinity;
    for (const [cellX, cellY] of cells) {
        originX = Math.min(originX, cellX);
        originY = Math.min(originY, cellY);
    }
    /* Multi-cell buildings are centred on the cursor, so hovering the
     * outermost tile would push the origin off the grid. Clamp it to the
     * nearest position that still fits, which lets a building be moved flush
     * against any edge instead of being rejected there. */
    originX = Math.max(0, Math.min(originX, GridColumns - width));
    originY = Math.max(0, Math.min(originY, GridRows - height));
    return {x: originX, y: originY};
}

function footprintIsFree(entry, originX, originY, ignoredEntries) {
    for (const [x, y] of getBuildingDimensionsFromOrigin(originX, originY, entry.width, entry.height)) {
        const key = `${x},${y}`;
        if (!plan.cells.has(key))
            return false;

        const occupant = plan.cells.get(key);
        if (!occupant || ignoredEntries.includes(occupant))
            continue;

        return false;
    }
    return true;
}

/* The swap partner normally lands on the dragged building's old origin. When
 * the two footprints are not the same size, that anchor can be blocked even
 * though the partner would fit a little to the side. Any origin whose
 * footprint still overlaps the cells the dragged building is vacating is a
 * fair destination, so try that whole window, nearest origin first. A 1x1
 * bedroom swapping with a 3x1 school therefore lets the school slide up to
 * two cells sideways onto the freed tile instead of being rejected. */
function swapDestination(entry, swap, entryX, entryY) {
    const first = entry.x - swap.width + 1;
    const last = entry.x + entry.width - 1;
    const candidates = [];
    for (let x = first; x <= last; x++)
        candidates.push(x);
    candidates.sort((a, b) => Math.abs(a - entry.x) - Math.abs(b - entry.x) || a - b);

    for (const x of candidates) {
        const y = entry.y;
        if (!footprintIsFree(swap, x, y, [entry, swap]))
            continue;
        if (footprintsOverlap(entryX, entryY, entry.width, entry.height, x, y, swap.width, swap.height))
            continue;
        return {x, y};
    }
    return null;
}

/* A placement is valid when every target cell is free, or when the only
 * occupant is one movable building that can be moved into the space the
 * dragged building leaves behind. That second case is the swap. */
function evaluatePlacement(entry, originX, originY) {
    if (!Number.isFinite(originX) || !Number.isFinite(originY))
        return null;

    const conflicts = new Set();
    for (const [x, y] of getBuildingDimensionsFromOrigin(originX, originY, entry.width, entry.height)) {
        const key = `${x},${y}`;
        if (!plan.cells.has(key))
            return null;

        const occupant = plan.cells.get(key);
        if (!occupant || occupant === entry)
            continue;
        if (!occupant.movable)
            return null;
        conflicts.add(occupant);
    }

    if (conflicts.size === 0)
        return {x: originX, y: originY, swap: null};

    if (conflicts.size > 1)
        return null;

    const swap = [...conflicts][0];
    const destination = swapDestination(entry, swap, originX, originY);
    if (!destination)
        return null;

    return {x: originX, y: originY, swap, swapX: destination.x, swapY: destination.y};
}

function footprintsOverlap(aX, aY, aWidth, aHeight, bX, bY, bWidth, bHeight) {
    return aX < bX + bWidth && aX + aWidth > bX
        && aY < bY + bHeight && aY + aHeight > bY;
}

function highlightPlacement(entry, origin, placement) {
    clearHighlights();
    if (!origin || !Number.isFinite(origin.x) || !Number.isFinite(origin.y))
        return;

    const color = PLANNING_COLOR_VALUES[entry.color] || PLANNING_COLOR_VALUES.gray;
    for (const [x, y] of getBuildingDimensionsFromOrigin(origin.x, origin.y, entry.width, entry.height)) {
        const tile = plan.overlay.querySelector(`.move-plan-tile[data-coords="${x},${y}"]`);
        if (!tile)
            continue;
        if (placement) {
            /* The hover highlight keeps the dragged plan's own colour instead of
             * a single generic green, so it matches the outline categories. */
            tile.style.setProperty('--move-plan-valid-color', color);
            tile.style.setProperty('--move-plan-valid-bg', `${color}3d`);
            tile.classList.add('move-plan-valid');
        } else {
            tile.classList.add('move-plan-invalid');
        }
    }
}

function clearHighlights() {
    if (!plan)
        return;
    plan.overlay.querySelectorAll('.move-plan-valid, .move-plan-invalid').forEach(tile => {
        tile.classList.remove('move-plan-valid', 'move-plan-invalid');
        tile.style.removeProperty('--move-plan-valid-color');
        tile.style.removeProperty('--move-plan-valid-bg');
    });
}

function commitMove(entry, placement) {
    if (!placement)
        return;

    if (placement.swap) {
        placement.swap.x = placement.swapX;
        placement.swap.y = placement.swapY;
        renderEntry(placement.swap);
    }

    entry.x = placement.x;
    entry.y = placement.y;
    renderEntry(entry);
    rebuildOccupancy();
    updateBudget();
}

function plannedConstructionTime(prefabId, depth) {
    const prefab = PrefabBuildings[prefabId];
    if (!prefab)
        return 0;
    if (prefab.constructionTimeTotal === 0)
        return 10;
    return getConstructionTimeAtDepth(depth, prefab.time || 0, false);
}

function movedEntries() {
    return [...plan.entries.values()].filter(entry =>
        entry.movable && (entry.x !== entry.originalX || entry.y !== entry.originalY));
}

function planBudget() {
    const moved = movedEntries();
    let oldTime = 0;
    let newTime = 0;

    for (const entry of moved) {
        oldTime += plannedConstructionTime(entry.prefabId, entry.originalY);
        newTime += plannedConstructionTime(entry.prefabId, entry.y);
    }

    const progressRatio = newTime > 0 ? Math.min(1, oldTime / newTime) : 1;

    return {moved, oldTime, newTime, progressRatio};
}

function formatDuration(seconds) {
    if (seconds >= 3600)
        return `${(seconds / 3600).toFixed(1)}h`;
    if (seconds >= 60)
        return `${Math.round(seconds / 60)}m`;
    return `${Math.round(seconds)}s`;
}

function updateBudget() {
    if (!plan || !budgetDisplay)
        return;

    const {moved, oldTime, newTime, progressRatio} = planBudget();
    if (confirmButton)
        confirmButton.disabled = moved.length === 0;

    if (moved.length === 0) {
        budgetDisplay.textContent = t('game.move.budgetEmpty');
        return;
    }

    const percent = Math.round(progressRatio * 100);
    budgetDisplay.innerHTML = t('game.move.budget', {old: formatDuration(oldTime), new: formatDuration(newTime), percent});
}

function bodyDraggingClass(enabled) {
    document.body.classList.toggle('move-tool-dragging', enabled);
}

function registerDragHandlers() {
    if (registeredDragHandlers)
        return;
    registeredDragHandlers = true;

    createDraggable('.move-plan-building.movable', startDragging, finishDragging, {
        cloneDraggable: true,
        dragScale: 0.5,
        /* The blueprint may leave the viewport edge while the player aims at
         * the outermost grid cells, and the world must not auto-scroll under
         * the pointer: drop coordinates are read from the pointer itself. */
        restrictToParent: false,
        autoScroll: false
    });
}

function startDragging(element) {
    if (!plan)
        return;

    const entry = plan.entries.get(element.dataset.origin);
    if (!entry || !entry.movable)
        return;

    activeDrag = {entry, clone: element, candidate: null};
    entry.element.classList.add('move-plan-source');
    bodyDraggingClass(true);

    /* The camera is held still while a building is being moved, exactly like a
     * blueprint dragged out of the inventory. */
    cameraController.toggleDrag(false);
    cameraController.toggleKeyboard(false);

    element.classList.add('move-plan-blueprint');
    element.innerHTML = `<div class="move-plan-blueprint-icon">`
        + createImage(PrefabBuildings[entry.prefabId].imageName[0], '', `alt="${entry.prefabId}"`)
        + `</div>`;
    element.style.width = 'var(--cell-size)';
    element.style.height = 'var(--cell-size)';
}

function finishDragging() {
    if (!activeDrag)
        return;

    const {entry, candidate} = activeDrag;
    entry.element.classList.remove('move-plan-source');
    activeDrag = null;
    clearHighlights();
    bodyDraggingClass(false);
    cameraController.toggleDrag(true);
    cameraController.toggleKeyboard(true);

    if (candidate)
        commitMove(entry, candidate);
}

/* Map the pointer to a grid cell from the overlay's own box. This does not go
 * through per-tile dropzones: interact caches dropzone rects, and at the world
 * edges a cached rect can be off enough that the outer columns reject a drop
 * that is visually on the tile. Reading the pointer against the overlay keeps
 * every cell, including the first and last, reachable. */
function cellFromPointer(clientX, clientY) {
    if (!plan)
        return null;

    const rect = plan.overlay.getBoundingClientRect();
    const scale = rect.width / plan.overlay.offsetWidth;
    if (!Number.isFinite(scale) || scale <= 0)
        return null;

    /* The overlay is lifted above the world UI, but fixed bars and message
     * stacks still paint over it. Releasing there must not drop on the cell
     * that happens to lie underneath. */
    const hit = document.elementFromPoint(clientX, clientY);
    if (hit?.closest('#move-tool-bar, #topscreen-bar, #bottomscreen-bar, #ui-layer, #message-list'))
        return null;

    const style = getComputedStyle(plan.overlay);
    const paddingLeft = parseFloat(style.paddingLeft) || 0;
    let cellSize = parseFloat(style.getPropertyValue('--cell-size'));
    if (!Number.isFinite(cellSize) || cellSize <= 0)
        cellSize = plan.overlay.querySelector('.move-plan-tile')?.offsetWidth;
    if (!Number.isFinite(cellSize) || cellSize <= 0)
        return null;

    const localX = (clientX - rect.left) / scale - paddingLeft + plan.overlay.scrollLeft;
    const localY = (clientY - rect.top) / scale + plan.overlay.scrollTop;
    const x = Math.floor(localX / cellSize);
    const y = Math.floor(localY / cellSize);
    if (x < 0 || x >= GridColumns || y < 0 || y >= GridRows)
        return null;
    return {x, y};
}

function updateCandidateFromPointer(event) {
    if (!plan || !activeDrag)
        return;

    const cell = cellFromPointer(event.clientX, event.clientY);
    if (!cell) {
        activeDrag.candidate = null;
        clearHighlights();
        return;
    }

    const entry = activeDrag.entry;
    const origin = originFromCenter(cell.x, cell.y, entry.width, entry.height);
    const placement = evaluatePlacement(entry, origin.x, origin.y);
    activeDrag.candidate = placement;
    highlightPlacement(entry, origin, placement);
}

function placePlannedBuilding(prefabId, originX, originY, width, height) {
    for (const [x, y] of getBuildingDimensionsFromOrigin(originX, originY, width, height)) {
        const partOfLargerBuilding = x !== originX || y !== originY;
        /* Moving is free: the construction is placed without charging resources
         * (the free flag), and its previousCost is cleared below so finishing it
         * does not refund anything either. */
        setTile(prefabId, x, y, partOfLargerBuilding, originX, originY, partOfLargerBuilding, false, true);
    }
}

/* A construction that already starts at 100% does not need a worker and a tick;
 * finish it in the same shape the construction system leaves it in. */
function finishConstructionImmediately(building) {
    if (!building?.inConstruction)
        return;

    const previousWorkers = structuredClone(building.assignedWorkers);
    unassignAllWorkersFromBuilding(building);
    building.slots = PrefabBuildings[building.prefabId].slots;
    building.inConstruction = false;
    building.Element.classList.remove('in-construction');
    building.name = PrefabBuildings[building.prefabId].name;

    const namePlate = building.Element.querySelector('.building-name');
    if (namePlate) {
        if (building.isEmpty || building.isRock)
            namePlate.remove();
        else
            setBuildingNameText(building, decodeGameDataText(building.name));
    }

    const timer = building.Element.querySelector('.timer-wrap .time-left');
    if (timer)
        timer.innerHTML = '<span class="counter"></span>';
    const workingSpeed = building.Element.querySelector('.working-speed');
    if (workingSpeed)
        workingSpeed.textContent = '';

    if (!building.partOfLargerBuilding) {
        document.dispatchEvent(new CustomEvent('OnBuildingConstructionFinish', {
            detail: {building, isNew: true, previousWorkers}
        }));
    }
}

/* Clear the old position without starting an intermediate empty construction:
 * that would cost the empty room's price and could not refund the old building
 * before the new construction overwrites it. */
function clearBuildingForMove(snapshot) {
    const building = Buildings[`${snapshot.oldX},${snapshot.oldY}`];
    if (!building)
        return;

    unassignAllWorkersFromBuilding(building);

    /* Split into 1x1 empty tiles, which is the state a finished demolition
     * leaves behind. A larger empty prefab would make its non-origin cells
     * impossible to build on later. */
    for (const [x, y] of getBuildingDimensionsFromOrigin(snapshot.oldX, snapshot.oldY, snapshot.width, snapshot.height))
        setTile('empty', x, y, false, x, y, true);
}

function confirmPlan() {
    if (!plan)
        return;

    const {moved, progressRatio} = planBudget();
    if (moved.length === 0) {
        setActiveBuildTool(null);
        return;
    }

    const snapshots = moved.map(entry => {
        const building = Buildings[`${entry.originalX},${entry.originalY}`];
        return {
            prefabId: entry.prefabId,
            x: entry.x,
            y: entry.y,
            oldX: entry.originalX,
            oldY: entry.originalY,
            width: entry.width,
            height: entry.height,
            selectedRecipe: building?.selectedRecipe
        };
    });

    setActiveBuildTool(null);

    /* Clear all old positions first so buildings can be swapped. The claim
     * event keeps stored production from disappearing with the old tile. */
    for (const snapshot of snapshots) {
        document.dispatchEvent(new CustomEvent('OnTileBtnClaimResources', {
            detail: {x: snapshot.oldX, y: snapshot.oldY, bonusAmount: 0}
        }));
        clearBuildingForMove(snapshot);
    }

    for (const snapshot of snapshots) {
        const targetTile = Buildings[`${snapshot.x},${snapshot.y}`];
        if (targetTile)
            targetTile.selectedRecipe = snapshot.selectedRecipe;

        placePlannedBuilding(snapshot.prefabId, snapshot.x, snapshot.y, snapshot.width, snapshot.height);

        const built = Buildings[`${snapshot.x},${snapshot.y}`];
        if (!built)
            continue;

        built.constructionTimeProgress = Math.min(
            built.constructionTimeTotal,
            built.constructionTimeTotal * progressRatio
        );
        /* Nothing was paid for this placement, so nothing may be reclaimed when
         * it finishes; a move costs no resources at all. */
        built.previousCost = [];
        built.cost = [];

        if (built.constructionTimeProgress >= built.constructionTimeTotal)
            finishConstructionImmediately(built);
        else
            updateConstructionNamePlate(built);
    }
}

document.addEventListener('OnBuildToolChanged', event => {
    if (event.detail?.toolId === 'move')
        activatePlanningMode();
    else
        deactivatePlanningMode();
});

document.addEventListener('OnGameStart', refreshMoveToolAvailability);
document.addEventListener('OnNewUnlockedFeature', event => {
    if (event.detail?.featureId === MOVE_TOOL_FEATURE_ID)
        refreshMoveToolAvailability();
});
refreshMoveToolAvailability();

confirmButton?.addEventListener('click', confirmPlan);
abortButton?.addEventListener('click', () => setActiveBuildTool(null));

document.addEventListener('pointermove', updateCandidateFromPointer);
/* Use the release position as the final candidate, so releasing over a toolbar
 * or outside the grid does not drop on the last hovered cell. */
document.addEventListener('pointerup', event => {
    if (activeDrag)
        updateCandidateFromPointer(event);
}, true);
/* A cancelled pointer must not commit the last hovered cell; capture runs
 * before interact's own end handler. */
document.addEventListener('pointercancel', () => {
    if (activeDrag)
        activeDrag.candidate = null;
}, true);
