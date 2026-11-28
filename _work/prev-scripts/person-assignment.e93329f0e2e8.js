import {Adventures, Buildings, CurrentVisitor, Persons, PersonSkillMax} from './state.db96310d5d48.js';
import {updatePersonAssignmentDisplay} from './person-token-representation.d694983c23cd.js';
import {checkIfPersonHasBuff} from './person-buff-system.4cffc0783b81.js';
import {planElementPersonSlotAssignment} from './person-slots.85d2026f0bfb.js';


export function unassignPerson (prefabId) {
    const event = new CustomEvent('OnPersonUnassigned', {
        detail: {
            personId: prefabId,
            oldAssignment: Persons[prefabId]?.assignment
        }
    });

    if (!Persons[prefabId]?.assignment)
        return true;

    if (Persons[prefabId].assignment === 'removed') {
        console.log('Tried to unassign a person that was removed from the game.');
        return false;
    }
    if (Persons[prefabId].assignment === 'pending') {
        console.log('Tried to unassign a person that is still waiting for acceptance.');
        return false;
    }
    else if (Persons[prefabId].assignment.includes('element')){
        Persons[prefabId].assignment = null;
        document.dispatchEvent(event);
        return true;
    }
    else if (Buildings[Persons[prefabId].assignment]) {
        if (Buildings[Persons[prefabId].assignment].special.school?.started) {
            console.log("Cannot unassign person from school during a lesson.");
            return false;
        }
        const previousAssignmentAsWorker = Buildings[Persons[prefabId].assignment].assignedWorkers.indexOf(prefabId);
        Buildings[Persons[prefabId].assignment].assignedWorkers.splice(previousAssignmentAsWorker, 1);
        Persons[prefabId].assignment = null;
        document.dispatchEvent(event);
        return true;
    }
    else if (Adventures[Persons[prefabId].assignment]) {
        const adventure = Adventures[Persons[prefabId].assignment];
        const reportPending = (adventure.state === 'completed' && !adventure.outcome?.claimed);
        if (adventure.state === 'started' || reportPending) {
            console.log("Cannot unassign a person from an adventure that is underway or whose report has not been claimed.");
            return false;
        }
        const previousAssignmentAsAdventurer = adventure.assignedPersonIds.indexOf(prefabId);
        adventure.assignedPersonIds.splice(previousAssignmentAsAdventurer, 1);
        Persons[prefabId].assignment = null;
        document.dispatchEvent(event);
        return true;
    }


    // If nothing fits, unassign anyway.
    console.warn('Something went wrong. Unassigning a person from unknown assignment');
    Persons[prefabId].assignment = null;
    document.dispatchEvent(event);
    return true;
}


export function trySetPersonAssignment (personId, assignment, slotIndex) {
    if (Persons[personId].assignment === 'removed' || Persons[personId].assignment === 'pending')
        return false;

    if (assignment.includes('element'))
        return trySetPersonAssignmentToElement(personId, assignment, slotIndex);

    const currentAdventure = Adventures[Persons[personId].assignment];
    if (currentAdventure && currentAdventure.state === 'completed' && !currentAdventure.outcome?.claimed) {
        console.log("Cannot reassign a person from an adventure whose report has not been claimed.");
        return false;
    }

    if (assignment === 'unassigned-people')
        assignment = null;

    if (!unassignPerson(personId))
        return false;

    Persons[personId].assignment = assignment;
    updatePersonAssignmentDisplay(personId, true);

    if (assignment === 'removed') {
        const event = new CustomEvent('OnPersonRemoved', { detail: {personId: personId}});
        document.dispatchEvent(event);
    }
    return true;
}


/* A trade item is a row of individual slots, like a building or an adventure.
 * The shared planner resolves the slot; the visitor offer decides whether this
 * subject fits it. */
function planElementAssignment(personId, assignment, slotIndex) {
    const plan = planElementPersonSlotAssignment(assignment, personId, slotIndex);
    if (!plan)
        return null;
    if (!checkIfElementAssignmentIsValid(personId, assignment, [personId, plan.occupant]))
        return null;
    return plan;
}

export function canSetPersonAssignmentToElement(personId, assignment, slotIndex) {
    return Boolean(planElementAssignment(personId, assignment, slotIndex));
}

function trySetPersonAssignmentToElement(personId, assignment, slotIndex) {
    const plan = planElementAssignment(personId, assignment, slotIndex);
    if (!plan)
        return false;

    const {currentSlot, alreadyAssigned, targetSlot, occupant} = plan;

    if (alreadyAssigned) {
        if (occupant && occupant !== personId) {
            Persons[occupant].personSlot = currentSlot;
            Persons[personId].personSlot = targetSlot;
            updatePersonAssignmentDisplay(occupant, true);
            updatePersonAssignmentDisplay(personId, true);
        }
        else {
            Persons[personId].personSlot = targetSlot;
            updatePersonAssignmentDisplay(personId, true);
        }
        return true;
    }

    /* Take the incoming person out first, so a person who cannot leave their
     * current assignment does not displace the slot's occupant. */
    if (!unassignPerson(personId))
        return false;

    if (occupant) {
        if (!unassignPerson(occupant))
            return false;
        updatePersonAssignmentDisplay(occupant, true);
    }

    Persons[personId].assignment = assignment;
    Persons[personId].personSlot = targetSlot;
    updatePersonAssignmentDisplay(personId, true);
    return true;
}

function checkIfElementAssignmentIsValid(personId, assignment, ignoredPersonIds = []) {
    if (CurrentVisitor) {
        for (let i=0; i < CurrentVisitor.trade.length; i++) {
            if (assignment !== 'element-' + CurrentVisitor.trade[i].id)
                continue;

            switch (CurrentVisitor.trade[i].type) {
                case 'person-remove':
                    if (personId === 'ruler-0')
                        return false;
                    if (!checkIfSlotIsFree(assignment, CurrentVisitor.trade[i].maxBuy, ignoredPersonIds))
                        return false;
                    break;
                case 'person-buff':
                    if (!checkIfSlotIsFree(assignment, CurrentVisitor.trade[i].amount, ignoredPersonIds))
                        return false;

                    if (checkIfPersonHasBuff(Persons[personId], assignment.replace('element-', '')))
                        return false;

                    if (Persons[personId].invisibleTags?.includes('canNotBeBuffed'))
                        return false;
                    break;
                case 'person-skill':
                    if (!checkIfSlotIsFree(assignment, CurrentVisitor.trade[i].amount, ignoredPersonIds))
                        return false;

                    if (Persons[personId][CurrentVisitor.trade[i].id + 'Base'] >= PersonSkillMax)
                        return false;

                    if (Persons[personId].invisibleTags?.includes('canNotLevel'))
                        return false;
                    break;
                default:
                    break;
            }
        }
    }

    return true;
}

function checkIfSlotIsFree(assignment, max, ignoredPersonIds = []) {
    let currentlyAssigned = 0;
    for (const [id, person] of Object.entries(Persons)) {
        if (person.assignment === assignment && !ignoredPersonIds.includes(id))
            currentlyAssigned++;
    }
    if (currentlyAssigned >= max)
        return false;
    else
        return true;
}

document.addEventListener('OnRequestUnassignAll', function() {
    for (let index in Persons) {
        if (Persons[index].assignment !== 'removed' && Persons[index].assignment !== 'pending') {
            unassignPerson(index);
            updatePersonAssignmentDisplay(Persons[index].prefabId, false);
        }
    }
});