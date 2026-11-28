import {PinnedUIElements} from './state.db96310d5d48.js';


export class UIBehaviorPin {
    constructor(uiElement) {
        this.uiElement = uiElement;
        this.uiElement.isPinned = false;
    }

    initialize(interactInstance) {

    }

    togglePin(justRecreated = false) {
        this.uiElement.isPinned = !this.uiElement.isPinned;
        this.uiElement.element.classList.toggle('pinned');
        this.uiElement.onPinToggle(this.uiElement.isPinned);

        if (justRecreated)
            return;

        if (this.uiElement.isPinned) {
            // Push element info to PinnedUIElements
            PinnedUIElements.push({
                id: this.uiElement.id,
                className: this.uiElement.constructor.name,
                x: this.uiElement.x,
                y: this.uiElement.y,
                width: this.uiElement.width,
                height: (this.uiElement.hasExplicitHeight) ? this.uiElement.height : null,
                scrollTop: this.uiElement.contentArea.scrollTop,
                scrollLeft: this.uiElement.contentArea.scrollLeft,
                isMinimized: this.uiElement.isMinimized,
                draggable: this.uiElement.isDraggable,
                resizable: this.uiElement.isResizable,
                minimizable: this.uiElement.isMinimizable,
                pinnable: this.uiElement.isPinnable,
                closable: this.uiElement.isClosable,
                contentState: this.uiElement.contentState,
                snappedToEdge: this.uiElement.snappedToEdge,
            });
        } else {
            // Remove from PinnedUIElements
            const index = PinnedUIElements.findIndex(item => item.id === this.uiElement.id);
            if (index !== -1) {
                PinnedUIElements.splice(index, 1);
            }
        }

        document.dispatchEvent(new CustomEvent('OnUIElementPinned'));
    }
}