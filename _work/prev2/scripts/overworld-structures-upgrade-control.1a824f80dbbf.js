import {PrefabOverworldStructures, Resources, decodeGameDataText} from './_game-data.edf2159c5424.js';
import {t} from './i18n.a04ffa4ca42e.js';
import {OverworldStructures} from './state.db96310d5d48.js';
import {resourceIcon} from './ui-html.deb034b8b25e.js';
import {isThereEnoughOfResource} from './resource-system.877ce7ae0dc5.js';
import {getStageRequirementSummary, getUpgradeInProgress, isStageRequirementMet, isUpgradeInProgress} from './overworld-structures-system.9917b8ca5b05.js';

/*
This is shared code for the upgrade UI.
This is not just ui-element-overworld-structure.js, but also dedicated UI with an integrated upgrade element:
- ui-element-adventure.js
- ui-element-progress.js
 */

// container -> structureId for every block currently mounted in the DOM
const mounted = new Map();
// structureId -> stageCurrent, fed by OnOverworldStructureStateChanged
const stages = new Map();

export function mountOverworldStructureUpgrade(container, structureId) {
    if (!container)
        return;

    // UiElementProgress replaces its content on every innovation, which leaves
    // detached containers in the map; drop them before adding the new one.
    for (const [known] of mounted)
        if (!known.isConnected)
            mounted.delete(known);

    mounted.set(container, structureId);
    build(container, structureId);
}

export function unmountOverworldStructureUpgrade(container) {
    if (!container)
        return;
    mounted.delete(container);
}

function currentStage(structureId) {
    const known = stages.get(structureId);
    if (Number.isInteger(known))
        return known;

    const stored = OverworldStructures?.[structureId];
    return Number.isInteger(stored) && stored >= 0 ? stored : 0;
}

function costsFor(structure, stage) {
    const costs = structure.upgradeCosts?.[stage];
    return Array.isArray(costs) ? costs : [];
}

function isMaxed(structure, stage) {
    const stageMax = Number(structure.stageMax) || 0;
    return stage >= stageMax;
}

function actionLabelFor(structure, stage) {
    return structure.stageActions?.[stage] ?? t('game.overworld.upgrade');
}

function remainingSeconds(structureId) {
    const record = getUpgradeInProgress(structureId);
    if (!record)
        return 0;
    return Math.max(0, (Number(record.duration) || 0) - (Number(record.timeProgress) || 0));
}

function formatCountdown(seconds) {
    const total = Math.max(0, Math.ceil(seconds));
    const hours = Math.floor(total / 3600);
    const minutes = Math.floor((total % 3600) / 60);
    const remaining = total % 60;
    if (hours > 0)
        return `${hours}:${String(minutes).padStart(2, '0')}:${String(remaining).padStart(2, '0')}`;
    return `${minutes}:${String(remaining).padStart(2, '0')}`;
}

function build(container, structureId) {
    const structure = PrefabOverworldStructures[structureId];
    if (!structure)
        return;

    const stage = currentStage(structureId);
    const inProgress = isUpgradeInProgress(structureId);
    const fieldset = container.querySelector('.overworld-structure-upgrade');
    if (fieldset
        && container.dataset.upgradeStructureId === structureId
        && Number(container.dataset.upgradeStage) === stage
        && container.dataset.upgradeInProgress === String(inProgress))
        return;

    const maxed = isMaxed(structure, stage);
    const costs = costsFor(structure, stage);
    const costHtml = costs.map((cost) => {
        const affordable = isThereEnoughOfResource(cost.resource, cost.value);
        const displayValue = cost.value < 0 ? `+${Math.abs(cost.value)}` : cost.value;
        return `<span class="affordable-${affordable}">${resourceIcon(Resources[cost.resource], displayValue)}</span>`;
    }).join('');

    const stageName = structure.stageNames?.[stage] ?? '';
    const stageLabel = t('game.overworld.stageLabel', {current: stage + 1, total: (Number(structure.stageMax) || 0) + 1});
    const actionLabel = actionLabelFor(structure, stage);
    const tooltip = upgradeTooltip(structure, stage, maxed, inProgress);

    const actionMarkup = maxed
        ? `<p class="overworld-structure-upgrade-maxed">${t('game.overworld.fullyUpgraded')}</p>`
        : `<button class="push-button btn-overworld-structure-upgrade" data-structure-id="${structure.id}" data-from-stage="${stage}"><span>${actionLabel}</span></button>`;

    container.innerHTML = `
        <fieldset class="overworld-structure-upgrade" data-tooltip="${tooltip}">
            <legend>${stageName} — ${stageLabel}</legend>
            <p class="overworld-structure-upgrade-description">${structure.stageDescription?.[stage] || structure.description || ''}</p>
            <div class="cost">${costHtml}</div>
            ${actionMarkup}
        </fieldset>
    `;
    container.dataset.upgradeStructureId = structureId;
    container.dataset.upgradeStage = String(stage);
    container.dataset.upgradeInProgress = String(inProgress);

    refreshCostRow(container, structureId);
}

