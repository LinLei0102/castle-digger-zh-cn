import {Buildings, Persons} from './state.db96310d5d48.js';
import {
    flushBuildingBonuses,
    invalidateAllBuildingBonuses,
    invalidateBuildingBonuses,
    invalidateGlobalBonuses,
    recalculateGlobalBonuses
} from './bonus-system.da67e477d9d1.js';
import {setBuildingSlotCount} from './grid-building.ff62c4be426c.js';


// Slots are recomputed while the save is still being loaded, before the worker lists are rebuilt.
// Unassigning workers then would act on a half-built state.
let initializingBonuses = true;

// These globals only change through innovations and do not depend on the buildings. The game
// reads them before OnGameStart - LookAheadCells builds the grid CSS, PersonSkillMax caps the
// starting buffs - so they are recomputed as soon as the save's innovations are loaded.
const INNOVATION_ONLY_GLOBALS = [
    'MinorAdventuresPerRegion',
    'LookAheadCells',
    'PersonSkillMax',
    'PersonTraitsMax'
];

document.addEventListener('OnBaseDataLoaded', function() {
    recalculateGlobalBonuses(INNOVATION_ONLY_GLOBALS);
});

function invalidateProductionForBuilding(building) {
    if (!building)
        return;
    invalidateBuildingBonuses(building, ['production.workerSkill', 'production.value']);
}

function invalidateProductionForPerson(prefabId) {
    const person = Persons[prefabId];
    if (!person)
        return;
    invalidateProductionForBuilding(Buildings[person.assignment]);
}


document.addEventListener('OnBuildingBonusesRecalculated', function(event) {
    const {building, targets} = event.detail;

    if (targets.includes('slots'))
        setBuildingSlotCount(building, building.slots, initializingBonuses);

    if (targets.includes('production.value'))
        document.dispatchEvent(new CustomEvent('OnProductionValueRecalculated', {detail: {building: building}}));
});

document.addEventListener('OnBuildingConstructionFinish', function(event) {
    invalidateBuildingBonuses(event.detail.building);
    invalidateGlobalBonuses();
});

document.addEventListener('OnBuildingChange', function(event) {
    invalidateBuildingBonuses(event.detail.newBuilding);
    invalidateGlobalBonuses();
});

document.addEventListener('OnGameStart', function() {
    // Recompute synchronously BEFORE OnGameStartLate:
    // person-token-representation trims workers above the slot count in its OnGameStartLate handler.
    // That module is evaluated before this one (grid-building imports it), so it would
    // otherwise see the prefab's default slot count and drop the extra workers.
    initializingBonuses = true;
    invalidateAllBuildingBonuses();
    invalidateGlobalBonuses();
    flushBuildingBonuses();
    queueMicrotask(() => {
        initializingBonuses = false;
    });
}, {once: true});

document.addEventListener('OnInnovationAdded', function() {
    invalidateAllBuildingBonuses();
    invalidateGlobalBonuses();
});

document.addEventListener('OnVicinityBonusApplied', function(event) {
    invalidateBuildingBonuses(event.detail.building);
});

document.addEventListener('OnPersonAssignedAsWorker', function(event) {
    invalidateProductionForBuilding(event.detail.building);
});

document.addEventListener('OnPersonUnassigned', function(event) {
    invalidateProductionForBuilding(Buildings[event.detail.oldAssignment]);
});

document.addEventListener('OnPersonSkillBuffsApplied', function(event) {
    invalidateProductionForPerson(event.detail.prefabId);
});

document.addEventListener('OnPersonSkillBuffsAppliedBulk', function(event) {
    for (const prefabId of event.detail.prefabIds)
        invalidateProductionForPerson(prefabId);
});
