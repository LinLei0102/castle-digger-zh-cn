
import {addResource, removeResource} from './resource-system.877ce7ae0dc5.js';


document.addEventListener('OnBuildingConstructionFinish', function(event) {
    reclaimResourcesOnConstructionFinish(event.detail.building);
});

function reclaimResourcesOnConstructionFinish(newBuilding) {
    for (let key in newBuilding.previousCost) {
        let previousCost = newBuilding.previousCost[key];
        addResource(previousCost.resource, previousCost.value);
    }
}

document.addEventListener('OnBuildingConstruction', function(event) {
    /* A building moved with the move tool is relocated for free. */
    if (event.detail.loadedFromSave || event.detail.free)
        return;
    payResourcesOnConstructionBegin(event.detail.building);
});

function payResourcesOnConstructionBegin(newBuilding) {
    if (newBuilding.partOfLargerBuilding)
        return;

    for (let key in newBuilding.cost) {
        let cost = newBuilding.cost[key];
        removeResource(cost.resource, cost.value);
    }
}