function upgradeTooltip(structure, stage, maxed, inProgress) {
    if (maxed)
        return t('game.overworld.fullyUpgraded');
    if (inProgress)
        return t('game.overworld.upgradeInProgress');
    if (!isStageRequirementMet(structure, stage))
        return t('game.overworld.requiresSummary', {requirements: getStageRequirementSummary(structure, stage)});
    return structure.stageDescription?.[stage] ?? actionLabelFor(structure, stage);
}

function buttonLabel(structure, stage, maxed, inProgress, affordable) {
    if (maxed)
        return t('game.overworld.fullyUpgraded');
    if (inProgress)
        return t('game.overworld.inProgress');
    if (!isStageRequirementMet(structure, stage))
        return t('game.overworld.requiresSummary', {requirements: getStageRequirementSummary(structure, stage)});
    if (!affordable)
        return t('game.overworld.notEnoughResources');
    return actionLabelFor(structure, stage);
}

// OnResourceChanged fires on every resource change in the game, so this must
// only touch classes, disabled and the span text — never the markup itself.
function refreshCostRow(container, structureId) {
    const structure = PrefabOverworldStructures[structureId];
    if (!structure)
        return;

    const fieldset = container.querySelector('.overworld-structure-upgrade');
    if (!fieldset)
        return;

    const stage = currentStage(structureId);
    const maxed = isMaxed(structure, stage);
    const costs = costsFor(structure, stage);

    const costSpans = fieldset.querySelectorAll('.cost > span');
    costs.forEach((cost, index) => {
        const span = costSpans[index];
        if (!span)
            return;
        const affordable = isThereEnoughOfResource(cost.resource, cost.value);
        span.classList.toggle('affordable-true', affordable);
        span.classList.toggle('affordable-false', !affordable);
    });

    const affordable = costs.every((cost) => isThereEnoughOfResource(cost.resource, cost.value));
    const inProgress = isUpgradeInProgress(structureId);
    const requirementMet = isStageRequirementMet(structure, stage);
    const canAfford = affordable && requirementMet;

    fieldset.dataset.tooltip = upgradeTooltip(structure, stage, maxed, inProgress);

    const button = fieldset.querySelector('.btn-overworld-structure-upgrade');
    if (!button)
        return;

    button.disabled = maxed || inProgress || !canAfford;
    button.classList.toggle('not-enough-coin', !maxed && !inProgress && !canAfford);

    const label = button.querySelector('span');
    if (label) {
        if (inProgress) {
            label.innerHTML = `${buttonLabel(structure, stage, maxed, inProgress, canAfford)} ` +
                `<small class="overworld-structure-upgrade-countdown">${formatCountdown(remainingSeconds(structureId))}</small>`;
        } else {
            label.textContent = decodeGameDataText(buttonLabel(structure, stage, maxed, inProgress, canAfford));
        }
    }
}

document.addEventListener('OnOverworldStructureStateChanged', (event) => {
    const {structureId, stageCurrent} = event.detail;
    stages.set(structureId, stageCurrent);

    for (const [container, id] of mounted) {
        if (id === structureId)
            build(container, id);
        refreshCostRow(container, id);
    }
});

function refreshAllCostRows() {
    for (const [container, structureId] of mounted)
        refreshCostRow(container, structureId);
}

document.addEventListener('OnResourceChanged', refreshAllCostRows);
document.addEventListener('OnTick', refreshAllCostRows);
document.addEventListener('OnTickFastForward', refreshAllCostRows);

document.addEventListener('click', (event) => {
    const button = event.target.closest('.btn-overworld-structure-upgrade');
    if (!button || button.disabled)
        return;

    document.dispatchEvent(new CustomEvent('OnOverworldStructureUpgradeRequested', {
        detail: {
            structureId: button.dataset.structureId,
            fromStage: Number(button.dataset.fromStage)
        }
    }));
});


