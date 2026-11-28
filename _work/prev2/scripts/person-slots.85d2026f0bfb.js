import {Adventures, Buildings, CurrentVisitor, Persons} from './state.db96310d5d48.js';

/* Which visual slot every assigned person occupies.
 *
 * The slot number is stored on the person (`personSlot`).
 * It can be missing (a person saved before slots existed) or stale (two people naming the same slot after a load).
 * Resolving the whole list at once lets the first valid claim keep its slot
 * and gives everyone else a free one, instead of letting two people overlap in one slot.
 * Resolution never writes state; `persistPersonSlotResolution` is the one explicit writer.
 * */
function resolvePersonSlots(assignedIds, slotCount) {
    const slots = new Map();
    const used = new Set();

    for (const personId of assignedIds) {
        const slotIndex = Persons[personId]?.personSlot;
        if (Number.isInteger(slotIndex) && slotIndex >= 0 && slotIndex < slotCount && !used.has(slotIndex)) {
            slots.set(personId, slotIndex);
            used.add(slotIndex);
        }
    }

    for (let index = 0; index < assignedIds.length; index++) {
        const personId = assignedIds[index];
        if (slots.has(personId))
            continue;
        let slotIndex = index;
        if (used.has(slotIndex)) {
            slotIndex = -1;
            for (let candidate = 0; candidate < slotCount; candidate++) {
                if (!used.has(candidate)) {
                    slotIndex = candidate;
                    break;
                }
            }
        }
        /* More people than slots: give the extras slots past the end rather
         * than reusing one, so an over-full save can be told apart and trimmed. */
        if (slotIndex === -1)
            slotIndex = slotCount + index;
        slots.set(personId, slotIndex);
        used.add(slotIndex);
    }

    return {
        slots,
        slotCount,
        slotOf: (personId) => slots.has(personId) ? slots.get(personId) : -1,
        personAt: (slotIndex) => {
            for (const [personId, slot] of slots) {
                if (slot === slotIndex)
                    return personId;
            }
            return undefined;
        },
        firstEmpty: () => {
            const occupied = new Set(slots.values());
            for (let slotIndex = 0; slotIndex < slotCount; slotIndex++) {
                if (!occupied.has(slotIndex))
                    return slotIndex;
            }
            return 0;
        }
    };
}

function persistPersonSlotResolution(resolution) {
    for (const [personId, slotIndex] of resolution.slots) {
        if (Persons[personId])
            Persons[personId].personSlot = slotIndex;
    }
}

export function healPersonSlotFields() {
    for (const building of Object.values(Buildings))
        if (building?.assignedWorkers)
            persistPersonSlotResolution(buildingPersonSlots(building));
    for (const adventure of Object.values(Adventures))
        if (adventure?.assignedPersonIds)
            persistPersonSlotResolution(adventurePersonSlots(adventure));
    for (const tradeItem of CurrentVisitor?.trade ?? [])
        persistPersonSlotResolution(elementPersonSlots('element-' + tradeItem.id));
}

export function buildingPersonSlotCount(building) {
    const workers = building.assignedWorkers || [];
    /* A building can be read before its bonus recomputes the slot count.
     * Fall back to the worker count then, so a saved personSlot is not discarded
     * against an undefined count. */
    return Number.isInteger(building.slots) && building.slots > 0 ? building.slots : workers.length;
}

export function buildingPersonSlots(building) {
    return resolvePersonSlots(building.assignedWorkers || [], buildingPersonSlotCount(building));
}

export function buildingPersonSlotOf(building, personId) {
    return buildingPersonSlots(building).slotOf(personId);
}

export function adventurePersonSlotCount(adventure) {
    if (Number.isInteger(adventure.requiredPersons) && adventure.requiredPersons > 0)
        return adventure.requiredPersons;
    return adventure.assignedPersonIds?.length || 0;
}

export function adventurePersonSlots(adventure) {
    return resolvePersonSlots(adventure.assignedPersonIds || [], adventurePersonSlotCount(adventure));
}

/* The one slot assignment rule. `keepAssignedSlot` keeps a subject who is
 * already assigned in place when no slot is requested (adventure, trade);
 * `swapAssigned` swaps them with the occupant instead (building);
 * and `replaceWhenFull` lets a general drop replace the first slot when full
 * (building). The commit paths keep their own validation and effects. */
