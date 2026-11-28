import {Adventures, Buildings, Persons} from './state.db96310d5d48.js';
import {getFirstIdlePersonId, updatePersonAssignmentDisplay} from './person-token-representation.eb8b25f43945.js';
import {trySetPersonAssignment} from './person-assignment.7eb258fc9a93.js';
import {trySetPersonAssignmentAsWorker} from './person-assignment-work.872ac5885504.js';
import {trySetPersonAssignmentAsAdventurer} from './person-assignment-adventure.c66dc375027c.js';
import {createDraggable, createDropZone} from './input-drag-and-drop.502f9e037bf9.js';
import {buildingPersonSlotIndexAt, emptyBuildingPersonSlotIndexAt} from './webgl-renderer-overlays.1389e343fb90.js';
import {buildingPersonSlotCount} from './person-slots.85d2026f0bfb.js';
import {personSlotIndexUnderDrop} from './person-slot-placement.788e38629a59.js';


/* ############### interact.js integration ############### */
document.addEventListener('OnGameStart', function() {
    createDraggable('.person-assignment-token:not(.clone-draggable)', updateOnStartDragging, updateAfterDraggingEnd);
    createDraggable('.person-assignment-token.clone-draggable', updateOnStartDragging, updateAfterDraggingEnd, {
        cloneDraggable: true,
        canDrag: element => Persons[element.dataset.prefabId]?.assignment !== 'pending' && Persons[element.dataset.prefabId]?.assignment !== 'removed'
    });
    createDropZone('#unassigned-people', '.person-assignment-token', updateOnDropzoneEnter, updateOnDropzoneLeave, trySetPersonByDragAndDrop);
    createDropZone('.building.visible:not(.part-of-larger-building)', '.person-assignment-token', updateOnDropzoneEnter, updateOnDropzoneLeave, trySetPersonByDragAndDrop);
    createDropZone('.adventure-modal', '.person-assignment-token', updateOnDropzoneEnter, updateOnDropzoneLeave, trySetPersonByDragAndDrop);
    createDropZone('.adventure-poi', '.person-assignment-token', updateOnDropzoneEnter, updateOnDropzoneLeave, trySetPersonByDragAndDrop);
    createDropZone('.person-roster-idle', '.person-assignment-token', updateOnDropzoneEnter, updateOnDropzoneLeave, trySetPersonByDragAndDrop);
}, { once: true });

/* ############### Clicking an empty worker slot fills it with the first idle person ############### */
const gridArea = document.getElementById('grid-area');
gridArea?.addEventListener('click', tryAssignFirstIdleToEmptyBuildingSlot, true);
gridArea?.addEventListener('mousemove', updateEmptySlotHover);
gridArea?.addEventListener('mouseleave', clearEmptySlotHover);

let hoveredSlotBuilding = null;
let hoveredSlotIndex = -1;

/* The renderer colours the circle under the pointer, so the tile it is on has to
 * be re-measured whenever that changes. */
function setHoveredSlot (building, slotIndex) {
    if (building === hoveredSlotBuilding && slotIndex === hoveredSlotIndex)
        return;
    const previousBuilding = hoveredSlotBuilding;
    hoveredSlotBuilding = building;
    hoveredSlotIndex = slotIndex;
    previousBuilding?.Element?.classList.remove('slot-hovered');
    building?.Element?.classList.add('slot-hovered');
    document.dispatchEvent(new CustomEvent('OnSlotHoverChanged', {detail: {building, slotIndex, previousBuilding}}));
}

function clearEmptySlotHover () {
    setHoveredSlot(null, -1);
}

function updateEmptySlotHover (event) {
    if (document.body.classList.contains('build-tool-demolish') || document.body.classList.contains('build-tool-move')) {
        clearEmptySlotHover();
        return;
    }

    const buildingElement = event.target.closest?.('.building');
    if (!buildingElement || event.target.closest('button, summary, a, input, select, textarea, .person-assignment-token')) {
        clearEmptySlotHover();
        return;
    }

    const building = Buildings[buildingElement.dataset.coords];
    if (!building || building.special?.school?.started) {
        clearEmptySlotHover();
        return;
    }

    const slotIndex = emptyBuildingPersonSlotIndexAt(building, event.clientX, event.clientY);
    if (slotIndex < 0 || !getFirstIdlePersonId()) {
        clearEmptySlotHover();
        return;
    }

    setHoveredSlot(building, slotIndex);
}

