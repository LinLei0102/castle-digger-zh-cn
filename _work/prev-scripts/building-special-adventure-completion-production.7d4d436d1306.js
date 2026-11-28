import {Buildings} from './state.db96310d5d48.js';
import {addResource} from './resource-system.877ce7ae0dc5.js';


function produceOnAdventureCompleted() {
    for (const building of Object.values(Buildings)) {
        if (building.inConstruction || building.partOfLargerBuilding)
            continue;
        const special = building.special.adventureCompletionProduction;
        if (!special)
            continue;
        if (building.assignedWorkers.length === 0 && building.slots !== 0)
            continue;
        const amount = Number(special.value) || 0;
        if (amount === 0 || typeof special.resource !== 'string')
            continue;
        addResource(special.resource, amount);
        document.dispatchEvent(new CustomEvent('OnProducerResourcesClaimed', {
            detail: {building: building, resource: special.resource, amount: amount}
        }));
    }
}

document.addEventListener('OnAdventureFinished', produceOnAdventureCompleted);
