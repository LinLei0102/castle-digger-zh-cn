import {Persons, UnlockedFeatures, UnlockedVisitors, VisitorMemory} from './state.db96310d5d48.js';
import {PrefabOverworldStructures, Visitors} from './_game-data.edf2159c5424.js';
import {createImage} from './ui-html.deb034b8b25e.js';
import {UIElement, createUIElement, getUIElementsOfType, restorePinnedUIElements, setSingletonUIElement} from './ui-element.f1830a9ffb6a.js';
import {UIElementPersonRoster} from './ui-element-person-roster.a3636dabee28.js';
import {mountOverworldStructureUpgrade, unmountOverworldStructureUpgrade} from './overworld-structures-upgrade-control.1a824f80dbbf.js';
import {getStage, getStageName} from './overworld-structures-system.9917b8ca5b05.js';
import {acceptPendingPerson, refusePendingPerson} from './person-system.f4ea6dae0347.js';
import {setVisitorAppearanceAllowed} from './visitor-system.1b6ae8484b79.js';
import {t} from './i18n.a04ffa4ca42e.js';


class UIElementPendingPersons extends UIElement {
    constructor(options = {}) {
        super({
            width: 720,
            minWidth: 420,
            minHeight: 260,
            draggable: true,
            resizable: true,
            minimizable: true,
            pinnable: true,
            closable: true,
            locatable: false,
            contentClass: 'pending-persons',
            ...options
        });

        setSingletonUIElement('UIElementPendingPersons');

        this._onPendingChanged = () => this.render();
        this._onStateChanged = (event) => {
            if (event.detail.structureId === 'overworld-structure-gate')
                this.render();
        };
        this._onVisitorAppearanceChanged = (event) => this.updateVisitorToggle(event.detail.visitorId, event.detail.allowed);
        this._onClick = (event) => this.handleClick(event);

        document.addEventListener('OnPersonPendingChanged', this._onPendingChanged);
        document.addEventListener('OnOverworldStructureStateChanged', this._onStateChanged);
        document.addEventListener('OnVisitorAppearanceChanged', this._onVisitorAppearanceChanged);
        this.contentArea.addEventListener('click', this._onClick);

        this.setupContent();
    }

    setupContent() {
        this.render();
    }

    render() {
        const structure = PrefabOverworldStructures['overworld-structure-gate'];
        if (!structure) {
            this.replaceContent(`<p>${t('ui.general.structureGone')}</p>`);
            return;
        }

        const pending = Object.values(Persons).filter(person => person.assignment === 'pending');
        const rosterUnlocked = UnlockedFeatures.includes('roster-of-the-realm');
        const visitorControl = UnlockedFeatures.includes('visitor-entrance-control');

        this.replaceContent(`
            <div id="pending-persons-upgrade"></div>
            <section class="pending-persons-section">
                <div class="pending-persons-header">
                    <div class="pending-persons-header-title">
                        <h2 class="pending-persons-section-title">${t('ui.pending.waitingHeading')}</h2>
                        <span class="pending-persons-count">${pending.length}</span>
                    </div>
                    ${rosterUnlocked ? `<button class="pending-persons-button" data-open-roster><span>${t('ui.roster.title')}</span></button>` : ''}
                </div>
                <div class="pending-persons-list">
                    ${pending.length > 0 ? pending.map(pendingPersonMarkup).join('') : `<p class="pending-persons-empty">${t('ui.pending.empty')}</p>`}
                </div>
            </section>
            ${visitorControl ? visitorSectionMarkup() : ''}
        `);

        this.setTitle(getStageName(structure, getStage('overworld-structure-gate')));

        mountOverworldStructureUpgrade(
            this.contentArea.querySelector('#pending-persons-upgrade'),
            'overworld-structure-gate'
        );
    }

    updateVisitorToggle(visitorId, allowed) {
        const button = this.contentArea.querySelector(`[data-visitor-toggle="${CSS.escape(visitorId)}"]`);
        if (!button)
            return;

        button.classList.toggle('allowed', allowed);
        button.classList.toggle('blocked', !allowed);

        const label = button.querySelector('span');
        if (label)
            label.textContent = allowed ? t('ui.pending.allowed') : t('ui.pending.blocked');
    }

