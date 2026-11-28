import {UIElement, createUIElement, restorePinnedUIElements, enrichContentWithTooltips} from './ui-element.f1830a9ffb6a.js';
import {Buildings, Persons} from './state.db96310d5d48.js';
import {generateTooltipContent} from './tooltips.771ff62b9453.js';
import {t} from './i18n.a04ffa4ca42e.js';


const UNDOCKED_TOOLTIP_WIDTH = 420;

class UIElementUndockedTooltip extends UIElement {
    constructor(options = {}) {
        super({
            width: UNDOCKED_TOOLTIP_WIDTH,
            minWidth: 150,
            minHeight: 32,
            draggable: true,
            resizable: true,
            minimizable: true,
            pinnable: true,
            closable: true,
            contentClass: 'undocked-tooltip',
            doNotCenter: true,
            locatable: !!Persons[options.contentState.prefabId] || !!options.contentState.buildingCoords,
            ...options
        });

        this.isPerson = !!Persons[options.contentState.prefabId];
        this.ticker = null;
        this.contentState = options.contentState;
        this.setupContent();
    }

    setupContent() {
        if (!this.contentState)
            return;

        let [heading, content] = generateTooltipContent(
            this.contentState.tooltip,
            this.contentState.tooltipKeys,
            this.contentState.prefabId,
            this.contentState.closestPrefabId,
            this.contentState.buildingCoords
        );

        content = enrichContentWithTooltips(content, this.contentState.tooltipTitle || heading);

        if (this.contentState.buildingCoords) {
            if (Buildings[this.contentState.buildingCoords].prefabId !== this.contentState.prefabId)
                this.contentState.prefabId = Buildings[this.contentState.buildingCoords].prefabId;
        }

        if (this.contentState.tooltipTitle) {
            this.setTitle(this.contentState.tooltipTitle);
        }
        else if (heading !== '' && this.contentState.buildingCoords) {
            this.setTitle(t('ui.element.titleWithCoords', {heading, coords: this.contentState.buildingCoords}));
            this.locatable = true;
        }
        else if (heading !== '' && this.isPerson) {
            this.setTitle(t('ui.element.titleWithSkills', {heading}));
            this.locatable = true;
        }
        else if (heading !== '') {
            this.setTitle(heading);
        }

        /* The title is chosen above, with the coordinates or skills it needs.
         * Passing the bare heading here would overwrite it whenever the
         * content changes, making the coordinates flicker. */
        this.replaceContent(content);

        // Keep the tooltip updated if it references a distinct entity.
        // Simplification: Instead of listening to all the relevant events, just check every other second.
        // The actual innerHTML is only replaced by replaceContent, if the new content is different.
        if (this.contentState.prefabId
            || this.contentState.closestPrefabId
            || this.contentState.tooltipTitle === 'Current Time'
        ) {
            this.ticker = setTimeout(() => {
                this.setupContent();
            }, 1000);
        }
    }

    onDestroy() {
        clearTimeout(this.ticker);
    }

    onLocate() {
        if (!this.contentState.buildingCoords)
            return;

        const buildingElement = Buildings[this.contentState.buildingCoords].Element;
        this.behaviors.get('locate').highlightElement(buildingElement, true);
        this.behaviors.get('locate').locateElement(buildingElement);
    }

    getTitle() {
        return t('ui.element.undockedTooltip');
    }
}


document.addEventListener('OnTooltipUndockingRequest', (event) => {
    // Persons are handled by UIElementPersonProfile
    if (Persons[event.detail.prefabId])
        return;
    const x = event.detail.x || 0;
    const y = event.detail.y || 0;
    const undockedTooltip = createUIElement(UIElementUndockedTooltip, {
        x: window.innerWidth - x - UNDOCKED_TOOLTIP_WIDTH - 15,
        y: y + 15,
        contentState: {
            tooltip: event.detail.tooltip,
            tooltipKeys: event.detail.tooltipKeys,
            tooltipTitle: event.detail.tooltipTitle,
            prefabId: event.detail.prefabId,
            closestPrefabId: event.detail.closestPrefabId,
            buildingCoords: event.detail.buildingCoords
        },
    });
    window.UISizeManager.updateHeight(undockedTooltip);
});

// Restore pinned UI elements of this class on initialization
document.addEventListener('OnGameStartLate', function() {
    restorePinnedUIElements(UIElementUndockedTooltip);
}, { once: true });

