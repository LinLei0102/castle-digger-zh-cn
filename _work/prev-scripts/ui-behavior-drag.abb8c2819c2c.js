import {isTouchDevice} from './input-device.8992f38ec72a.js';
import {interact} from './thirdparty-interact.1f84182bae9b.js';


export class UIBehaviorDrag {
    constructor(uiElement) {
        this.uiElement = uiElement;
        this.uiElement.isDragging = false;
    }

    initialize(interactInstance) {
        let ignoreFromList = 'button, summary, input, select, .pinned, .person-assignment-token, .ignore-ui-element-drag, .minimized, .outcome-sidebar-label'; /* keep in sync with ui-behavior-resize.js */
        /*
        On touch devices dragging is only enabled from the title bar of UI elements, not the whole element.
        This solves the issue of accidental dragging when trying to scroll containers with the content.
        */
        if (isTouchDevice())
            ignoreFromList += ', .ui-element-content';

        interactInstance.draggable({
            max: 1,
            inertia: {
                resistance: 30,
                minSpeed: 200,
                endSpeed: 150
            },
            modifiers: [
                interact.modifiers.restrictRect({
                    restriction: () => {
                        return {
                            left: window.scrollX,
                            right: window.innerWidth + window.scrollX,
                            top:  window.scrollY,
                            bottom: (this.uiElement.isMinimized) ? window.innerHeight + window.scrollY : window.innerHeight + window.scrollY + this.uiElement.height - 100
                        };
                    },
                    endOnly: true
                })
            ],
            hold: 0,
            listeners: {
                start: () => {
                    this.uiElement.isDragging = true;
                    this.latestScrollX = window.scrollX || 0;
                    this.latestScrollY = window.scrollY || 0;
                },
                move: (event) => {
                    const target = event.target;
                    const currentScrollX = window.scrollX || 0;
                    const currentScrollY = window.scrollY || 0;
                    const scrollDeltaX = currentScrollX - this.latestScrollX;
                    const scrollDeltaY = currentScrollY - this.latestScrollY;
                    const x = (parseFloat(target.getAttribute('data-temp-x')) || 0) + (event.dx - scrollDeltaX);
                    const y = (parseFloat(target.getAttribute('data-temp-y')) || 0) + (event.dy - scrollDeltaY);
                    target.style.transform = `translate(${x}px, ${y}px)`;

                    target.setAttribute('data-temp-x', x);
                    target.setAttribute('data-temp-y', y);
                    this.latestScrollX = currentScrollX;
                    this.latestScrollY = currentScrollY;
                },
                end: (event) => {
                    this.uiElement.isDragging = false;
                    const target = event.target;
                    const x = this.uiElement.x - (parseFloat(target.getAttribute('data-temp-x')) || 0);
                    const y = this.uiElement.y + (parseFloat(target.getAttribute('data-temp-y')) || 0);
                    window.UIPositionManager.setPosition(this.uiElement,x,y); // turn the transform translation into the actual right-aligned position
                    window.UIPositionManager.updateSnappedToEdgeState(this.uiElement);
                }
            },
            ignoreFrom: ignoreFromList,
        });
    }

}