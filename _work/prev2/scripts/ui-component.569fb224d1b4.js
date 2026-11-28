export class UIComponent {
    constructor(options = {}) {
        this.options = options;
        this.element = null;
        this.listeners = [];
    }

    createDOM() {
        return document.createElement('div');
    }

    mount(container) {
        this.element = this.createDOM();
        container.appendChild(this.element);
        return this.element;
    }

    mountOver(element) {
        this.element = this.createDOM();
        element.replaceWith(this.element);
        return this.element;
    }

    destroy() {
        this.listeners.forEach(({element, event, handler}) => {
            element.removeEventListener(event, handler);
        });
        this.listeners = [];

        if (this.element && this.element.parentNode) {
            this.element.parentNode.removeChild(this.element);
        }
    }

    // Helper to track listeners for cleanup
    addEventListener(element, event, handler, options) {
        element.addEventListener(event, handler, options);
        this.listeners.push({element, event, handler});
    }
}