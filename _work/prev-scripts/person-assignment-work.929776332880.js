import {Buildings, Persons} from './state.db96310d5d48.js';
import {testIfBuildingCanBeDestroyed} from './building-rules-grid.490482464cef.js';
import {updatePersonAssignmentDisplay} from './person-token-representation.d694983c23cd.js';
import {unassignPerson} from './person-assignment.e93329f0e2e8.js';
import {buildingPersonIdsAfterAssignment, buildingPersonSlotCount, buildingPersonSlotOf, buildingPersonSlots} from './person-slots.85d2026f0bfb.js';


export function trySetPersonAssignmentAsWorker(prefabId, building, slotIndex) {
    if (!building) {
        console.error('This is not a building:' + prefabId);
        return;
    }
    const person = Persons[prefabId];
    if (!person)
        return;
    reconcileBuildingWorkerCapacity(building);
    if (building.special?.school) {
        if (building.special.school.started) {
            console.log("Cannot assign person to school during a lesson.");
            return;
        }
        if (person.invisibleTags?.includes('canNotLevel')) {
            console.log("Cannot assign character with Tag canNotLevel to school.");
            return;
        }
    }

    if (building.prefabId.includes('rock-addon-ruins')) {
        if (person.invisibleTags?.includes('canNotBeBuffed')) {
            console.log("Cannot assign character with Tag canNotBeBuffed to dungeon ruins.");
            return;
        }
    }
    const {targetSlot, replaced: otherPersonId} = buildingPersonIdsAfterAssignment(building, prefabId, slotIndex);
    const personAssignment = person.assignment;
    const otherBuilding = personAssignment ? Buildings[personAssignment] : undefined;

    /* Dropping a person back onto the slot they already occupy is a no-op. This
     * has to be checked by slot, not by the displaced person, because the
     * planner reports no displacement when the occupant is the dragged person. */
    const currentSlot = otherBuilding === building ? buildingPersonSlotOf(building, prefabId) : -1;
    if (otherBuilding === building && targetSlot === currentSlot) {
        updatePersonAssignmentDisplay(prefabId, true);
        return;
    }

    if (otherPersonId) {
        //Switch place with the person in the slot that was dropped on
        const draggedSlot = otherBuilding ? buildingPersonSlotOf(otherBuilding, prefabId) : undefined;
        if (unassignPerson (prefabId) && unassignPerson (otherPersonId)) {
            assignWorker(prefabId, building, targetSlot);
            if (otherBuilding)
                trySetPersonAssignmentAsWorker(otherPersonId, otherBuilding, draggedSlot);
            updatePersonAssignmentDisplay(otherPersonId, true);
            updatePersonAssignmentDisplay(prefabId, true);
        }
    }
    else if (building.assignedWorkers.length < buildingPersonSlotCount(building)) {
        if (unassignPerson (prefabId)) {
            assignWorker(prefabId, building, targetSlot);
            updatePersonAssignmentDisplay(prefabId, true);
        }
    }
    else if (building.isRock && building.assignedWorkers.length === 0){
        // Placing a person on a rock triggers an excavation and assigns the person in one step
        if (!testIfBuildingCanBeDestroyed(building.x, building.y))
            return;
        const event = new CustomEvent('OnDroppedPersonIntoDiggableRock', {detail: {x: building.x, y: building.y}});
        document.dispatchEvent(event);

        if (unassignPerson (prefabId)) {
            assignWorker(prefabId, building, targetSlot);
            updatePersonAssignmentDisplay(prefabId, true);
        }
    }
    else {
        unassignPerson(prefabId);
        updatePersonAssignmentDisplay(prefabId, true);
        console.warn("Dropped person onto building that has no empty slots.")
    }
}

/* A save can hold more workers than the building's recomputed slot count - a
 * slot bonus that is not active at load is skipped while the save is still
 * loading. Trim those before using the slots, so no token is laid out past the
 * last real slot. */
export function reconcileBuildingWorkerCapacity(building) {
    if (!building?.assignedWorkers || !(building.slots >= 0))
        return;
    const slots = buildingPersonSlots(building);
    const slotCount = buildingPersonSlotCount(building);
    const overflow = building.assignedWorkers.filter(personId => slots.slotOf(personId) >= slotCount);
    for (const personId of overflow) {
        if (unassignPerson(personId))
            updatePersonAssignmentDisplay(personId, true);
    }
}

function assignWorker(prefabId, building, slotIndex) {
    Persons[prefabId].assignment = building.buildingOriginX + "," + building.buildingOriginY;
    Persons[prefabId].personSlot = slotIndex;
    building.assignedWorkers.push(prefabId);
    const event = new CustomEvent('OnPersonAssignedAsWorker', {detail: {building: building, personId: prefabId}});
    document.dispatchEvent(event);
}


export function unassignAllWorkersFromBuilding(building) {
    // Iterate backwards because we're removing elements
    for (let i = building.assignedWorkers.length - 1; i >= 0; i--) {
        const workerKey = building.assignedWorkers[i];
        unassignPerson (workerKey);
        updatePersonAssignmentDisplay(workerKey, true);
    }
}