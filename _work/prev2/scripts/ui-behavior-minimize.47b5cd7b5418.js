export class UIBehaviorMinimize {
    constructor(uiElement) {
        this.uiElement = uiElement;
        this.uiElement.isMinimized = false;
    }

    initialize(interactInstance) {

    }

    toggleMinimize() {
        this.uiElement.isMinimized = !this.uiElement.isMinimized;
        this.uiElement.element.classList.toggle('minimized');
        this.uiElement.onMinimizeToggle(this.uiElement.isMinimized);
        // Re-Pin so the new minimized state is saved
        if (this.uiElement.isPinnable && this.uiElement.isPinned) {
            this.uiElement.behaviors.get('pin').togglePin();
            this.uiElement.behaviors.get('pin').togglePin();
        }
    }
}