    handleClick(event) {
        const rosterButton = event.target.closest('[data-open-roster]');
        if (rosterButton) {
            createUIElement(UIElementPersonRoster, {});
            return;
        }

        const personButton = event.target.closest('[data-pending-action]');
        if (personButton) {
            const prefabId = personButton.dataset.prefabId;
            if (personButton.dataset.pendingAction === 'accept')
                acceptPendingPerson(prefabId);
            else
                refusePendingPerson(prefabId);
            return;
        }

        const visitorButton = event.target.closest('[data-visitor-toggle]');
        if (visitorButton) {
            const visitorId = visitorButton.dataset.visitorToggle;
            setVisitorAppearanceAllowed(visitorId, VisitorMemory[visitorId]?.blocked === true);
        }
    }

    onDestroy() {
        document.removeEventListener('OnPersonPendingChanged', this._onPendingChanged);
        document.removeEventListener('OnOverworldStructureStateChanged', this._onStateChanged);
        document.removeEventListener('OnVisitorAppearanceChanged', this._onVisitorAppearanceChanged);
        this.contentArea.removeEventListener('click', this._onClick);
        unmountOverworldStructureUpgrade(this.contentArea.querySelector('#pending-persons-upgrade'));
    }
}

function pendingPersonMarkup(person) {
    const portrait = createImage(person.imageName, 'pending-person-portrait', `alt="" draggable="false" data-tooltip-keys="@person" data-prefab-id="${person.prefabId}"`, {bgColor: person.bgColor});
    return `
        <div class="pending-person" data-prefab-id="${person.prefabId}">
            ${portrait}
            <div class="pending-person-info">
                <span class="pending-person-name">${person.name}</span>
                <span class="pending-person-profession">${person.profession}</span>
            </div>
            <div class="pending-person-actions">
                <button class="pending-persons-button pending-person-accept" data-pending-action="accept" data-prefab-id="${person.prefabId}"><span>${t('ui.pending.accept')}</span></button>
                <button class="pending-persons-button pending-person-refuse" data-pending-action="refuse" data-prefab-id="${person.prefabId}"><span>${t('ui.pending.refuse')}</span></button>
            </div>
        </div>
    `;
}

function visitorSectionMarkup() {
    const knownVisitors = UnlockedVisitors.filter(visitorId => {
        const memory = VisitorMemory[visitorId];
        return memory?.visitCount > 0 && memory.removed !== true;
    });

    return `
        <section class="pending-persons-section">
            <h2 class="pending-persons-section-title">${t('ui.pending.knownVisitors')}</h2>
            <p class="pending-persons-section-hint">${t('ui.pending.knownVisitorsHint')}</p>
            <div class="visitor-list">
                ${knownVisitors.length > 0 ? knownVisitors.map(visitorMarkup).join('') : `<p class="pending-persons-empty">${t('ui.pending.noVisitors')}</p>`}
            </div>
        </section>
    `;
}

function visitorMarkup(visitorId) {
    const visitor = Visitors[visitorId];
    if (!visitor)
        return '';

    const allowed = VisitorMemory[visitorId]?.blocked !== true;
    const portrait = createImage(visitor.imageName?.[0] ?? '', 'visitor-portrait', 'alt="" draggable="false"');

    return `
        <div class="visitor" data-visitor-id="${visitorId}">
            ${portrait}
            <div class="visitor-info">
                <span class="visitor-name">${visitor.name}</span>
                <span class="visitor-profession">${visitor.profession}</span>
            </div>
            <button class="pending-persons-button visitor-toggle ${allowed ? 'allowed' : 'blocked'}" data-visitor-toggle="${visitorId}"><span>${allowed ? t('ui.pending.allowed') : t('ui.pending.blocked')}</span></button>
        </div>
    `;
}


document.addEventListener('OnOverworldStructureUiRequested', (event) => {
    if (event.detail.ui !== 'pending-persons')
        return;

    const existing = Array.from(getUIElementsOfType('UIElementPendingPersons'));
    if (existing.length) {
        if (existing[0].isMinimized)
            existing[0].behaviors.get('minimize').toggleMinimize();
        existing[0].focus();
        return;
    }

    createUIElement(UIElementPendingPersons, {
        id: 'ui-element-pending-persons',
        contentState: {}
    });
});

document.addEventListener('OnGameStartLate', function() {
    restorePinnedUIElements(UIElementPendingPersons);
}, { once: true });
