import {UIComponent} from './ui-component.569fb224d1b4.js';
import {getIdlePersonIds} from './person-token-representation.eb8b25f43945.js';

/* Empty slots are always explainable; the input hint is added live only while
 * an idle subject can actually fill this slot. */
function personSlotEmptyAttributes(tooltip) {
    if (!tooltip)
        return null;
    return {
        'data-tooltip-is-trivial': 'true',
        'data-tooltip': tooltip
    };
}

/* Assigns the first idle subject the callback accepts, so a slot click skips a
 * subject that does not fit that slot instead of doing nothing. */
function tryAssignFirstIdlePersonToSlot(slot, assign) {
    const slotIndex = Number(slot?.dataset?.slotIndex);
    if (!Number.isInteger(slotIndex))
        return false;
    return getIdlePersonIds().some(personId => assign(personId, slotIndex));
}

const acceptAnyPerson = () => true;

export class UIPersonSlotGroup extends UIComponent {
    constructor({count = 0, variant = '', emptySlotTooltip = null, personSlotValidator = acceptAnyPerson, assignPerson = null} = {}) {
        super();
        this.count = count;
        this.variant = variant;
        this.emptySlotAttributes = personSlotEmptyAttributes(emptySlotTooltip);
        this.personSlotValidator = personSlotValidator;
        this.assignPerson = assignPerson;
    }

    createDOM() {
        const root = document.createElement('div');
        root.className = 'person-slot-group' + (this.variant ? ` person-slot-group--${this.variant}` : '');
        root.personSlotValidator = this.personSlotValidator;

        if (this.assignPerson) {
            this.addEventListener(root, 'click', event => {
                if (event.button !== 0)
                    return;
                const slot = event.target.closest?.('.person-slot--empty');
                if (!slot || !root.contains(slot))
                    return;
                if (tryAssignFirstIdlePersonToSlot(slot, this.assignPerson)) {
                    event.preventDefault();
                    event.stopPropagation();
                }
            });
        }

        const slots = document.createElement('div');
        slots.className = 'person-slot-group__slots';
        for (let index = 0; index < this.count; index++) {
            const slot = document.createElement('div');
            slot.className = 'person-slot person-slot--empty'
                + (this.variant ? ` person-slot--${this.variant}` : '');
            slot.dataset.slotIndex = String(index);
            if (this.emptySlotAttributes) {
                for (const [name, value] of Object.entries(this.emptySlotAttributes))
                    slot.setAttribute(name, value);
            }
            const inner = document.createElement('div');
            inner.className = 'person-slot__inner';
            slot.appendChild(inner);
            slots.appendChild(slot);
        }

        const tokens = document.createElement('div');
        tokens.className = 'person-slot-group__tokens'
            + (this.variant === 'trade' ? ' person-slot-group__dropzone' : '');

        root.appendChild(slots);
        root.appendChild(tokens);
        return root;
    }

    get tokenLayer() {
        return this.element?.querySelector('.person-slot-group__tokens') ?? null;
    }
}

export function mountPersonSlotGroup(placeholder, options = {}) {
    const count = Number(placeholder.dataset.slotCount) || 0;
    const group = new UIPersonSlotGroup({...options, count});
    group.mountOver(placeholder);
    return group;
}
