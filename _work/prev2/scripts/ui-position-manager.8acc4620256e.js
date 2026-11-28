const EDGE_SNAPPING_MARGIN = 20;

export class UIPositionManager {
    constructor() {
        this.setupWindowResizeHandler();
    }

    setPosition(uiElement, x, y) {
        const el = uiElement.element;
        uiElement.x = x;
        uiElement.y = y;
        el.style.right = x + 'px';
        el.style.top = y + 'px';
        el.style.transform = 'translate(0)';
        el.setAttribute('data-temp-x', 0);
        el.setAttribute('data-temp-y', 0);
    }

    setupWindowResizeHandler() {
        this.windowResizeHandler = () => {
            this.constrainAllUIElements();
        };
        window.addEventListener('resize', this.windowResizeHandler);
    }

    constrainAllUIElements() {
        const allElements = window.UIElementRegistry.getAllElements();
        allElements.forEach(uiElement => {
            this.constrainUIelement(uiElement);
        });
    }

    constrainUIelement(uiElement) {
        const [newX, newY] = this.getSnappyXY(uiElement);
        this.setPosition(uiElement, newX, newY);
    }

    getSnappyXY(uiElement) {
        let newX = uiElement.x;
        let newY = uiElement.y;
        const snappedToEdge = uiElement.snappedToEdge;

        if (uiElement.isPinned) {
            newX = snappedToEdge.xPercentage * window.innerWidth;
            newY = snappedToEdge.yPercentage * window.innerHeight;
        }

        // Left
        if (uiElement.x + uiElement.width > window.innerWidth - EDGE_SNAPPING_MARGIN || snappedToEdge.left) {
            newX = window.innerWidth - uiElement.width;
            if (snappedToEdge.left && !snappedToEdge.top && !snappedToEdge.bottom) {
                newY = snappedToEdge.yPercentage * window.innerHeight;
                return [newX, newY];
            }
        }
        // Right
        if (uiElement.x < EDGE_SNAPPING_MARGIN || snappedToEdge.right) {
            newX = 0;
            if (snappedToEdge.right && !snappedToEdge.top && !snappedToEdge.bottom) {
                newY = snappedToEdge.yPercentage * window.innerHeight;
                return [newX, newY];
            }
        }
        // Top
        if (uiElement.y < EDGE_SNAPPING_MARGIN || snappedToEdge.top) {
            newY = 0;
            if (snappedToEdge.top && !snappedToEdge.right && !snappedToEdge.left) {
                newX = snappedToEdge.xPercentage * window.innerWidth;
                return [newX, newY];
            }
        }
        // Bottom
        if (uiElement.y + uiElement.height > window.innerHeight - EDGE_SNAPPING_MARGIN || snappedToEdge.bottom) {
            newY = window.innerHeight - uiElement.height;
            if (snappedToEdge.bottom && !snappedToEdge.right && !snappedToEdge.left) {
                newX = snappedToEdge.xPercentage * window.innerWidth;
                return [newX, newY];
            }
        }
        return [newX, newY];
    }

    getInitialPosition(uiElement, options) {
        const width = uiElement.width;
        const height = uiElement.height;

        // Use provided position or center on screen
        const x = options.x !== undefined ? options.x : (window.innerWidth - width) / 2;
        const y = options.y !== undefined ? options.y : (window.innerHeight - height) / 2;

        return [x, y];
    }

    updateSnappedToEdgeState(uiElement) {
        const { x, y, width, height } = uiElement;
        const snappedToEdge = uiElement.snappedToEdge;

        // Reset snapping state
        snappedToEdge.left = false;
        snappedToEdge.right = false;
        snappedToEdge.top = false;
        snappedToEdge.bottom = false;

        // Check for edge snapping
        if (x + width >= window.innerWidth - EDGE_SNAPPING_MARGIN) {
            snappedToEdge.left = true;
        }
        if (x <= EDGE_SNAPPING_MARGIN) {
            snappedToEdge.right = true;
        }
        if (y <= EDGE_SNAPPING_MARGIN) {
            snappedToEdge.top = true;
        }
        if (y + height >= window.innerHeight - EDGE_SNAPPING_MARGIN) {
            snappedToEdge.bottom = true;
        }

        snappedToEdge.xPercentage = x / window.innerWidth;
        snappedToEdge.yPercentage = y / window.innerHeight;
    }

    restorePosition(uiElement) {
        const [newX, newY] = this.getSnappyXY(uiElement);
        this.setPosition(uiElement, newX, newY);
    }

    destroy() {
        if (this.windowResizeHandler) {
            window.removeEventListener('resize', this.windowResizeHandler);
            this.windowResizeHandler = null;
        }
    }
}
