import {UIElement, createUIElement, setSingletonUIElement, restorePinnedUIElements, getUIElementsOfType} from './ui-element.a3f954a294d3.js';
import {PrefabOverworldStructures} from './_game-data.edf2159c5424.js';
import {mountOverworldStructureUpgrade, unmountOverworldStructureUpgrade} from './overworld-structures-upgrade-control.0cea10137e2d.js';
import {getStage, getStageName} from './overworld-structures-system.e3cb8dbafd8f.js';
import {t} from './i18n.8124385e0815.js';

class UIElementOverworldStructure extends UIElement {
    constructor(options = {}) {
        super({
            width: 520,
            minWidth: 320,
            minHeight: 220,
            draggable: true,
            resizable: true,
            minimizable: true,
            pinnable: true,
            closable: true,
            locatable: false,
            ...options
        });

        setSingletonUIElement('UIElementOverworldStructure');
        this.setupContent();

        this._onUiRequested = this._onUiRequested.bind(this);
        this._onStateChanged = this._onStateChanged.bind(this);
        document.addEventListener('OnOverworldStructureUiRequested', this._onUiRequested);
        document.addEventListener('OnOverworldStructureStateChanged', this._onStateChanged);
    }

    setupContent() {
        const structure = PrefabOverworldStructures[this.contentState.structureId];
        if (!structure) {
            this.replaceContent('<p>' + t('ui.general.structureGone') + '</p>');
            return;
        }

        // Track the stage this render was built for, so the first upgrade after
        // opening also closes the panel instead of re-rendering it.
        this._lastStage = getStage(structure.id);

        this.replaceContent(`
            <div id="overworld-structure-upgrade"></div>
        `);

        mountOverworldStructureUpgrade(
            this.contentArea.querySelector('#overworld-structure-upgrade'),
            structure.id
        );
    }

    getTitle() {
        const structure = PrefabOverworldStructures[this.contentState.structureId];
        if (!structure)
            return t('ui.overworld.structure.title');
        return getStageName(structure, getStage(structure.id));
    }

    _onUiRequested(event) {
        if (event.detail.ui !== 'structure')
            return;

        // createUIElement returns an existing singleton without re-applying
        // options, so re-targeting has to assign contentState here.
        this.contentState = {structureId: event.detail.structureId};
        this.setupContent();
        this.focus();
    }

    _onStateChanged(event) {
        if (event.detail.structureId !== this.contentState.structureId)
            return;
        if (event.detail.upgradeStarted) {
            this._lastStage = event.detail.stageCurrent;
            this.close();
            return;
        }
        const previousStage = this._lastStage ?? -1;
        this._lastStage = event.detail.stageCurrent;
        if (event.detail.stageCurrent > previousStage && previousStage >= 0)
            this.close();
        else
            this.setupContent();
    }

    onDestroy() {
        document.removeEventListener('OnOverworldStructureUiRequested', this._onUiRequested);
        document.removeEventListener('OnOverworldStructureStateChanged', this._onStateChanged);
        unmountOverworldStructureUpgrade(this.contentArea.querySelector('#overworld-structure-upgrade'));
    }
}

document.addEventListener('OnOverworldStructureUiRequested', (event) => {
    if (event.detail.ui !== 'structure')
        return;

    const existing = Array.from(getUIElementsOfType('UIElementOverworldStructure'));
    if (existing.length) {
        if (existing[0].isMinimized)
            existing[0].behaviors.get('minimize').toggleMinimize();
        existing[0].focus();
        return;
    }

    createUIElement(UIElementOverworldStructure, {
        id: 'ui-element-overworld-structure',
        contentState: {structureId: event.detail.structureId}
    });
});

document.addEventListener('OnGameStartLate', function() {
    restorePinnedUIElements(UIElementOverworldStructure, (element) => {
        element.setupContent();
    });
}, { once: true });
