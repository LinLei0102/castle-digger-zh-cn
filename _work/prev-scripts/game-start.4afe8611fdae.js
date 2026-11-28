/* Create new game, load game */

import {
    CurrentDeepestLevel,
    GameStarted,
    GridColumns,
    GridRows,
    LookAheadCells,
    Persons,
    setState,
    Ticking,
    TileSizeCurrent,
    TileSizeDefault,
    Timer
} from './state.db96310d5d48.js';
import {initializeGameArea} from './grid.92db4f943007.js';
import {createInitialBuildings} from './grid-populate-tiles.9d1162ba4231.js';
import {initializeTutorial} from './message-tutorial.129a1ac12232.js';
import {addNewPerson} from './person-system.3261498d89b6.js';
import {ensureCurrentResources, setResource} from './resource-system.877ce7ae0dc5.js';
import {markAllReachableExcavationLocations} from './check-excavation-reachability.8dd48d86cc1d.js';
import {recalculateAllTunnelTileNumbers} from './dynamic-tileset-image.d8490fdfb753.js';
import {applyLocaleFromState} from './i18n.8124385e0815.js';


export function initGame() {
    // English is available before any save or mod is loaded, so a new game starts localized
    // (and a saved Language is applied later, once state-load.js has read the save).
    applyLocaleFromState();
    const initializeEvent = new CustomEvent('OnBaseInitialization');
    document.dispatchEvent(initializeEvent);
}

export function createNewGame(isReset = false) {
    ensureCurrentResources();
    initializeGameArea(GridColumns, GridRows);
    initializeTutorial();
    createInitialBuildings(1);
    if (!Persons['ruler-0'])
        addNewPerson("ruler-0");
    setResource("money-albus", 10); // Some start money. Also calls resource display update for the first time.
    setResource("food", 2);
    startGame();

    const newGameEvent = new CustomEvent('OnCreatedNewGame', {detail: {isReset: isReset}});
    document.dispatchEvent(newGameEvent);

    setState('GameStarted', true);
}


document.addEventListener('OnGameLoaded', function() {
    if (GameStarted)
        return;
    initializeGameArea(GridColumns, GridRows);
    initializeTutorial();
    if (window.OldGridColumns || window.OldGridRows){
        console.log('Area of loaded game is smaller than default. Populating new area starting at depth ' + window.OldGridRows + '. Target depth: ' + GridRows + '.');
        createInitialBuildings(window.OldGridColumns, window.OldGridRows);
    }
    startGame();
    setState('GameStarted', true);
});

function startGame() {
    markAllReachableExcavationLocations();
    recalculateAllTunnelTileNumbers();
    if (!Timer)
        setState('Timer', setInterval(scheduleTickEvents, 1000));

    generateCSS(true);

    /* The start event is where the cast is recalculated and every global building
     * buff is re-applied to every subject, which is several passes over the same
     * people. Batched, that reaches each listener once per person instead of once
     * per person per pass - one event for the whole cascade rather than one per
     * person per pass. The batch belongs to person-buff-system.js: it opens it on
     * the event just before OnGameStart and closes it on the one just after, so
     * a listener of either of those sees the world as it already is. */
    document.dispatchEvent(new CustomEvent('OnGameStartBefore'));
    document.dispatchEvent(new CustomEvent('OnGameStart'));
    document.dispatchEvent(new CustomEvent('OnGameStartLate'));
    document.dispatchEvent(new CustomEvent('OnGameStartLatest'));
}


const tickEvent = new CustomEvent('OnTick');
const tickEventAlways = new CustomEvent('OnTickAlways');

export function scheduleTickEvents() {
    if (Ticking)
        document.dispatchEvent(tickEvent);

    // Some scripts (saving the game) should never be paused
    document.dispatchEvent(tickEventAlways);
}


document.addEventListener('OnNewGameRequested', (event) => {
    createNewGame(event.detail?.isReset ?? false);
});

document.addEventListener('OnTickRequested', () => {
    scheduleTickEvents();
});


/* Columns and rows of the game should be defined once and only once (at the top of this file). */
function generateCSS(initialGeneration) {
    let r = document.querySelector(':root');
    /* The world is laid out once at the default cell size and never re-laid out
     * for zoom. The camera scales the whole world with a transform instead, so
     * --cell-size must not follow TileSizeCurrent. */
    if (initialGeneration) {
        r.style.setProperty('--cell-size', Math.floor(Number(TileSizeDefault)) + "px");
    }

    /* pixelating before max zoom will lead to artifacts with the animation compression */
    /* pre-rendering super-sampled images will lead to performance degradation in Chrome */
    /* So this is pretty much the only solution left while keeping it as DOM objects */
    /* Images look a bit blurry between 1.0 and 1.9, but this is a tradeoff I can live with */
    if (TileSizeCurrent / TileSizeDefault >= 2) {
        r.classList.add('apply-pixelate');
    } else {
        r.classList.remove('apply-pixelate');
    }

    r.style.setProperty('--grid-area-columns', GridColumns);
    r.style.setProperty('--grid-area-rows', GridRows);
    r.style.setProperty('--grid-area-look-ahead-cells', LookAheadCells + CurrentDeepestLevel > GridRows ? 4 : LookAheadCells);
}

document.addEventListener('OnGameAreaSizeChange', function() {generateCSS(false);});