function planPersonSlotAssignment(assignedIds, slotCount, personId, slotIndex, {
    keepAssignedSlot = false,
    swapAssigned = false,
    replaceWhenFull = false
} = {}) {
    const ids = assignedIds.slice();
    const resolution = resolvePersonSlots(assignedIds, slotCount);
    const requestedSlot = Number.isInteger(slotIndex) && slotIndex >= 0 && slotIndex < slotCount
        ? slotIndex
        : undefined;
    const currentSlot = resolution.slotOf(personId);
    const alreadyAssigned = currentSlot >= 0;

    let targetSlot;
    if (requestedSlot !== undefined)
        targetSlot = requestedSlot;
    else if (alreadyAssigned && keepAssignedSlot)
        targetSlot = currentSlot;
    else if (!alreadyAssigned && ids.length >= slotCount && !replaceWhenFull)
        targetSlot = undefined;
    else
        targetSlot = resolution.firstEmpty();

    const occupant = targetSlot !== undefined ? resolution.personAt(targetSlot) : undefined;
    const base = {ids, targetSlot, replaced: null, changed: false, alreadyAssigned, currentSlot, occupant};

    if (alreadyAssigned) {
        if (!occupant || occupant === personId)
            return base;
        if (swapAssigned) {
            const personIndex = ids.indexOf(personId);
            const occupantIndex = ids.indexOf(occupant);
            if (personIndex >= 0 && occupantIndex >= 0) {
                ids[personIndex] = occupant;
                ids[occupantIndex] = personId;
            }
            return {...base, replaced: occupant, changed: true};
        }
        return {...base, replaced: occupant};
    }

    if (occupant) {
        ids[ids.indexOf(occupant)] = personId;
        return {...base, replaced: occupant, changed: true};
    }

    if (ids.length < slotCount) {
        ids.push(personId);
        return {...base, changed: true};
    }

    return base;
}

/* Adventure and the cursor preview share this rule, so they cannot drift. The
 * "a person cannot adventure alone" permission stays in the commit path. */
export function planAdventurePersonSlotAssignment(adventure, personId, slotIndex) {
    return planPersonSlotAssignment(
        adventure.assignedPersonIds || [],
        adventurePersonSlotCount(adventure),
        personId,
        slotIndex,
        {keepAssignedSlot: true}
    );
}

/* Trade items use the same personSlot field. The slot count is the number of
 * subjects the item accepts, which is the same count the visitor screen renders. */
function elementPersonSlotCount(assignment) {
    const tradeItem = CurrentVisitor?.trade?.find(item => 'element-' + item.id === assignment);
    if (!tradeItem)
        return 0;
    return tradeItem.maxBuy || tradeItem.amount || 0;
}

function elementAssignedPersonIds(assignment) {
    const assignedIds = [];
    for (const [personId, person] of Object.entries(Persons)) {
        if (person?.assignment === assignment)
            assignedIds.push(personId);
    }
    return assignedIds;
}

export function elementPersonSlots(assignment) {
    return resolvePersonSlots(elementAssignedPersonIds(assignment), elementPersonSlotCount(assignment));
}

export function planElementPersonSlotAssignment(assignment, personId, slotIndex) {
    const slotCount = elementPersonSlotCount(assignment);
    if (slotCount <= 0)
        return null;
    const plan = planPersonSlotAssignment(
        elementAssignedPersonIds(assignment),
        slotCount,
        personId,
        slotIndex,
        {keepAssignedSlot: true}
    );
    return plan.targetSlot === undefined ? null : plan;
}

/* The party as it would be after dropping `personId` on `slotIndex`, mirroring
 * `trySetPersonAssignmentAsWorker`: an explicit slot replaces its occupant, no
 * slot appends while there is room, and a person already in the building swaps
 * places with the occupant of the slot they are dropped on. */
export function buildingPersonIdsAfterAssignment(building, personId, slotIndex) {
    return planPersonSlotAssignment(
        building.assignedWorkers || [],
        buildingPersonSlotCount(building),
        personId,
        slotIndex,
        {swapAssigned: true, replaceWhenFull: true}
    );
}
