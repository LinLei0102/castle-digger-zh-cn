import {Adventures, Persons} from './state.db96310d5d48.js';
import {createImage, resourceIcon} from './ui-html.deb034b8b25e.js';
import {UIElement, createUIElement, restorePinnedUIElements, enrichContentWithTooltips} from './ui-element.f1830a9ffb6a.js';
import {getOutcome, isOutcomePending, requestAdventureOutcome, commitOutcomeClaim, discardBrokenAdventure} from './adventure-outcome-state.bb84c31c1cb2.js';
import {createRewardDisplay} from './reward-system.b4a7ee1c5f72.js';
import {createOutcomeDiceRoll} from './ui-element-adventure-outcome-dice-roll.dd626d5a603b.js';
import {requestTooltipUndocking} from './tooltips.771ff62b9453.js';
import {Resources} from './_game-data.edf2159c5424.js';
import {t} from './i18n.a04ffa4ca42e.js';

function getDifficultyLabel(difficulty) {
    return t(`ui.difficulty.${difficulty}`, null, difficulty.charAt(0).toUpperCase() + difficulty.slice(1));
}


/*
 * The dedicated window that presents a mission report.
 *
 * It owns all of the markup and mutates no adventure state directly.
 * adventure-outcome-state.js does the deciding and claiming.
 *
 * Not a singleton, but openAdventureOutcomeUi deduplicates per adventure instead.
 */
class UiElementAdventuresOutcome extends UIElement {
    constructor (options = {}) {
        super({
            width: options.isMinorAdventure ? 600 : 1200,
            minWidth: 320,
            minHeight: 280,
            height: options.isMinorAdventure ? undefined : Math.min(window.innerHeight * 0.92, 940),
            draggable: true,
            resizable: true,
            minimizable: true,
            pinnable: true,
            closable: true,
            locatable: false,
            rootClass: 'adventure-outcome',
            ...options
        });

        this.adventureId = options.contentState?.adventureId ?? null;
        this.contentState = {adventureId: this.adventureId};
        this.element.dataset.outcomeAdventureId = this.adventureId ?? '';

        const adventure = Adventures[this.adventureId];
        this.contentArea.classList.add(adventure?.reportDesign || 'report-design-default');
        if (adventure) {
            this.contentArea.classList.add('difficulty-' + adventure.difficulty);
            this.contentArea.classList.add('expected-loot-' + adventure.expectedLootAmount);
            this.contentArea.classList.add('type-' + adventure.type);
        }

        this._renderedOutcome = null;
        this._diceRoll = null;
        this._claiming = false;
        this._closed = false;

        this._checkForClicks = this._checkForClicks.bind(this);
        this.contentArea.addEventListener('click', this._checkForClicks);
        this._checkForUndock = this._checkForUndock.bind(this);
        this.contentArea.addEventListener('click', this._checkForUndock);
        this._onKeyDown = this._onKeyDown.bind(this);
        document.addEventListener('keydown', this._onKeyDown);

        this._onInitLatest = this.refresh.bind(this);
        document.addEventListener('OnGameStartLatest', this._onInitLatest);
        this._onClaimed = this._onClaimed.bind(this);
        document.addEventListener('OnAdventureClaimed', this._onClaimed);

        // A pinned window restored on a save whose report was interrupted before it could be shown meets an outcome whose prose was never written.
        // requestAdventureOutcome is a resume, so calling it here fills that in before anything is rendered.
        try {
            this._outcome = requestAdventureOutcome(this.adventureId);
        } catch (error) {
            console.error('Preparing the adventure report failed.', error);
            this._outcome = null;
        }

        this.setupContent();
    }

    getTitle () {
        return t('ui.adventure.report'); // actual name is set in setupContent()
    }

    setupContent () {
        if (!this._outcome || !this._outcome.report) {
            this._renderErrorState();
            this.setTitle(t('ui.adventure.report'));
            return;
        }

        this._renderReport(this._outcome);
        this.setTitle(this._outcome.report.heading);
    }

