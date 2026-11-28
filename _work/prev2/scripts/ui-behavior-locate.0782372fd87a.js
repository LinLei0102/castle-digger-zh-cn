import {addOverlayEffectForTime} from "./dom-visual-effects.0f4e05c91437.js";
import {centerCameraOn, screenToWorldLayout} from "./camera.cb3151c166c3.js";

export class UIBehaviorLocate {
    constructor(uiElement) {
        this.uiElement = uiElement;
        this.gameContainerRef = document.getElementById('game-container');
    }

    initialize(interactInstance) {

    }

    locateElement(element) {
        if (!element || !this.gameContainerRef) {
            return;
        }

        /* Only world elements move with the camera; a token in a fixed UI layer
         * has no world position to centre on. */
        if (!element.closest('#game-container')) {
            return;
        }

        const elementRect = element.getBoundingClientRect();
        const center = screenToWorldLayout(
            elementRect.left + elementRect.width / 2,
            elementRect.top + elementRect.height / 2
        );
        centerCameraOn(center.x, center.y);
    }

    highlightElement(element, useEffectLayer = false) {
        if (!element)
            return;
        if (useEffectLayer) {
            addOverlayEffectForTime(element, 'locate-highlight', 3, element.positionX, element.positionY);
        }
        else {
            element.classList.add('locate-highlight');
            setTimeout(() => element.classList.remove('locate-highlight'), 3000);
        }
    }
}
