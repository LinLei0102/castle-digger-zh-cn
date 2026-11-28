import {Buildings} from './state.db96310d5d48.js';
import {getVicinityBuildings} from './building-rules-grid.490482464cef.js';


document.addEventListener('OnGameStartLate', function() {
    Object.values(Buildings).forEach(
        building => {updateVisualOverlayData(building)}
    );
}, { once: true });


document.addEventListener('OnBuildingChange', function(event) {
    updateVisualOverlayData(event.detail.previousBuilding);
    getVicinityBuildings(event.detail.previousBuilding).forEach(
        building => {updateVisualOverlayData(building)}
    );
});
document.addEventListener('OnBuildingConstructionFinish', function(event) {
    updateVisualOverlayData(event.detail.building);
    getVicinityBuildings(event.detail.building).forEach(
        building => {updateVisualOverlayData(building)}
    );
});

function updateVisualOverlayData(building) {
    if (!building)
        return;
    if (building.partOfLargerBuilding)
        return;
    if (building.inConstruction)
        return;
    if (building.isRock)
        return;
    if (building.prefabId === 'cave' || building.prefabId === 'tunnel')
        return;

    const overlays = [];

    // Check each row (height level) of the building
    for (let row = 0; row < building.height; row++) {
        const currentY = building.buildingOriginY + row;

        const buildingToTheLeft = getRootBuildingAt(building.buildingOriginX - 1, currentY);
        const buildingToTheRight = getRootBuildingAt(building.buildingOriginX + building.width, currentY);
        const visualPosition = building.height - row;

        // This building behaves like rock at this row
        if (isVisuallyRock(building, visualPosition))
            continue;

        // LEFT
        if (buildingToTheLeft) {
            const leftRowFromTop = getRowFromTop(buildingToTheLeft, currentY);
            if (buildingToTheLeft.inConstruction || isVisuallyRock(buildingToTheLeft, leftRowFromTop)) {
                overlays.push(`bl${visualPosition}`);
            } else if (prefabIdsAreVisuallyEqual(buildingToTheLeft.prefabId, building.prefabId)) {
                overlays.push(`sl${visualPosition}`);
            }
        } else {
            overlays.push(`bl${visualPosition}`);
        }

        // RIGHT
        if (buildingToTheRight) {
            const rightRowFromTop = getRowFromTop(buildingToTheRight, currentY);
            if (buildingToTheRight.inConstruction ||  isVisuallyRock(buildingToTheRight, rightRowFromTop)) {
                overlays.push(`br${visualPosition}`);
            } else if (prefabIdsAreVisuallyEqual(buildingToTheRight.prefabId, building.prefabId)) {
                overlays.push(`sr${visualPosition}`);
            }
        } else {
            overlays.push(`br${visualPosition}`);
        }
    }

    /* On the building rather than on its element: the wall connections are drawn by
     * the renderer on the canvas, which reads them as game state, and nothing on
     * the tile shows them any more. */
    building.visualOverlays = overlays;
}

function getRowFromTop(building, worldY) {
    const rowFromBottom = worldY - building.buildingOriginY;
    return building.height - rowFromBottom;
}

function isVisuallyRock(building, rowFromTop) {
    if (!building)
        return true;

    // always treated as rock
    if (
        building.isRock ||
        building.prefabId === 'tunnel' ||
        building.prefabId === 'cave'
    ) {
        return true;
    }

    // special quarry case: bottom row behaves like rock
    if (building.prefabId === 'building-quarry-a') {
        return rowFromTop === 1;
    }

    return false;
}


function getBuildingAt(x, y) {
    return Buildings[`${x},${y}`] ?? null;
}

function getRootBuildingAt(x, y) {
    const b = getBuildingAt(x, y);
    return b ? getBuildingAt(b.buildingOriginX, b.buildingOriginY) : null;
}

function prefabIdsAreVisuallyEqual(id1, id2) {
    if (id1 === id2) return true;

    const equalPairs = [
        ['building-bedroom', 'building-bedroom-servants'],
        ['empty', 'clutter-ruins'],
        ['building-lifter', 'building-storage'],
        ['building-school-work', 'building-school-forage'],
        ['building-school-work', 'building-school-build'],
        ['building-school-forage', 'building-school-build'],
        ['entrance', 'clutter-wine-cellar'],
        ['entrance', 'building-visitors-hall'],
        ['entrance', 'building-chapel'],
        ['building-visitors-hall', 'building-chapel'],
    ];

    return equalPairs.some(([a, b]) =>
        (id1 === a && id2 === b) || (id1 === b && id2 === a)
    );
}