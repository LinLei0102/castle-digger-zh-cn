// UiElement Registry for managing instances
export class UIElementRegistry {
    constructor() {
        this.elements = new Map(); // type -> Set of instances
        this.singletonTypes = new Set(); // types that allow only one instance
    }

    register(element) {
        const type = element.constructor.name;

        // Check singleton constraint
        if (this.singletonTypes.has(type) && this.elements.has(type) && this.elements.get(type).size > 0) {
            throw new Error(`Only one instance of ${type} is allowed`);
        }

        if (!this.elements.has(type)) {
            this.elements.set(type, new Set());
        }
        this.elements.get(type).add(element);
    }

    unregister(element) {
        const type = element.constructor.name;
        if (this.elements.has(type)) {
            this.elements.get(type).delete(element);
            if (this.elements.get(type).size === 0) {
                this.elements.delete(type);
            }
        }
    }

    setSingletonType(typeName) {
        this.singletonTypes.add(typeName);
    }

    getElementsOfType(typeName) {
        return this.elements.get(typeName) || new Set();
    }

    getAllElements() {
        const all = new Set();
        for (const elementSet of this.elements.values()) {
            for (const element of elementSet) {
                all.add(element);
            }
        }
        return all;
    }

    getUIElementById(id) {
        const all = new Set();
        for (const elementSet of this.elements.values()) {
            for (const element of elementSet) {
                all.add(element);
            }
        }
        return Array.from(all).find(el => el.id === id);
    }
}
