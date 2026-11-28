/* ############### Right click on a person token unassigns them, or quick-assigns an idle subject to a visitor/adventure ############### */

import {Adventures, Persons} from './state.db96310d5d48.js';
import {updatePersonAssignmentDisplay} from './person-token-representation.eb8b25f43945.js';
import {trySetPersonAssignment, unassignPerson} from './person-assignment.7eb258fc9a93.js';
import {trySetPersonAssignmentAsAdventurer} from './person-assignment-adventure.c66dc375027c.js';
import {isTouchDevice} from './input-device.8992f38ec72a.js';


/* A token can sit in the unassigned list, a building slot, a visitor slot, the
 * roster or a profile, so the handler is delegated from the document. Capture
 * phase: the right click must not reach the UI element handler that closes a
 * window, nor the browser's context menu. */
document.addEventListener('contextmenu', (event) => {
    if (isTouchDevice())
        return;

    const token = event.target.closest?.('.person-assignment-token');
    if (!token)
        return;

    event.preventDefault();
    event.stopPropagation();

    const person = Persons[token.dataset.prefabId];
    if (person)
        quickPersonAssignment(person, token);
}, true);

function quickPersonAssignment(person, token) {
    /* Start the move where the token was actually clicked. Roster and profile
     * show copies, so the person's real token can be somewhere else. */
    if (person.Element) {
        const rect = token.getBoundingClientRect();
        person.Element.setAttribute('data-x', rect.left + window.scrollX);
        person.Element.setAttribute('data-y', rect.top + window.scrollY);
    }

    if (person.assignment !== null) {
        if (unassignPerson(person.prefabId)) {
            updatePersonAssignmentDisplay(person.prefabId, true);
        }
    }
    else if (window.UIElementRegistry.getUIElementById('popup-visitor')?.element) {
        const firstInputSlotsElement = document.querySelector('#visitor-controls .visitor-person-input-slot');
        if (firstInputSlotsElement){
            trySetPersonAssignment(person.prefabId, firstInputSlotsElement.id);
        }
    }
    else if (Object.keys(Adventures).length > 0) {
        /* The open adventure modal is the one the player is looking at, so it
         * takes priority over any other staged adventure. Closing a modal
         * unregisters it, so the previous adventure cannot be picked here. */
        const openAdventureModal = Array.from(window.UIElementRegistry.getElementsOfType('UiElementAdventuresModal'))
            .find(modal => !modal.isMinimized);
        const openAdventureId = openAdventureModal?.adventureId;
        const openAdventure = openAdventureId ? Adventures[openAdventureId] : null;
        if (openAdventure && openAdventure.state === 'staged'
            && openAdventure.assignedPersonIds.length < openAdventure.requiredPersons) {
            trySetPersonAssignmentAsAdventurer(person.prefabId, openAdventureId);
        }
        else {
            const adventures = Object.entries(Adventures);
            for (let i = adventures.length - 1; i >= 0; i--) {
                const [adventureId, adventure] = adventures[i];
                if (adventure.state === 'staged' && adventure.assignedPersonIds.length < adventure.requiredPersons) {
                    trySetPersonAssignmentAsAdventurer(person.prefabId, adventureId);
                    break;
                }
            }
        }
    }

    /* A successful move already consumed these; on a refused move they would
     * otherwise become the stale start of the next animation. */
    person.Element?.removeAttribute('data-x');
    person.Element?.removeAttribute('data-y');
}
