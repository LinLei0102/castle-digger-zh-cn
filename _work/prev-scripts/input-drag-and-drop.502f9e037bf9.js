import {interact} from './thirdparty-interact.1f84182bae9b.js';


/* interact.js caches every drop zone's viewport rect when a drag starts. The
 * camera is a transform, so panning the grid moves those zones without a
 * pointer event, which would leave the drop target - and the hover info built
 * from it - offset by the pan distance. Re-measure the zones while the camera
 * moves during a drag, and re-run the drop check at the unchanged pointer.
 *
 * A plain interaction.move() does not get there: the modifier layer treats an
 * unchanged coordinate as "not changed" and returns before the drop phase runs.
 * The coordinates are therefore nudged by a sub-pixel amount, alternating
 * direction so the drag element does not drift. */
let activeDragInteraction = null;
let dragPageX = 0;
let dragPageY = 0;
let dropRefreshNudge = 0.01;
let isRefreshingDropTarget = false;

document.addEventListener('OnCameraMove', () => {
    if (!activeDragInteraction?.interacting())
        return;
    dropRefreshNudge = -dropRefreshNudge;
    isRefreshingDropTarget = true;
    interact.dynamicDrop(true);
    try {
        activeDragInteraction.move({
            modifiedCoords: {x: dragPageX + dropRefreshNudge, y: dragPageY}
        });
    } finally {
        interact.dynamicDrop(false);
        isRefreshingDropTarget = false;
    }
});


export function createDraggable(cssSelector, callbackOnStart, callbackOnEnd, options = {}) {
    // A drag only counts as a drag once the pointer actually traveled.
    // Otherwise, a plain click on a draggable would swallow the click event.
    const dragThreshold = options.dragThreshold ?? 16; //pixel
    /* A drag preview can be drawn smaller than the element it comes from. The
     * scale goes into the same transform as the translation, after it: the
     * element is scaled first and then moved by the full pointer distance, so
     * its centre stays under the cursor. Setting the separate `scale` property
     * instead would scale the translation as well and pull it off the pointer. */
    const dragScale = Number(options.dragScale) > 0 ? Number(options.dragScale) : 1;
    const dragTransform = (x, y) => dragScale === 1
        ? `translate(${x}px, ${y}px)`
        : `translate(${x}px, ${y}px) scale(${dragScale})`;
    let wasDragged = false;
    let dragDistance = 0;
    document.addEventListener('click', function(e) {
        if (wasDragged) {
            wasDragged = false;
            e.stopPropagation();
        }
    }, true); // capture so it fires before anything else
    document.addEventListener('pointerdown', function() {
        // This is needed for chromium based browsers that do not emit a click when ending a drag and drop
        wasDragged = false;
    }, true);

    interact(cssSelector).styleCursor(false);
    interact(cssSelector).draggable({
        manualStart: !!options.cloneDraggable,
        startAxis: options.startAxis ? options.startAxis : 'xy',
        max: 1,
        inertia: {
            resistance: 30,
            minSpeed: 200,
            endSpeed: 150
        },
        modifiers: options.restrictToParent === false ? [] : [
            interact.modifiers.restrictRect({
                restriction: 'parent',
                endOnly: true
            })
        ],
        ignoreFrom: `.in-progress ${cssSelector}, .inventory-item:not(.affordable), .adventure-state-started ${cssSelector}, .adventure-state-completed ${cssSelector}`,
        hold: 0,
        autoScroll: options.autoScroll === false ? false : {
            speed: 600,
            margin: 10
        },
        listeners: {
            start: function (event) {
                wasDragged = false;
                dragDistance = 0;
                activeDragInteraction = event.interaction ?? null;
                dragPageX = event.page.x;
                dragPageY = event.page.y;
                dropRefreshNudge = 0.01;
                let target = event.target;
                if (callbackOnStart)
                    callbackOnStart(target);
                target.classList.add('is-being-dragged');
                document.dispatchEvent(new CustomEvent('OnCursorDragStart', {detail: {element: target, event: event}}));
                /* Attach first: moving the element out of its container can
                 * change its font-size (and with it its size), and the offset
                 * has to match the size it is actually drawn at. */
                document.documentElement.prepend(target);
                target.setAttribute('data-x', event.page.x - target.clientWidth / 2);
                target.setAttribute('data-y', event.page.y - target.clientHeight / 2);
            },
            move: function (event) {
                const target = event.target;
                /* The drop refresh below nudges the interaction by a sub-pixel
                 * amount to make interact run the drop phase; that synthetic
                 * move must not become the new reference position. */
                if (!isRefreshingDropTarget) {
                    dragPageX = event.page.x;
                    dragPageY = event.page.y;
                }
                const x = (parseFloat(target.getAttribute('data-x')) || 0) + event.dx;
                const y = (parseFloat(target.getAttribute('data-y')) || 0) + event.dy;
                // Accumulated pointer travel, so a click without movement can be told apart from a drag.
                dragDistance += Math.abs(event.dx) + Math.abs(event.dy);
                if (dragDistance > dragThreshold)
                    wasDragged = true;
                target.style.transform = dragTransform(x, y);
                target.setAttribute('data-x', x);
                target.setAttribute('data-y', y);
                document.dispatchEvent(new CustomEvent('OnCursorDragMove', {detail: {element: target, event: event}}));
            },
            end: function (event) {
                // wasDragged is decided while moving. A plain click never moves, so the click is left alone.
                dragDistance = 0;
                activeDragInteraction = null;
                let target = event.target;
                document.dispatchEvent(new CustomEvent('OnCursorDragEnd', {detail: {element: target, event: event}}));
                target.classList.remove('is-being-dragged');
                target.style.transform = '';
                if (callbackOnEnd)
                    callbackOnEnd(target);
                if (options.cloneDraggable)
                    target.remove();
            }
        }
    }).on('down', function (event) {
        // Create a clone draggable. This is used by tokens from generic UI elements that are not the actual person token.
        if (!options.cloneDraggable)
            return;
        if (options.canDrag && !options.canDrag(event.currentTarget))
            return;

        let interaction = event.interaction;
        let clone = event.currentTarget.cloneNode(true);

        // The clone must not swallow the mouseup.
        clone.style.pointerEvents = 'none';

        /* Attach first, then centre it: its rendered size depends on the
         * container it ends up in. */
        document.documentElement.prepend(clone);

        let x = event.clientX - clone.clientWidth / 2 + document.documentElement.scrollLeft;
        let y = event.clientY - clone.clientHeight / 2 + document.documentElement.scrollTop;

        clone.style.transform = dragTransform(x, y);
        clone.setAttribute('data-x', x);
        clone.setAttribute('data-y', y);

        interaction.start({name: 'drag'}, event.interactable, clone);
    });
}


