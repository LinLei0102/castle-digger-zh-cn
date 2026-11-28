import {interact} from './thirdparty-interact.1f84182bae9b.js';


export class UIBehaviorResize {
    constructor(uiElement) {
        this.uiElement = uiElement;
        this.uiElement.isResizing = false;
    }

    initialize(interactInstance) {
        interactInstance.resizable({
            edges: { left: true, right: true, bottom: true, top: false },
            listeners: {
                start: () => {
                    this.uiElement.isResizing = true;
                    this.initialScrollX = window.scrollX;
                    this.initialScrollY = window.scrollY;

                    // Switch to explicit height when manual resizing starts
                    if (!this.uiElement.hasExplicitHeight) {
                        this.uiElement.element.style.height = this.uiElement.element.offsetHeight + 'px';
                        this.uiElement.element.style.minHeight = '';
                        this.uiElement.element.style.maxHeight = '';
                    }
                },
                move: (event) => {
                    // Resizing while scrolling is pretty wonky. Just disable it.
                    if (this.initialScrollX !== window.scrollX || this.initialScrollY !== window.scrollY)
                        return;

                    const target = event.target
                    let x = (parseFloat(target.getAttribute('data-temp-x')) || 0);
                    let y = (parseFloat(target.getAttribute('data-temp-y')) || 0);

                    // Update internal height tracking
                    this.uiElement.height = event.rect.height;

                    // update the element's style
                    target.style.width = event.rect.width + 'px';
                    target.style.height = event.rect.height + 'px';
                    this.uiElement.width = event.rect.width;
                    this.uiElement.height = event.rect.height;

                    // translate when resizing from top or right edges
                    x += event.deltaRect.right;
                    y += event.deltaRect.top;

                    target.style.transform = 'translate(' + x + 'px,' + y + 'px)';

                    target.setAttribute('data-temp-x', x);
                    target.setAttribute('data-temp-y', y);

                    this.uiElement.element.dispatchEvent(new CustomEvent('OnUIElementResized'));
                },
                end: (event) => {
                    const target = event.target;
                    const x = this.uiElement.x - (parseFloat(target.getAttribute('data-temp-x')) || 0);
                    const y = this.uiElement.y + (parseFloat(target.getAttribute('data-temp-y')) || 0);
                    window.UIPositionManager.setPosition(this.uiElement,x,y); // turn the transform translation into the actual right-aligned position
                    // Mark as having explicit height after manual resize
                    this.uiElement.hasExplicitHeight = true;
                    this.uiElement.explicitHeight = event.target.style.height;
                    this.uiElement.contentArea.style.setProperty('--content-height', '0');
                    this.uiElement.contentArea.style.setProperty('--content-height', this.uiElement.contentArea.scrollHeight + 'px');
                    this.uiElement.isResizing = false;
                    window.UIPositionManager.updateSnappedToEdgeState(this.uiElement);
                }
            },
            modifiers: [
                interact.modifiers.restrictEdges({
                    outer: 'parent'
                }),

                // minimum size
                interact.modifiers.restrictSize({
                    min: { width: this.uiElement.minWidth, height: this.uiElement.minHeight }
                })
            ],
            ignoreFrom: 'button, summary, input, .pinned, .person-assignment-token, .ignore-ui-element-drag, .minimized', /* keep in sync with ui-behavior-drag.js */
            inertia: false
        });
    }
}