    _renderReport (outcome) {
        this._diceRoll?.destroy();
        this._diceRoll = null;

        const adventure = Adventures[this.adventureId];
        if (!adventure) {
            this._renderErrorState();
            return;
        }
        const report = outcome.report;
        // The reporter signs the parchment; the party row shows everyone else, so nobody appears twice.
        // A stored reporterId whose person has since vanished falls back to the unsigned layout.
        const reporter = (report.reporterId && Persons[report.reporterId]
            && Persons[report.reporterId].assignment !== 'removed') ? Persons[report.reporterId] : null;
        const party = (adventure.assignedPersonIds ?? []).filter(personId => personId !== report.reporterId);
        const otherParty = party.filter(personId => Persons[personId]);
        const isMinor = adventure.type === 'minor';

        const durationString = Math.round(adventure.duration / 60);

        const fragment = document.createElement('div');
        fragment.innerHTML = `
            <div class="adventure-outcome-backdrop">${(report.imageName) ? createImage(report.imageName, "adventure-outcome-backdrop-image", "") : ''}</div>

            <div class="adventure-outcome-top-wrap">
                <div class="adventure-modal-banner" data-tooltip="${t('ui.general.difficulty', {difficulty: getDifficultyLabel(adventure.difficulty)})}"></div>

                <div class="adventure-modal-headline">
                    <div class="adventure-modal-skills">
                        <p class="icon-prefix-hourglass">${durationString}<p>
                        <div class="required-persons-display">
                            ${Array(adventure.requiredPersons).fill(resourceIcon(Resources.bedsUsage, '', false)).join('')}
                        </div>
                        <div class="loot-scale"></div>
                    </div>
                </div>

                ${isMinor ? '' : renderOutcomeSidebar(outcome.outcomeObj)}
            </div>

            ${isMinor ? '' : '<div class="outcome-dice-stage"></div>'}

            <div class="outcome-report-reveal${isMinor ? ' is-open' : ''}"${isMinor ? '' : ' inert'}>
                <div class="outcome-report-reveal-inner">
                    <div class="report parchment">
                        <div class="background"></div>
                        <h3 class="outcome-result-headline">${report.resultHeadline}</h3>
                        <div class="outcome-rewards">${createRewardDisplay(outcome.rewards ?? [])}</div>
                        <div class="parchment-text">
                            ${report.text}
                            ${(reporter) ? `<span class="signature">${report.closing}${reporter.name}</span>` : ''}
                            ${(reporter) ? '' : '<p class="outcome-unsigned">' + t('ui.adventure.unsigned') + '</p>'}
                        </div>
                        <button class="stamp-button outcome-claim-btn" data-tooltip="${t('ui.adventure.claimTooltip')}" data-tooltip-is-trivial="true">
                            <span>${t('ui.general.claim')}</span>
                            <div class="wax"></div>
                        </button>
                        <div class="folds"></div>
                        ${(reporter) ? renderPersonFigure(reporter.prefabId, 'outcome-reporter') : ''}
                    </div>

                    ${(otherParty.length > 0) ? `
                        <div class="outcome-returning-adventurers rewards-adventurers">
                            ${otherParty.map(personId => renderPersonFigure(personId)).join('')}
                        </div>
                    ` : ''}
                </div>
            </div>
        `;

        // enrichContentWithTooltips deliberately skips .parchment and its children, so the
        // prose keeps its prefab markup and the sidebar keeps its own data-tooltip attributes.
        this.replaceContent(enrichContentWithTooltips(fragment.innerHTML));
        this._renderedOutcome = outcome;

        if (!isMinor) {
            this._diceRoll = createOutcomeDiceRoll({
                stage: this.contentArea.querySelector('.outcome-dice-stage'),
                sidebar: this.contentArea.querySelector('.outcome-topbar'),
                reportReveal: this.contentArea.querySelector('.outcome-report-reveal'),
                contentArea: this.contentArea,
                rolls: outcome.outcomeObj.rolls,
                results: outcome.outcomeObj.results,
                onComplete: () => this.updateContentHeight()
            });
        }
    }

    _renderErrorState () {
        this.replaceContent(`
            <div class="outcome-error">${t('ui.adventure.couldNotPrepare')}</div>
            <button class="push-button outcome-abandon-btn"><span>${t('ui.adventure.abandon')}</span></button>
        `);
        this._renderedOutcome = null;
    }

    _showError (message) {
        const error = this.contentArea.querySelector('.outcome-error');
        if (error) {
            error.textContent = message;
            return;
        }
        const node = document.createElement('div');
        node.className = 'outcome-error';
        node.textContent = message;
        this.contentArea.prepend(node);
    }

    // event.target in a DOM click handler is always an Element, so closest() is both shorter and
    // correct here. The tagName === 'button' prefix that other UI files use is always false.
    _checkForClicks (event) {
        const btn = event.target.closest('button');
        if (!btn || btn.disabled) {
            return;
        }

        document.dispatchEvent(new CustomEvent('OnUIElementBtn', {detail: {target: btn}}));

        if (btn.classList.contains('outcome-abandon-btn')) {
            if (discardBrokenAdventure(this.adventureId)) {
                this._showError(t('ui.adventure.abandoned'));
                this.forceClose();
            }
            return;
        }

        if (!btn.classList.contains('outcome-claim-btn')) {
            return;
        }

        this._claim(btn);
    }

