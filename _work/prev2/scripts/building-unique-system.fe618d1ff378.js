import {addToInventory, removeFromInventory} from './inventory.ac42856e3542.js';
import {PrefabBuildings} from './_game-data.edf2159c5424.js';


document.addEventListener('OnBuildingChange', function(event) {
    if (event.detail.newBuilding.isUnique) {
        removeFromInventory(event.detail.newBuilding.prefabId);
    }
});


document.addEventListener('OnBuildingConstructionFinish', function(event) {
    if (!event.detail.building.previousBuildingId)
        return;

    if (PrefabBuildings[event.detail.building.previousBuildingId].isUnique) {
        let previousBuildingId = event.detail.building.previousBuildingId

        if (previousBuildingId === 'building-quarry-b')
            previousBuildingId = 'building-quarry-a';

        addToInventory(previousBuildingId);
    }
});
