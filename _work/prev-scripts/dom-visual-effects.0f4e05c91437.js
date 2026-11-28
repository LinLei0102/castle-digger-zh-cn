import {Buildings, TileSizeDefault} from './state.db96310d5d48.js';
import {getBuildingDimensionsFromOrigin} from './building-rules-grid.490482464cef.js';
import {getElementAbsolutePosition} from './dom-lookup.2e4a36266c22.js';
import {screenToWorldLayout} from './camera.cb3151c166c3.js';
import {PrefabBuildings, Innovations} from './_game-data.edf2159c5424.js';


function addClassForTime(element, classname, time) {
    element.classList.add(classname);
    setTimeout(() => element.classList.remove(classname), time * 1000);
}


document.addEventListener('OnBuildingConstructionFinish', function(event) {
    if (!event.detail.isNew)
        return;
    const building = event.detail.building;
    if (building.isRock)
        return;
    if (building.prefabId === "tunnel")
        return;

    addClassForTime(building.Element, "effect-new", 3);
});

document.addEventListener('OnEmptyDummieSplit', function(event) {
    for (let i = 0; i < event.detail.coords.length; i++) {
        const x = event.detail.coords[i][0];
        const y = event.detail.coords[i][1];
        const building = Buildings[x + "," + y];
        addClassForTime(building.Element, "effect-new", 3);
    }
});



document.addEventListener('OnAddedItemToInventory', function(event) {
    const newItemId = event.detail.prefabId;
    const inventoryItemRepresentations = document.getElementById("inventory").getElementsByClassName("inventory-item");
    Array.from(inventoryItemRepresentations).forEach((element) => {
        const prefabId = element.dataset.prefabId;
        if (prefabId === newItemId)
            addClassForTime(element, "effect-new", 3);
    });
});

document.addEventListener('OnInnovationAdded', function(event) {
    if (!Innovations[event.detail.id])
        return;
    if (Innovations[event.detail.id].target !== "building")
        return;
    const affectedBuildings = Innovations[event.detail.id].affectedBuildings;
    const inventoryItemRepresentations = document.getElementById("inventory").getElementsByClassName("inventory-item");
    Array.from(inventoryItemRepresentations).forEach((element) => {
        for (let i = 0; i < affectedBuildings.length; i++) {
            const prefabId = element.dataset.prefabId;
            if (prefabId === affectedBuildings[i])
                addClassForTime(element, "effect-new", 3);
        }
    });
});



document.addEventListener('OnBuildingConstructionFinish', function(event) {
    if (event.detail.isNew)
        placementEffect(event.detail.building);
    else {
        let building = PrefabBuildings[event.detail.building.previousBuildingId];
        building.x = event.detail.building.x;
        building.y = event.detail.building.y;
        placementEffect(building);
    }
});


document.addEventListener('OnBuildingConstruction', function(event) {
    if (event.detail.loadedFromSave)
        return;
    placementEffect(event.detail.building);
});

document.addEventListener('OnBuildingReplaced', function(event) {
    if (event.detail.loadedFromSave)
        return;
    placementEffect(event.detail.newBuilding);
});

const worldSpace = document.getElementById('world-space');
export function placementEffectForElement(element, alignBottom = false) {
    const tilePosition = getElementAbsolutePosition(element);
    const layout = screenToWorldLayout(tilePosition.left, tilePosition.top);
    const offsetFactor = 0.2;
    const x = layout.x - TileSizeDefault * offsetFactor;
    const y = alignBottom
        ? screenToWorldLayout(tilePosition.left, tilePosition.top + tilePosition.height).y - TileSizeDefault * 1.4
        : layout.y - TileSizeDefault * offsetFactor;
    const effect = addOverlayEffectForTime(worldSpace, 'effect-placement', 2, x, y);
    effect.style.filter = `hue-rotate(${Math.random() * 90 - 45}deg)`;
}

function placementEffect(building) {
    const coords = getBuildingDimensionsFromOrigin(building.x, building.y, building.width, building.height);
    for (let i = 0; i < coords.length; i++)
        placementEffectForElement(Buildings[coords[i][0] + ',' + coords[i][1]].Element);
}

export function addOverlayEffectForTime(parent, classname, time, positionX, positionY) {
    const effectLayer = document.createElement('div');
    effectLayer.classList.add(classname);
    parent.append(effectLayer);
    effectLayer.style.left = positionX + 'px';
    effectLayer.style.top = positionY  + 'px';
    setTimeout(() => effectLayer.remove(), time * 1000);
    return effectLayer;
}