    _checkForUndock (event) {
        if (event.target.closest('button, a, summary, input, select, textarea')) {
            return;
        }

        // A person always opens their profile, even if their name happens to be an enriched word.
        const person = event.target.closest('.person-ui-token');
        if (person && this.contentArea.contains(person)) {
            requestTooltipUndocking(person, event.clientX, event.clientY);
            return;
        }

        const reward = event.target.closest('.reward-item');
        if (!reward || !this.contentArea.contains(reward)) {
            return;
        }
        // Enriched words already have their own global click handler.
        if (event.target.closest('[data-tooltip-title]')) {
            return;
        }
        const ownTooltip = reward.matches('[data-tooltip-title], [data-tooltip], [data-tooltip-keys]')
            ? reward
            : null;
        const tooltipTarget = ownTooltip
            ?? reward.querySelector('[data-tooltip-title], [data-tooltip], [data-tooltip-keys]');
        if (!tooltipTarget) {
            return;
        }
        requestTooltipUndocking(tooltipTarget, event.clientX, event.clientY);
    }

    _onKeyDown (event) {
        if (event.key !== 'Enter' || event.repeat) {
            return;
        }
        if (this.isMinimized) {
            return;
        }
        const isFocused = document.activeElement === this.element || this.element.contains(document.activeElement);
        if (!isFocused) {
            return;
        }
        const btn = this.contentArea.querySelector('.outcome-claim-btn');
        if (!btn || btn.disabled || btn.closest('[inert]')) {
            return;
        }
        event.preventDefault();
        this._claim(btn);
    }

    _claim (btn) {
        if (btn.disabled) {
            return;
        }
        btn.disabled = true;
        // This flag is what makes a failed claim visible: commitOutcomeClaim dispatches OnAdventureClaimed synchronously from its cleanup.
        // This window has to survive its own event to be able to report the failure.
        this._claiming = true;
        const result = commitOutcomeClaim(this.adventureId);
        this._claiming = false;

        if (result.ok) {
            this.forceClose();
            return;
        }

        if (result.reason === 'claim-failed') {
            this._showError(t('ui.adventure.claimFailed'));
            btn.disabled = false;
            return;
        }

        if (result.reason === 'no-outcome') {
            console.error('The adventure report window tried to claim an adventure that has no outcome.', this.adventureId);
            this._showError(t('ui.adventure.reportUnreadable'));
        } else {
            this._showError(t('ui.adventure.alreadyClaimed'));
        }
        this.forceClose();
    }

    refresh () {
        const outcome = getOutcome(this.adventureId);
        if (outcome === this._renderedOutcome) {
            return;
        }
        // Object identity is reused when the same prefab is instantiated again.
        // A stale window must not bind to it.
        if (!outcome || !outcome.report || outcome.claimed) {
            this.forceClose();
            return;
        }
        this._outcome = outcome;
        this._renderReport(outcome);
        this.setTitle(outcome.report.heading);
    }

    // Regular UIElement.close() has early-returns for a pinned element. This really closes the UI, no questions asked.
    forceClose () {
        if (this._closed) {
            return;
        }
        this._closed = true;
        if (this.isPinned) {
            this.behaviors.get('pin').togglePin(false);
        }
        this.close();
    }

    _onClaimed (event) {
        if (this._claiming) {
            return;
        }
        if (event.detail?.adventureId === this.adventureId && this._renderedOutcome) {
            this.forceClose();
        }
    }

    onDestroy () {
        this._diceRoll?.destroy();
        this._diceRoll = null;
        this.contentArea.removeEventListener('click', this._checkForClicks);
        this.contentArea.removeEventListener('click', this._checkForUndock);
        document.removeEventListener('keydown', this._onKeyDown);
        document.removeEventListener('OnGameStartLatest', this._onInitLatest);
        document.removeEventListener('OnAdventureClaimed', this._onClaimed);
    }
}


function renderPersonFigure (personId, additionalClass = '') {
    const person = Persons[personId];
    if (!person) {
        return '';
    }
    return `<figure class="person-ui-token ${additionalClass}" data-tooltip-keys="@person" data-prefab-id="${personId}">
                ${createImage(person.imageName, "mission-report-adventurer", "", {bgColor: person.bgColor})}<figcaption>${person.name}</figcaption>
            </figure>`;
}


/**
 * The sidebar of a report. It sits on the left of the window and lists the five
 * categories in vertical order: builder, forager, worker, traits, result.
 * The first three show the established skill icon, the requirement and a notch
 * that holds the rolled die. The traits label shows how many of the relevant
 * traits the team fulfils. The result label shows the win count out of 3.
 */
