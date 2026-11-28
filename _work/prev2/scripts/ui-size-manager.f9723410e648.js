const AUTO_HEIGHT_PADDING = 50;
const FALLBACK_HEIGHT = 300;

export class UISizeManager {
    constructor() {

    }

    getInitialHeight(uiElement) {
        return uiElement.explicitHeight || FALLBACK_HEIGHT;
    }

    setHeightStrategy(uiElement) {
        const el = uiElement.element;
        if (uiElement.fullscreen) {
            el.style.height = '100vh';
        }
        else if (uiElement.hasExplicitHeight) {
            el.style.height = uiElement.height + 'px';
        } else {
            // Let content determine height initially
            el.style.height = 'auto';
            el.style.minHeight = uiElement.minHeight + 'px';
            el.style.maxHeight = (window.innerHeight - AUTO_HEIGHT_PADDING) + 'px';
        }
    }

    // Manually trigger height update (useful when content changes)
    updateHeight(uiElement) {
        if (!uiElement.hasExplicitHeight) {
            this.updateHeightFromContent(uiElement);
        }
    }

    updateHeightFromContent(uiElement) {
        // Get the natural height of the content
        const el = uiElement.element;
        const currentHeight = el.style.height;
        el.style.height = 'auto';
        const naturalHeight = el.offsetHeight;

        // Apply constraints
        const constrainedHeight = Math.max(
            uiElement.minHeight,
            Math.min(naturalHeight, window.innerHeight - AUTO_HEIGHT_PADDING)
        );

        // Only update if significantly different
        if (Math.abs(uiElement.height - constrainedHeight) > 1) {
            uiElement.height = constrainedHeight;
            el.style.height = uiElement.height + 'px';

            // Set position to center
            if (!uiElement.doNotCenter)
            {
                uiElement.y = (window.innerHeight - uiElement.height) / 2;
                el.style.top = uiElement.y + 'px';
            }

            // Trigger custom event for height change
            uiElement.onHeightChange(uiElement.height);
        } else {
            // Restore height if no significant change
            el.style.height = currentHeight;
        }
    }

    setSize(uiElement, width, height) {
        uiElement.width = width;
        uiElement.height = height;
        uiElement.element.style.width = width + 'px';
        uiElement.element.style.height = height + 'px';

        // Mark as having explicit height
        uiElement.hasExplicitHeight = true;
        uiElement.explicitHeight = height;
    }

    // Reset to auto-height mode (useful for dynamic content)
    resetToAutoHeight(uiElement) {
        if (uiElement.hasExplicitHeight) {
            uiElement.hasExplicitHeight = false;
            uiElement.explicitHeight = null;

            // Re-enable auto-sizing
            uiElement.element.style.height = 'auto';
            uiElement.element.style.minHeight = uiElement.minHeight + 'px';
            uiElement.element.style.maxHeight = (window.innerHeight - AUTO_HEIGHT_PADDING) + 'px';

            // Restart height tracking
            this.updateHeight(uiElement);
        }
    }

    destroy() {

    }
}