export function createDropZone(cssSelector, accepts, callbackOnEnter, callbackOnLeave, callbackOnDrop) {
// enable draggables to be dropped into this
    interact(cssSelector).dropzone({
        accept: accepts,
        overlap: 'center',
        checker: (dragEvent, event, dropped, dropzone, dropElement, draggable, draggableElement) => {
            if (!dropped) return false;
            // Check if the event target is inside a UI element
            const t = event?.target;
            if (!(t instanceof Element)) return true;
            const uiElement = t.closest('.ui-element');
            if (uiElement) {
                // If it's inside a UI element, check if it's also inside a valid drop zone
                const validDropZone = event.target?.closest('[data-drop-zone-id]');
                if (!validDropZone) {
                    // Inside UI element but not in a valid drop zone - block the drop
                    return false;
                }
            }
            return true;
        },
        ondropactivate: function (event) {
            // add active dropzone feedback
            event.target.classList.add('drop-active');
        },
        ondragenter: function (event) {
            let draggableElement = event.relatedTarget;
            let dropzoneElement = event.target;

            // feedback the possibility of a drop
            dropzoneElement.classList.add('drop-target');
            draggableElement.classList.add('can-drop');
            document.dispatchEvent(new CustomEvent('OnCursorDropzoneEnter', {detail: {draggableElement: draggableElement, dropzoneElement: dropzoneElement}}));
            if (callbackOnEnter)
                callbackOnEnter(draggableElement, dropzoneElement);
        },
        ondragleave: function (event) {
            let draggableElement = event.relatedTarget;
            let dropzoneElement = event.target;

            // remove the drop feedback style
            dropzoneElement.classList.remove('drop-target');
            draggableElement.classList.remove('can-drop');
            document.dispatchEvent(new CustomEvent('OnCursorDropzoneLeave', {detail: {draggableElement: draggableElement, dropzoneElement: dropzoneElement}}));
            if (callbackOnLeave)
                callbackOnLeave(draggableElement, dropzoneElement);
        },
        ondrop: function (event) {
            event.stopPropagation();
            if (callbackOnDrop)
                callbackOnDrop(event.relatedTarget.dataset.prefabId, event.target.dataset.coords, event.target.dataset.dropZoneId, event.target, event);
        },
        ondropdeactivate: function (event) {
            // remove active dropzone feedback
            event.target.classList.remove('drop-active');
            event.target.classList.remove('drop-target');
        }
    });
}
