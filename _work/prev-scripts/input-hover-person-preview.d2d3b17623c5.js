import {Adventures} from './state.db96310d5d48.js';
import {isTouchDevice} from './input-device.8992f38ec72a.js';


/* ############### Hovering the mouse over a person should update all staged adventures with preview skills ############### */
document.addEventListener('OnNewPersonAdded', function(event) {
    if (isTouchDevice())
        return;
    setupHoverEvents(event.detail.person);
});
document.addEventListener('OnExistingPersonRecreated', function(event) {
    if (isTouchDevice())
        return;
    setupHoverEvents(event.detail.person);
});

let isMouseDown = false;
let isHovering = false;
document.addEventListener('mousedown', () => {
    isMouseDown = true;
});
document.addEventListener('mouseup', () => isMouseDown = false);

function setupHoverEvents(person) {
    person.Element.addEventListener('mouseenter', () => {
        if (isHovering)
            return;
        isHovering = true;

        if (
            isMouseDown ||
            person.assignment !== null ||
            window.UIElementRegistry.getUIElementById('popup-visitor')?.element ||
            Object.keys(Adventures).length === 0
        ) return;

        document.dispatchEvent(new CustomEvent('OnPersonHoverStart', {detail: { personId: person.prefabId }}));
    });
    person.Element.addEventListener('mouseleave', () => {
        if (!isHovering)
            return;

        isHovering = false;

        if (
            person.assignment !== null ||
            window.UIElementRegistry.getUIElementById('popup-visitor')?.element ||
            Object.keys(Adventures).length === 0
        ) return;

        document.dispatchEvent(new CustomEvent('OnPersonHoverEnd', {detail: { personId: person.prefabId }}));
    });
}
