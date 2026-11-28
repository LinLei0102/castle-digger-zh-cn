import {Buildings} from './state.db96310d5d48.js';
import {isTouchDevice} from './input-device.8992f38ec72a.js';
import {getBuildingDimensionsFromCenter, testIfBuildingPlacementIsValid} from './building-rules-grid.490482464cef.js';
import {createDraggable, createDropZone} from './input-drag-and-drop.502f9e037bf9.js';
import {PrefabBuildings} from './_game-data.edf2159c5424.js';


// Currently the inventory is only used for building blueprints. But more inventory-item types are planned (i.e. upgrades).

/* ############### interact.js integration ############### */
document.addEventListener('OnGameStart', function() {
    let startAxis = (isTouchDevice()) ? 'y' : 'xy';
    createDraggable('.inventory-item', updateOnStartDragging, updateAfterDraggingEnd, {startAxis: startAxis, dragScale: 0.33});
    createDropZone('.building.empty', '.inventory-item', updateOnDropzoneEnter, updateOnDropzoneLeave, trySetConstructionByDragAndDrop);
}, { once: true });


/* ############### Callback function when a drop zone received an inventory-item ############### */
function trySetConstructionByDragAndDrop (buildingPrefabId, dropZoneCoords, dropZoneId) {
    const [x,y] = dropZoneCoords.split(',');
    document.dispatchEvent(new CustomEvent('OnDroppedBuildingIntoFittingTile', {detail: {prefabId: buildingPrefabId, x: Number(x), y: Number(y)}}));
}

/* ############### Callback function when starting to drag an inventory-item ############### */
const body = document.getElementsByTagName('body')[0];
function updateOnStartDragging(element) {
    const placeholderElement = document.createElement('div');
    placeholderElement.classList.add('inventory-item');
    element.parentElement.insertBefore(placeholderElement, element);
    body.classList.add('overlay-construction-drag');
    // Mark all non-fitting empty spaces
    for (let buildingKey in Buildings) {
        Buildings[buildingKey].Element.classList.remove("fits-here");

        if (testIfBuildingPlacementIsValid(Buildings[buildingKey].x, Buildings[buildingKey].y, element.dataset.prefabId))
            Buildings[buildingKey].Element.classList.add("fits-here");
    }
}

/* ############### Callback function when entering a dropzone ############### */
function updateOnDropzoneEnter(element, dropzone) {
    const [x, y] = dropzone.dataset.coords.split(',');
    dragOverEffect(element.dataset.prefabId, Number(x), Number(y));
}
/* ############### Callback function when leaving a dropzone ############### */
function updateOnDropzoneLeave(element, dropzone) {
    cleanDirtiedBuildingElements();
}

/* ############### Callback function when dropping or failing to drop an inventory-item onto a drop zone ############### */
function updateAfterDraggingEnd (element) {
    body.classList.remove('overlay-construction-drag');
    element.remove();
    document.dispatchEvent(new CustomEvent('OnDroppedBuildingAnywhere', {detail: {prefabId: element.dataset.prefabId}}));
    cleanDirtiedBuildingElements();
}



let dirtiedBuildingElements = [];
function cleanDirtiedBuildingElements() {
    dirtiedBuildingElements.forEach(dirty => {
        dirty.classList.remove('drop-target');
    });
    dirtiedBuildingElements = [];
}
// Highlight not only the currently dragged over tile, but all tiles that the building would occupy
function dragOverEffect (draggingPrefabId, x, y) {
    if (!PrefabBuildings[draggingPrefabId]) {
        console.warn("Unknown prefabId received when defining dragover behaviour for " + draggingPrefabId);
        return;
    }

    const width = PrefabBuildings[draggingPrefabId].width;
    const height = PrefabBuildings[draggingPrefabId].height;
    const coords = getBuildingDimensionsFromCenter(x, y, width, height);

    for (let i = 0; i < coords.length; i++) {
        const tile = Buildings[coords[i][0] + "," + coords[i][1]];
        if (!tile || !tile.isEmpty)
            return;
    }

    for (let i = 0; i < coords.length; i++) {
        const tile = Buildings[coords[i][0] + "," + coords[i][1]];
        tile.Element.classList.add('drop-target');
        dirtiedBuildingElements.push(tile.Element);
    }
}
