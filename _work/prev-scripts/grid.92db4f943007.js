import {Buildings, GridColumns, GridRows, setState} from './state.db96310d5d48.js';
import {getCostPerDepth, getConstructionTimeAtDepth} from './building-rules-economy.d6949d99d4f3.js';
import {setTile, updateConstructionNamePlate} from './grid-building.40d397c20c78.js';
import {getActiveBuildTool} from './build-tools.6230c2ab1d23.js';
import {t} from './i18n.8124385e0815.js';


/*
* initializeGameArea is used to initialize, but also to reinitialize after a change in size.
* */

const gridArea = document.getElementById('grid-area');
export function initializeGameArea(width, height) {
    // Append all changes as a fragment and only attach once.
    const fragment = document.createDocumentFragment();
    let appendedAny = false;

    for (let y = 0; y < height; y++) {
        for (let x = 0; x < width; x++) {
            const tileKey = `${x},${y}`;
            const existingBuilding = Buildings[tileKey];

            if (!existingBuilding?.Element) {
                const tileDiv = createTileElement();

                // Only do DOM-relative insertions when needed
                // (left neighbor or top row end exists -> existing game area size was changed).
                const leftNeighbor = Buildings[`${x - 1},${y}`];
                const topRowEnd = Buildings[`${width - 1},${y - 1}`];

                if (shouldPositionAfterExisting(x, leftNeighbor, topRowEnd)) {
                    const referenceElement = leftNeighbor?.Element || topRowEnd?.Element;
                    referenceElement.after(tileDiv); // minimal targeted insertion
                } else {
                    fragment.appendChild(tileDiv);
                    appendedAny = true;
                }

                const newTile = tileDiv;

                if (existingBuilding) {
                    updateExistingBuilding(existingBuilding, newTile, x, y);
                } else {
                    createNewBuilding(tileKey, newTile, x, y);
                }
            } else {
                removeSpecialClasses(existingBuilding.Element);
            }
        }
        addRowCostIndicator(y, fragment);
    }
    if (appendedAny) {
        gridArea.appendChild(fragment);
    }
}

function addRowCostIndicator(y, fragment) {
    // Deduplicate row indicator and batch creation
    let rowCostIndicator = gridArea.querySelector(`.row-cost-indicator[data-row="${y}"]`);

    const cost = getCostPerDepth(y);
    if (!rowCostIndicator) {
        rowCostIndicator = document.createElement('div');
        rowCostIndicator.classList.add('row-cost-indicator');
        rowCostIndicator.dataset.row = String(y);
        // gridRow is 1-based
        rowCostIndicator.style.gridRow = String(y + 1);
        fragment.appendChild(rowCostIndicator);
    }

    const text = cost + '×';
    const depthCostFactor = getCostPerDepth(y);
    const constructionTimeFactor = Math.round(getConstructionTimeAtDepth(y, 1, false) / 1);
    const tooltip = t('game.grid.depthTooltip', {depth: y + 1, digging: depthCostFactor, construction: constructionTimeFactor, richness: depthCostFactor});
    if (rowCostIndicator.innerText !== text)
        rowCostIndicator.innerText = text;
    if (rowCostIndicator.dataset.tooltip !== tooltip) {
        rowCostIndicator.dataset.tooltip = tooltip;
        rowCostIndicator.dataset.tooltipTitle = t('game.grid.depthTitle', {depth: y + 1});
    }
}

function createTileElement() {
    const tileDiv = document.createElement("div");
    tileDiv.classList.add("building");
    tileDiv.dataset.action = "building-click";
    return tileDiv;
}

function shouldPositionAfterExisting(x, leftNeighbor, topRowEnd) {
    return leftNeighbor?.Element || (x === 0 && topRowEnd?.Element);
}

