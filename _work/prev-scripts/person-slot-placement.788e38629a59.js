import {Persons} from './state.db96310d5d48.js';

const PERSON_SLOT_PLACEHOLDER_CLASS = 'person-slot-placeholder';

function createPersonSlotPlaceholder() {
    const placeholder = document.createElement('div');
    placeholder.className = PERSON_SLOT_PLACEHOLDER_CLASS;
    return placeholder;
}

/* The tokens are laid out by the flex container, so a slot with no person needs
 * an invisible placeholder to keep the tokens after it in their own slots. */
export function ensurePersonSlotChildren(tokenLayer, slotCount) {
    while (tokenLayer.children.length < slotCount)
        tokenLayer.appendChild(createPersonSlotPlaceholder());
    while (tokenLayer.children.length > slotCount
        && tokenLayer.lastElementChild.classList.contains(PERSON_SLOT_PLACEHOLDER_CLASS))
        tokenLayer.lastElementChild.remove();
}

function clampPersonSlot(slotIndex, slotCount) {
    return Math.max(0, Math.min(slotIndex, slotCount - 1));
}

export function placePersonTokenInSlot(tokenLayer, element, slotIndex, slotCount) {
    ensurePersonSlotChildren(tokenLayer, slotCount);
    const safeIndex = clampPersonSlot(slotIndex, slotCount);
    const currentIndex = Array.prototype.indexOf.call(tokenLayer.children, element);
    if (currentIndex === safeIndex)
        return;
    let oldSlot = null;
    if (currentIndex >= 0) {
        oldSlot = createPersonSlotPlaceholder();
        tokenLayer.replaceChild(oldSlot, element);
        ensurePersonSlotChildren(tokenLayer, slotCount);
    }
    const occupant = tokenLayer.children[safeIndex] ?? null;
    if (occupant && occupant.classList.contains(PERSON_SLOT_PLACEHOLDER_CLASS)) {
        occupant.replaceWith(element);
    } else if (occupant) {
        /* A swap updates the two tokens one after the other, so the destination
         * can still hold the other person's token. Move it into the slot this
         * token just left instead of leaving both tokens in one slot. */
        occupant.replaceWith(element);
        if (oldSlot?.parentElement === tokenLayer)
            oldSlot.replaceWith(occupant);
    } else {
        tokenLayer.appendChild(element);
    }
    ensurePersonSlotChildren(tokenLayer, slotCount);
}

/* A rebuilt slot group puts every token back at its stored slot instead of
 * appending them in array order. The caller supplies the assignment model, so
 * this works for adventures, trade offers and any future slot UI. */
export function updatePersonSlotsInGroup(tokenLayer, assignedIds, resolution) {
    if (!tokenLayer || !resolution)
        return;
    for (const personId of assignedIds) {
        /* The token element is owned by the person display and survives a modal
         * rebuild, so it is taken from the model rather than queried from the
         * freshly replaced token layer. */
        const element = Persons[personId]?.Element;
        if (!element)
            continue;
        placePersonTokenInSlot(tokenLayer, element, resolution.slotOf(personId), resolution.slotCount);
    }
}

/* A token leaving a slot leaves an empty one behind. Every token layer uses the
 * same class, so a trade slot keeps its position just like a building or an
 * adventure slot does. */
export function restorePersonSlotPlaceholder(element) {
    const parent = element?.parentElement;
    if (!parent?.classList.contains('person-slot-group__tokens'))
        return;
    parent.replaceChild(createPersonSlotPlaceholder(), element);
}

/* A drag pulls its token out of the slot before the drop decides where it goes,
 * so the slot has to be kept here rather than in the unassign display path. */
document.addEventListener('OnCursorDragStart', function(event) {
    restorePersonSlotPlaceholder(event.detail.element);
});

/* The one DOM slot hit test: the matching empty slot's data-slot-index, or
 * undefined when the point is not on an empty slot. */
export function personSlotIndexAt(container, x, y) {
    if (!container || !Number.isFinite(x) || !Number.isFinite(y))
        return undefined;
    const slots = container.querySelectorAll('.person-slot--empty');
    for (const slot of slots) {
        const rect = slot.getBoundingClientRect();
        if (x >= rect.left && x <= rect.right && y >= rect.top && y <= rect.bottom)
            return Number(slot.dataset.slotIndex);
    }
    return undefined;
}

/* The slot under the pointer of a drag event, read from the drop zone. */
export function personSlotIndexUnderDrop(dropZoneElement, dropEvent) {
    const pointer = dropEvent?.dragEvent;
    const clientX = pointer?.client?.x ?? pointer?.clientX;
    const clientY = pointer?.client?.y ?? pointer?.clientY;
    return personSlotIndexAt(dropZoneElement, clientX, clientY);
}