function renderOutcomeSidebar (outcomeObj) {
    const helpfulTraits = outcomeObj.helpfulTraits || [];
    const helpfulTraitsInTheTeam = outcomeObj.helpfulTraitsInTheTeam || [];
    const fulfilledTraitsCount = helpfulTraitsInTheTeam.length;
    const totalTraitsCount = helpfulTraits.length;

    const skillIcons = {
        builder: '../images/icon-build.svg',
        forager: '../images/icon-forage.svg',
        worker: '../images/icon-work.svg'
    };
    const skillStats = {
        builder: {total: outcomeObj.totalSkills.skillBuilder, required: outcomeObj.requiredSkills.builder},
        forager: {total: outcomeObj.totalSkills.skillForager, required: outcomeObj.requiredSkills.forager},
        worker: {total: outcomeObj.totalSkills.skillWorker, required: outcomeObj.requiredSkills.worker}
    };

    // The dice roll requirement is reduced by every fulfilled trait and by the extra options bonus.
    const reduction = fulfilledTraitsCount + (outcomeObj.extraOptionsBonus || 0);
    const skillLabels = ['builder', 'forager', 'worker'].map((key) => {
        const threshold = outcomeObj.thresholds[key];
        const totalSkill = Math.round(skillStats[key].total * 10) / 10;
        const tooltip = t('ui.adventure.sidebar.skillTooltip', {
            total: totalSkill,
            required: skillStats[key].required,
            threshold: threshold,
            traits: fulfilledTraitsCount,
            bonus: outcomeObj.extraOptionsBonus || 0
        });
        return `
            <div class="outcome-topbar-label outcome-topbar-skill" data-skill="${key}" data-tooltip="${tooltip}">
                <span class="outcome-topbar-notch" data-skill="${key}">
                    <img src="${skillIcons[key]}" class="outcome-topbar-skill-icon">
                    <span class="outcome-topbar-requirement">${threshold}</span>
                </span>
            </div>`;
    }).join('');

    const explanation = t('ui.adventure.sidebar.explanation', {traits: fulfilledTraitsCount, total: totalTraitsCount});

    return `
        <div class="outcome-topbar">
            ${skillLabels}
            <div class="outcome-topbar-label explanation" data-tooltip="${explanation}">
                <svg xmlns="http://www.w3.org/2000/svg" height="24px" viewBox="0 -960 960 960" width="24px" fill="#e8eaed"><path d="M478-240q21 0 35.5-14.5T528-290q0-21-14.5-35.5T478-340q-21 0-35.5 14.5T428-290q0 21 14.5 35.5T478-240Zm-36-154h74q0-33 7.5-52t42.5-52q26-26 41-49.5t15-56.5q0-56-41-86t-97-30q-57 0-92.5 30T342-618l66 26q5-18 22.5-39t53.5-21q32 0 48 17.5t16 38.5q0 20-12 37.5T506-526q-44 39-54 59t-10 73Zm38 314q-83 0-156-31.5T197-197q-54-54-85.5-127T80-480q0-83 31.5-156T197-763q54-54 127-85.5T480-880q83 0 156 31.5T763-763q54 54 85.5 127T880-480q0 83-31.5 156T763-197q-54 54-127 85.5T480-80Zm0-80q134 0 227-93t93-227q0-134-93-227t-227-93q-134 0-227 93t-93 227q0 134 93 227t227 93Zm0-320Z"></path></svg>
            </div>
        </div>`;
}


export function openAdventureOutcomeUi (adventureId) {
    if (!adventureId) {
        return null;
    }

    const selector = '.adventure-outcome[data-outcome-adventure-id="' + CSS.escape(adventureId) + '"]';
    const existingNode = document.querySelector(selector);
    if (existingNode) {
        const existing = window.UIElementRegistry.getUIElementById(existingNode.dataset.uiElementId);
        existing?.focus();
        return existing ?? null;
    }

    const adventure = Adventures[adventureId];
    if (!adventure || adventure.state !== 'completed') {
        return null;
    }

    return createUIElement(UiElementAdventuresOutcome, {contentState: {adventureId: adventureId}, isMinorAdventure: adventure.type === 'minor'});
}


document.addEventListener('OnMessageUiElementRequest', (event) => {
    const adventureId = event.detail?.adventureId;
    if (adventureId) {
        openAdventureOutcomeUi(adventureId);
    }
});


document.addEventListener('OnGameStartLate', () => {
    restorePinnedUIElements(UiElementAdventuresOutcome, (element, contentState) => {
        // forceClose to also close pinned ui elements
        if (!isOutcomePending(contentState.adventureId)) {
            element.forceClose();
        }
    });
}, {once: true});