function updateExistingBuilding(building, newTile, x, y) {
    const savedState = {
        constructionTotal: building.constructionTimeTotal,
        constructionProgress: building.constructionTimeProgress,
        previousBuildingId: building.previousBuildingId,
        productionState: building.special.production
    };

    building.Element = newTile;

    setTile(
        building.prefabId,
        x, y,
        building.partOfLargerBuilding,
        building.buildingOriginX,
        building.buildingOriginY,
        !building.inConstruction,
        true
    );

    // Restore saved state
    building.constructionTimeTotal = savedState.constructionTotal;
    building.constructionTimeProgress = savedState.constructionProgress;
    building.previousBuildingId = savedState.previousBuildingId;
    if (building.special.production) {
        building.special.production = savedState.productionState;
    }
    updateConstructionNamePlate(building);
}

function createNewBuilding(tileKey, newTile, x, y) {
    Buildings[tileKey] = {
        Element: newTile,
        assignedWorkers: []
    };
    setTile("rock", x, y, false, x, y, true, false);
}

function removeSpecialClasses(element) {
    element.classList.remove("last-tile-in-row", "row-cost-indicator");
}


/* currently unused/only for testing purposes, but this is a planned future feature */
window.increaseGameAreaSize = function increaseGameAreaSize(plusColumns, plusRows) {
    const oldColumns = GridColumns;
    const oldRows = GridRows;
    setState('GridColumns', GridColumns + plusColumns);
    setState('GridRows', GridRows + plusRows);
    initializeGameArea(GridColumns, GridRows);
    document.dispatchEvent(new CustomEvent('OnGameAreaSizeChange', { detail: {oldColumns: oldColumns, oldRows: oldRows}}));
}


gridArea.addEventListener('click', (event) => {

    const element = event.target.closest('[data-action]');
    if (!element) return;

    const buildingElement = element.closest('.building');
    const interactive = event.target.closest('button, summary, a, input, select, textarea, .person-assignment-token');
    if (element === buildingElement && interactive)
        return;

    const [ x, y ] = buildingElement.dataset.coords
        .split(',')
        .map(n => +n);
    const action = element.dataset.action;
    if (!action) return;

    let eventName;
    switch (action) {
        case 'building-click':
            if (getActiveBuildTool() === 'demolish')
                eventName = 'OnTileBtnDemolish';
            else
                eventName = 'OnTileClick';
            break;
        case 'building-delete':
            eventName = 'OnTileBtnDelete'; break;
        case 'building-abort':
            eventName = 'OnTileBtnAbort'; break;
        case 'building-school-start':
            eventName = 'OnTileBtnSchoolStart'; break;
        case 'building-school-abort':
            eventName = 'OnTileBtnSchoolAbort'; break;
        case 'building-recipe-selected':
            eventName = 'OnTileBtnRecipeChangeClick'; break;
        default:
            return;
    }

    /* Check for stored production before dispatching */
    const building = eventName === 'OnTileClick' ? Buildings[`${x},${y}`] : null;
    const hadClaimableResources = building?.special?.production?.some(
        recipe => (recipe.currentStorage ?? 0) > 0
    ) ?? false;

    document.dispatchEvent(new CustomEvent(eventName, { detail: { x: x, y: y, element: element, shiftKey: event.shiftKey } }));

    if (eventName === 'OnTileClick' && !hadClaimableResources)
        requestUndockedBuildingTooltip(buildingElement, event);
});

function requestUndockedBuildingTooltip(buildingElement, event) {
    const closestPrefab = buildingElement.closest('[data-prefab-id]');
    document.dispatchEvent(new CustomEvent('OnTooltipUndockingRequest', {
        detail: {
            x: event.clientX,
            y: event.clientY,
            tooltip: buildingElement.dataset.tooltip,
            tooltipKeys: buildingElement.dataset.tooltipKeys,
            tooltipTitle: buildingElement.dataset.tooltipTitle,
            prefabId: buildingElement.dataset.prefabId,
            closestPrefabId: closestPrefab ? closestPrefab.dataset?.prefabId : null,
            buildingCoords: buildingElement.dataset.coords
        }
    }));
}
