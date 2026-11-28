import {Adventures, Persons} from './state.db96310d5d48.js';
import {updatePersonAssignmentDisplay} from './person-token-representation.d694983c23cd.js';
import {unassignPerson} from './person-assignment.e93329f0e2e8.js';
import {planAdventurePersonSlotAssignment} from './person-slots.85d2026f0bfb.js';


export function canPersonJoinAdventure(personId, adventure) {
    const person = Persons[personId];
    if (!adventure || !person)
        return false;
    if (adventure.state !== 'unstaged' && adventure.state !== 'staged')
        return false;
    return !(person.invisibleTags?.includes('canNotAdventureAlone') && (adventure.assignedPersonIds || []).length === 0);
}

export function canPersonBeAssignedAsAdventurer(personId, adventureId) {
    return canPersonJoinAdventure(personId, Adventures[adventureId]);
}

export function trySetPersonAssignmentAsAdventurer (personId, adventureId, slotIndex) {
    const adventure = Adventures[adventureId];
    if (!adventure || (adventure.state !== 'unstaged' && adventure.state !== 'staged'))
        return false;

    const person = Persons[personId];
    if (!person)
        return false;

    if (person.assignment === adventureId) {
        if (slotIndex !== undefined) {
            const {targetSlot, replaced, currentSlot} = planAdventurePersonSlotAssignment(adventure, personId, slotIndex);
            if (targetSlot !== undefined) {
                if (replaced && replaced !== personId && Persons[replaced])
                    Persons[replaced].personSlot = currentSlot;
                person.personSlot = targetSlot;
                updatePersonAssignmentDisplay(personId, true);
                if (replaced && replaced !== personId)
                    updatePersonAssignmentDisplay(replaced, true);
            }
        }
        document.dispatchEvent(new CustomEvent('OnPersonAssignedAsAdventurer', { detail: {personId: personId, adventureId: adventureId}}));
        return true;
    }

    if (!canPersonJoinAdventure(personId, adventure))
        return false;

    const {targetSlot, replaced, changed} = planAdventurePersonSlotAssignment(adventure, personId, slotIndex);
    if (!changed)
        return false;

    // Take the incoming person out first, so a person who cannot leave their current assignment does not displace the slot's occupant.
    if (!unassignPerson(personId))
        return false;

    if (replaced) {
        if (!unassignPerson(replaced))
            return false;
        if (Persons[replaced])
            Persons[replaced].personSlot = undefined;
        updatePersonAssignmentDisplay(replaced, true);
    }

    assignPersonToAdventure(personId, adventureId, targetSlot);
    document.dispatchEvent(new CustomEvent('OnPersonAssignedAsAdventurer', { detail: {personId: personId, adventureId: adventureId}}));
    return true;
}

function assignPersonToAdventure(personId, adventureId, slotIndex) {
    const adventure = Adventures[adventureId];
    Persons[personId].assignment = adventureId;
    Persons[personId].personSlot = slotIndex;

    // The king is always leading adventures if he is assigned to one (meaning that his is the first portrait in a mission report)
    // Exceptions must be explicitly configured by the adventure
    const kingLeads = !adventure.reporterCannotBeRuler && personId === 'ruler-0';
    const kingWouldReport = adventure.reporterCannotBeRuler && adventure.assignedPersonIds[0] === 'ruler-0';
    if (kingLeads || kingWouldReport)
        adventure.assignedPersonIds.unshift(personId);
    else
        adventure.assignedPersonIds.push(personId);
    updatePersonAssignmentDisplay(personId, true);
}

export function unassignAllPersonsFromAdventure(adventure) {
    // Iterate backwards because we're removing elements
    for (let i = adventure.assignedPersonIds.length - 1; i >= 0; i--) {
        const personId = adventure.assignedPersonIds[i];
        if (Persons[personId]) {
            unassignPerson(personId);
            updatePersonAssignmentDisplay(personId, true);
        }
    }
}