function tryAssignFirstIdleToEmptyBuildingSlot (event) {
    if (event.button !== 0)
        return;
    if (document.body.classList.contains('build-tool-demolish') || document.body.classList.contains('build-tool-move'))
        return;

    const buildingElement = event.target.closest?.('.building');
    if (!buildingElement)
        return;
    if (event.target.closest('button, summary, a, input, select, textarea, .person-assignment-token'))
        return;

    const building = Buildings[buildingElement.dataset.coords];
    if (!building || building.special?.school?.started)
        return;

    /* The empty slots are canvas quads, so the point has to be mapped back onto
     * the tile before a click on one can be told from a click on the rest of it.
     * A tile being built has its countdown circle as its slot instead. */
    const slotIndex = emptyBuildingPersonSlotIndexAt(building, event.clientX, event.clientY);
    if (slotIndex < 0)
        return;

    const personId = getFirstIdlePersonId();
    if (!personId)
        return;

    trySetPersonAssignmentAsWorker(personId, building, slotIndex);
    clearEmptySlotHover();
    event.preventDefault();
    event.stopPropagation();
}

/* ############### Callback function when a drop zone received a person ############### */
function trySetPersonByDragAndDrop (personPrefabId, dropZoneCoords, dropZoneId, dropZoneElement, dropEvent) {
    if (dropZoneElement?.classList.contains('adventure-poi'))
        trySetPersonByDragAndDropOnPoi(personPrefabId, dropZoneId, dropZoneElement);
    else if (Buildings[dropZoneCoords]) {
        const building = Buildings[dropZoneCoords];
        trySetPersonAssignmentAsWorker(personPrefabId, building, slotIndexUnderDrop(building, dropEvent));
    }
    else if (dropZoneId in Adventures)
        trySetPersonAssignmentAsAdventurer(personPrefabId, dropZoneId, personSlotIndexUnderDrop(dropZoneElement, dropEvent));
    else
        trySetPersonAssignment(personPrefabId, dropZoneId, personSlotIndexUnderDrop(dropZoneElement, dropEvent));
}

// A drop on a slot replaces the worker there.
// A drop anywhere else on the tile falls back to the first free slot.
function slotIndexUnderDrop (building, dropEvent) {
    const pointer = dropEvent?.dragEvent;
    const clientX = pointer?.client?.x ?? pointer?.clientX;
    const clientY = pointer?.client?.y ?? pointer?.clientY;
    if (!building?.Element || !Number.isFinite(clientX) || !Number.isFinite(clientY))
        return undefined;
    const slotIndex = buildingPersonSlotIndexAt(building, clientX, clientY);
    return slotIndex >= 0 ? slotIndex : undefined;
}

/* A map POI is a shortcut into the staging modal: open it and assign the person right away. */
function trySetPersonByDragAndDropOnPoi (personPrefabId, adventureId, poiElement) {
    const adventure = Adventures[adventureId];
    if (!adventure || adventure.state === 'started' || adventure.state === 'completed')
        return;

    document.dispatchEvent(new CustomEvent('OnUIElementBtn', { detail: {target: poiElement}}));
    trySetPersonAssignmentAsAdventurer(personPrefabId, adventureId);
}

/* ############### Callback function when entering a dropzone ############### */
function updateOnDropzoneEnter(element, dropzone) {
    const event = new CustomEvent('OnPersonDragDropzoneEnter', { detail: {personElement: element, dropzoneElement: dropzone}});
    document.dispatchEvent(event);
}
/* ############### Callback function when leaving a dropzone ############### */
function updateOnDropzoneLeave(element, dropzone) {
    const event = new CustomEvent('OnPersonDragDropzoneLeave', { detail: {personElement: element, dropzoneElement: dropzone}});
    document.dispatchEvent(event);
}

/* ############### Callback function when starting to drag a person ############### */
const body = document.getElementsByTagName('body')[0];
function updateOnStartDragging(element) {
    if (!element)
        return;

    body.classList.add('overlay-person-drag');

    if (element.classList.contains('can-not-level'))
        body.classList.add('currently-dragged-can-not-level');
    if (element.classList.contains('can-not-be-buffed'))
        body.classList.add('currently-dragged-can-not-be-buffed');
    if (element.classList.contains('can-not-adventure-alone'))
        body.classList.add('currently-dragged-can-not-adventure-alone');

    // Mark all occupied buildings as full
    for (let buildingKey in Buildings) {
        Buildings[buildingKey].Element.classList.remove("full");

        if (Buildings[buildingKey].assignedWorkers.length >= buildingPersonSlotCount(Buildings[buildingKey]))
            Buildings[buildingKey].Element.classList.add("full");
    }
}

/* ############### Callback function when dropping or failing to drop a person onto a drop zone ############### */
function updateAfterDraggingEnd (element) {
    document.dispatchEvent(new CustomEvent('OnPersonDraggingEnd'));
    if (!element)
        return;

    body.classList.remove('overlay-person-drag');
    body.classList.remove('currently-dragged-can-not-level');
    body.classList.remove('currently-dragged-can-not-be-buffed');
    body.classList.remove('currently-dragged-can-not-adventure-alone');
    if (Persons[element.dataset.prefabId].Element.parentElement === document.documentElement)
        updatePersonAssignmentDisplay(element.dataset.prefabId, true);
}