import {Buildings, Persons} from './state.db96310d5d48.js';
import {addBuffToPerson, removeBuffFromPerson} from './person-buff-system.4cffc0783b81.js';


function globalBuffNames(value) {
    if (Array.isArray(value))
        return value.filter(name => typeof name === 'string' && name !== '');
    const name = typeof value === 'string' ? value : value?.globalPersonBuff;
    return name ? [name] : [];
}

function tryAddBuffToAllPersons(buffValue) {
    const buffNames = globalBuffNames(buffValue);
    if (buffNames.length === 0)
        return;
    const personsArray = Object.values(Persons).filter(person => person.assignment !== 'pending');
    for (const buffName of buffNames) {
        personsArray.forEach((person) => {
            addBuffToPerson(person, buffName);
        });
    }
}

function removeBuffFromAllPersons(buffValue) {
    const buffNames = globalBuffNames(buffValue);
    if (buffNames.length === 0)
        return;
    const personsArray = Object.values(Persons).filter(person => person.assignment !== 'pending');
    for (const buffName of buffNames) {
        personsArray.forEach((person) => {
            removeBuffFromPerson(person, buffName);
        });
    }
}

function recalculateAllGlobalBuildingBuffs() {
    for (let index in Buildings){
        const building = Buildings[index];
        if (building.special.globalPersonBuff && !building.inConstruction && !building.partOfLargerBuilding) {
            removeBuffFromAllPersons(building.special.globalPersonBuff);
            tryAddBuffToAllPersons(building.special.globalPersonBuff);
        }
    }
}

document.addEventListener('OnBuildingConstructionFinish', function(event) {
    if (event.detail.building.special.globalPersonBuff && !event.detail.building.partOfLargerBuilding)
        tryAddBuffToAllPersons(event.detail.building.special.globalPersonBuff);
});
document.addEventListener('OnBuildingChange', function(event) {
    if (event.detail.previousBuilding.special.globalPersonBuff && !event.detail.previousBuilding.partOfLargerBuilding) {
        removeBuffFromAllPersons(event.detail.previousBuilding.special.globalPersonBuff);
    }
});
document.addEventListener('OnNewPersonAdded', function() {
    recalculateAllGlobalBuildingBuffs();
});
document.addEventListener('OnUndeadCursed', function() {
    recalculateAllGlobalBuildingBuffs();
});
document.addEventListener('OnUndeadHealed', function() {
    recalculateAllGlobalBuildingBuffs();
});
document.addEventListener('OnGameStart', function() {
    recalculateAllGlobalBuildingBuffs();
}, { once: true });
