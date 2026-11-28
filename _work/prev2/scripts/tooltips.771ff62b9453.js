import {
    AdventurePlayCount, Adventures, Buildings, CurrentDay, CurrentResources, CurrentTime, GameOptions, Persons, SecondsPerDay, Ticking,
    UnlockedFeatures
} from './state.db96310d5d48.js';
import {isTouchDevice} from './input-device.8992f38ec72a.js';
import {createImage, resourceIcon} from './ui-html.deb034b8b25e.js';
import {createRewardDisplay} from './reward-system.b4a7ee1c5f72.js';
import {createPersonTooltip} from './person-system.f4ea6dae0347.js';
import {enrichContentWithTooltips, getUIElementsOfType} from './ui-element.f1830a9ffb6a.js';
import {getDaytime} from './time-display.15da0ddf4bbe.js';
import {Resources, PrefabBuildings, PrefabAdventures, PrefabPersons, TooltipEnrichments, Visitors} from './_game-data.edf2159c5424.js';
import {eventMatchesShortcut, hasPrimaryModifier, resolveInputHints, renderInputHints, shortcutKeysHtml} from './input-hints.e88a1d0e3df5.js';
import {getFirstIdlePersonId, getIdlePersonIds} from './person-token-representation.eb8b25f43945.js';
import {getLifterSecondsUntilNextCollection} from './building-special-lifter.0c654a08d669.js';
import {t} from './i18n.a04ffa4ca42e.js';

function getDifficultyLabel(difficulty) {
    return t(`ui.difficulty.${difficulty}`, null, difficulty.charAt(0).toUpperCase() + difficulty.slice(1));
}


const tooltip = document.getElementById('tooltip');
let delayForTooltip = (GameOptions?.optionGlobalTooltipDelay) ? GameOptions.optionGlobalTooltipDelay : 300;
let currentTarget = null;
let tooltipVisible = false;
let cursorDragging = false;
let timeoutId = null;
let currentMouseX = 0;
let currentMouseY = 0;
/* The empty worker slot the pointer is over, as input-person-assignment.js
 * reports it. A tooltip on a building shows the fill-slot hint only while the
 * pointer is on one of its slots, and the undock hint only while it is not. */
let hoveredSlotBuilding = null;
let hoveredSlotIndex = -1;

const cssSelector = '[data-tooltip], [data-tooltip-keys]';

document.addEventListener('OnGameOptionChanged', (event) => {
    if (event.detail.id === 'game-option-global-tooltip-delay')
        delayForTooltip = GameOptions.optionGlobalTooltipDelay;
});
document.addEventListener('mouseover', (e) => {
    if (isTouchDevice()) return;

    if (timeoutId) {
        clearTimeout(timeoutId);
        timeoutId = null;
    }

    const target = e.target.closest(cssSelector);
    if (cursorDragging || !target) {
        currentTarget = null;
        return;
    }

    currentTarget = target;
    timeoutId = setTimeout(() => {
        // Check if target is still valid when timeout completes
        if (currentTarget === target) {
            if (displayTooltip(target)) {
                positionTooltip(currentMouseX, currentMouseY);
            }
        }
        timeoutId = null;
    }, delayForTooltip);
});

// minor optimization, so this doesn't need to be done every time a tooltip is hovered
let enrichmentNames;
document.addEventListener('OnBaseInitialization', function() {
    enrichmentNames = Object.values(TooltipEnrichments)
        .flatMap(enrichment => [enrichment.name, ...(enrichment.aliases || [])])
        .map(name => ({
            name: name,
            regex: new RegExp(`\\b${name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i')
        }));
}, { once: true });


function displayTooltip(target) {
    if (cursorDragging)
        return false;

    if (!target.dataset.tooltip && !target.dataset.tooltipKeys)
        return false;

    const closestPrefab = target.closest('[data-prefab-id]');

    const [heading, text] = generateTooltipContent(
        target.dataset.tooltip,
        target.dataset.tooltipKeys,
        target.dataset.prefabId,
        closestPrefab ? closestPrefab.dataset?.prefabId : null,
        target.dataset.coords
    );
    tooltip.innerHTML = ((heading !== '') ? `<h3>${heading}</h3>` : '') + text;
    tooltip.style.display = 'block';

    updateTooltipUltimateInnovation(target);

    const person = Persons[closestPrefab?.dataset?.prefabId];
    const adventure = Adventures[closestPrefab?.dataset?.prefabId];
    const enrichedTooltip = enrichContentWithTooltips(tooltip.innerHTML, target.dataset.tooltipTitle);
    const targetBuilding = target.dataset.coords ? Buildings[target.dataset.coords] : null;
    const isHoveringSlot = Boolean(targetBuilding && hoveredSlotBuilding === targetBuilding && hoveredSlotIndex >= 0);
    const hasUndockHint = !isHoveringSlot && !target.dataset.tooltipIsTrivial && !target.dataset.tooltipNoUndock
        && (Boolean(target.dataset.prefabId) || enrichedTooltip.includes('data-tooltip'));

    const assignmentHintContext = getPersonAssignmentHintContext();
    const fillSlotPersonId = getFillSlotPersonId(target, targetBuilding);
    const emptySlotTarget = target.closest?.('.person-slot--empty');
    const canFillSlot = Boolean(fillSlotPersonId && (isHoveringSlot || emptySlotTarget));

    /* Assignment hints describe a draggable token, which is the only thing the
     * right-click assignment handler acts on - not an inline @person reference
     * in message prose. */
    const personToken = target.closest('.person-assignment-token');

    updateTooltipAdventurePoi(tooltip, target.dataset.tooltipKeys, adventure);
    renderInputHints(tooltip, resolveInputHints(target, {
        hasEnrichment: hasUndockHint,
        canAssign: Boolean(personToken && person && !person.assignment && (
            assignmentHintContext === 'visitor'
            || (assignmentHintContext === 'adventure' && canPersonBeAssigned(person))
        )),
        canFillSlot: canFillSlot,
        fillSlotName: fillSlotPersonId ? Persons[fillSlotPersonId]?.name : null,
        canUnassign: Boolean(personToken && person && person.assignment && canPersonBeUnassigned(person))
    }));

    tooltipVisible = true;
    return true;
}

function updateTooltipUltimateInnovation(target) {
    if (target.dataset.ultimateInnovation !== undefined)
        tooltip.dataset.ultimateInnovation = '';
    else
        delete tooltip.dataset.ultimateInnovation;
}

function updateTooltipAdventurePoi(tooltip, tooltipKeys, adventure) {
    tooltip.classList.toggle('is-adventure-poi', Boolean(adventure && tooltipKeys?.includes('@adventure-poi')));
}
function getPersonAssignmentHintContext() {
    const adventureModalOpen = Array.from(getUIElementsOfType('UiElementAdventuresModal'))
        .some(modal => !modal.isMinimized);
    if (adventureModalOpen)
        return 'adventure';

    const visitorScreen = window.UIElementRegistry.getUIElementById('popup-visitor');
    if (visitorScreen?.element && !visitorScreen.isMinimized
        && document.querySelector('#visitor-controls .person-slot-group__dropzone'))
        return 'visitor';

    return null;
}

/* The subject a slot click would actually assign. Each slot group owns the
 * rules for its slots, so the tooltip does not need to know whether it is an
 * adventure, a trade offer, or a future slot UI. */
const acceptAnyPerson = () => true;

function getFillSlotPersonId(target, targetBuilding) {
    if (targetBuilding)
        return getFirstIdlePersonId();

    const slot = target.closest('.person-slot--empty');
    if (!slot)
        return null;

    const validator = slot.closest('.person-slot-group')?.personSlotValidator ?? acceptAnyPerson;
    const slotIndex = Number(slot.dataset.slotIndex);
    return getIdlePersonIds().find(personId => validator(personId, slotIndex)) ?? null;
}

function canPersonBeAssigned(person) {
    const availableAdventures = Object.values(Adventures).filter(
        adventure => adventure.state === 'staged'
    );

    if (availableAdventures.length === 0)
        return false;

    // Special rule for characters that cannot adventure alone
    if (person.invisibleTags?.includes('canNotAdventureAlone') && availableAdventures[0].assignedPersonIds.length === 0)
        return false;

    return true;
}
function canPersonBeUnassigned(person) {
    const assignment = person.assignment;

    if (Buildings[assignment])
        return !Buildings[assignment].special.school?.started;

    if (Adventures[assignment])
        return Adventures[assignment].state === 'staged';

    return false;
}

function getRewardHint(reward) {
    if (reward.hint) return reward.hint;

    switch(reward.type) {
        case 'resource': {
            const resource = Resources[reward.id];
            const resourceName = resource ? resource.name : t('tooltip.reward.loot');
            let qualifierKey = 'tooltip.reward.resource.few';
            if (reward.maxAmount >= 3) qualifierKey = 'tooltip.reward.resource.some';
            if (reward.maxAmount >= 10) qualifierKey = 'tooltip.reward.resource.several';
            if (reward.maxAmount >= 20) qualifierKey = 'tooltip.reward.resource.aLotOf';
            if (reward.maxAmount >= 40) qualifierKey = 'tooltip.reward.resource.heapsOf';
            if (reward.maxAmount >= 100) qualifierKey = 'tooltip.reward.resource.countless';
            return t(qualifierKey, {resource: resourceName});
        }
        case 'skill':
            return t('tooltip.reward.skill');
        case 'trait':
            return t('tooltip.reward.trait');
        case 'trait-loss':
            return t('tooltip.reward.traitLoss');
        case 'person':
            return t('tooltip.reward.companion');
        case 'person-undead':
            return t('tooltip.reward.companion');
        case 'building':
            return t('tooltip.reward.blueprint');
        case 'region':
            return t('tooltip.reward.region');
        case 'buff':
            return t('tooltip.reward.buff');
        case 'buff-remove':
            return t('tooltip.reward.buffRemove');
        case 'visitor':
            return t('tooltip.reward.visitor');
        case 'innovation':
            return t('tooltip.reward.innovation');
        case 'text':
            return t('tooltip.reward.text');
        case 'report-style-change':
            return t('tooltip.reward.reportStyle');
        case 'portrait-change':
        case 'portrait-change-undead':
        case 'portrait-change-heal-undead':
        case 'portrait-change-heal-animal':
            return t('tooltip.reward.portrait');
        default:
            return t('tooltip.reward.other');
    }
}

function getRewardTooltipIcon(reward, size = 20) {
    switch(reward.type) {
        case 'resource': {
            const resource = Resources[reward.id];
            if (!resource) return getAnonymousRewardIcon(size);
            return createImage(resource.imageName, "reward-icon", '');
        }
        case 'skill': {
            const iconMap = {
                skillBuilder: 'icon-build.svg',
                skillForager: 'icon-forage.svg',
                skillWorker: 'icon-work.svg'
            };
            const icon = iconMap[reward.id];
            if (!icon) return getAnonymousRewardIcon(size);
            return `<img src="../images/${icon}" class="reward-icon" width="${size}" height="${size}">`;
        }
        case 'trait':
        case 'trait-loss':
            return `<img src="../images/icon-trait.svg" class="reward-icon" width="${size}" height="${size}">`;
        case 'buff':
            return `<svg class="reward-icon" width="${size}" height="${size}" viewBox="0 -960 960 960" width="1em" fill="currentColor"><path d="M440-727 256-544l-56-56 280-280 280 280-56 57-184-184v287h-80v-287Zm0 487v-120h80v120h-80Zm0 160v-80h80v80h-80Z"></path></svg>`;
        case 'buff-remove':
            return `<svg class="reward-icon" width="${size}" height="${size}" viewBox="0 -960 960 960" width="1em" fill="currentColor"><path d="M480-80 200-360l56-57 184 184v-287h80v287l184-183 56 56L480-80Zm-40-520v-120h80v120h-80Zm0-200v-80h80v80h-80Z"/></svg>`;
        case 'person':
        case 'person-undead':
            return `<svg class="reward-icon" width="${size}" height="${size}" viewBox="0 0 24 24" fill="currentColor"><circle cx="12" cy="7" r="4"/><path d="M4 21c0-4 3.5-7 8-7s8 3 8 7"/></svg>`;
        case 'building':
            return `<svg class="reward-icon" width="${size}" height="${size}" viewBox="0 0 24 24" fill="currentColor"><path d="M3 21h18M5 21V10l7-6 7 6v11M9 21v-6h6v6"/></svg>`;
        case 'region':
            return `<svg class="reward-icon" width="${size}" height="${size}" viewBox="0 -960 960 960" width="1em" fill="currentColor"><path d="M320-160q-33 0-56.5-23.5T240-240v-120h120v-90q-35-2-66.5-15.5T236-506v-44h-46L60-680q36-46 89-65t107-19q27 0 52.5 4t51.5 15v-55h480v520q0 50-35 85t-85 35H320Zm120-200h240v80q0 17 11.5 28.5T720-240q17 0 28.5-11.5T760-280v-440H440v24l240 240v56h-56L510-514l-8 8q-14 14-29.5 25T440-464v104ZM224-630h92v86q12 8 25 11t27 3q23 0 41.5-7t36.5-25l8-8-56-56q-29-29-65-43.5T256-684q-20 0-38 3t-36 9l42 42Zm376 350H320v40h286q-3-9-4.5-19t-1.5-21Zm-280 40v-40 40Z"></path></svg>`;
        case 'visitor': {
            const visitor = Visitors[reward.id];
            if (!visitor) return getAnonymousRewardIcon(size);
            return createImage(visitor.imageName[0], "reward-icon", '');
        }
        case 'innovation':
            return `<svg class="reward-icon" width="${size}" height="${size}" viewBox="0 -960 960 960" fill="currentColor"><path d="m233-120 65-281-218-189 288-25 112-265 112 265 288 25-218 189 65 281-247-149z"/></svg>`;
        case 'text':
            return `<svg class="reward-icon" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 4h16v16H4z"/><path d="M8 8h8M8 12h8M8 16h5"/></svg>`;
        case 'report-style-change':
            return `<svg class="reward-icon" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 4h16v16H4z"/><path d="M8 8h8M8 12h8"/></svg>`;
        case 'portrait-change':
        case 'portrait-change-undead':
        case 'portrait-change-heal-undead':
        case 'portrait-change-heal-animal':
            return `<svg class="reward-icon" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="8" r="4"/><path d="M4 20c0-4 3.5-6 8-6s8 2 8 6"/></svg>`;
        default:
            return getAnonymousRewardIcon(size);
    }
}

function getAnonymousRewardIcon(size = 20) {
    return `<svg class="reward-icon reward-icon-anonymous" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="rgba(255,255,255,0.3)" stroke-width="2"><circle cx="12" cy="12" r="10"/><text x="12" y="16" text-anchor="middle" fill="rgba(255,255,255,0.3)" font-size="12" font-family="sans-serif">?</text></svg>`;
}

function isRewardIconRevealed(adventureId, rewardIndex, totalRewards) {
    const playCount = AdventurePlayCount[adventureId] || 0;
    if (playCount >= 7) return true;
    if (playCount >= totalRewards) return true;   // edge case: more plays than rewards should also fully unlock
    const halfCount = Math.ceil(totalRewards / 2);
    if (playCount >= 3 && rewardIndex < halfCount) return true;
    return false;
}

function getProgressLabel(adventureId, milestone, totalRewards) {
    const playCount = AdventurePlayCount[adventureId] || 0;
    const effectiveMilestone = totalRewards ? Math.min(milestone, totalRewards) : milestone;
    if (playCount >= effectiveMilestone) {
        return `<svg class="progress-check" width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="#42b2bd" stroke-width="2"><path d="M2 6l3 3 5-5"/></svg>`;
    }
    return `${playCount}/${effectiveMilestone}`;
}

function explainProducerIssue(status) {
    const missingResource = status.match(/^Not enough (.+)$/i);
    if (missingResource)
        return t('tooltip.producer.notEnough', {resource: missingResource[1]});

    switch (status) {
        case 'Missing required building':
            return t('tooltip.producer.missingBuilding');
        case 'Full storage':
            return t('tooltip.producer.fullStorage');
        case 'No worker':
            return t('tooltip.producer.noWorker');
        default:
            return status;
    }
}

function describeBuildingStatuses(building) {
    const dataset = building.Element.dataset;
    let text = '';

    if (dataset.tooltipProducerStatus)
        text += `<span class="building-status">${explainProducerIssue(dataset.tooltipProducerStatus)}</span>`;

    for (const status of [
        dataset.tooltipSelfReplacementStatus,
        dataset.tooltipSchoolStatus,
        dataset.tooltipVisitorsHallStatus,
        dataset.tooltipHospitalStatus
    ]) {
        if (status)
            text += `<span class="building-status">${status}</span>`;
    }

    if (dataset.tooltipProducerEfficiency)
        text += `<span class="building-status">${dataset.tooltipProducerEfficiency}</span>`;

    if (building.special?.production) {
        const recipe = building.special.production[building.selectedRecipe ?? 0];
        if (recipe) {
            /* Production progress advances by the worker skill per second, so
             * dividing both values by it turns the raw counters into the real
             * time the recipe takes at the current speed. */
            const skill = Number(dataset.tooltipProducerSkill) || 0;
            const speed = skill > 0 ? skill : 1;
            const progress = Math.floor((recipe.progress ?? 0) / speed);
            const total = Math.ceil(recipe.time / speed);
            text += `<span class="building-status">${t('tooltip.building.progress', {progress, total})}</span>`;
            text += `<span class="building-status">${t('tooltip.building.storage', {current: recipe.currentStorage, max: recipe.maxStorage})}</span>`;
        }
    }

    if (building.special?.beds)
        text += `<span class="building-status">${t('tooltip.building.beds', {beds: resourceIcon(Resources.bedsUsage, building.special.beds, false)})}</span>`;

    if (building.special?.rent)
        text += `<span class="building-status">${t('tooltip.building.rent', {rent: resourceIcon(Resources['money-denar'], building.special.rent, false)})}</span>`;

    if (building.special?.lifter) {
        const seconds = getLifterSecondsUntilNextCollection(building);
        if (seconds !== null)
            text += `<span class="building-status">${t('tooltip.building.lifter', {seconds})}</span>`;
    }

    if (building.special?.selfReplacement) {
        const remaining = Math.max(0, Math.ceil(building.special.selfReplacement.time - building.special.selfReplacement.progress));
        text += `<span class="building-status">${t('tooltip.building.activation', {seconds: remaining})}</span>`;
    }

    return text;
}

export function generateTooltipContent(tooltip, tooltipKeys, prefabId, closestPrefabId, buildingCoords) {
    // Not using a switch here, because multiple values can be true
    let text = '';
    let heading = '';
    if (tooltip) {
        text += tooltip;
    }
    if (tooltipKeys) {
        if (tooltipKeys.includes('@person')) {
            if (Persons[prefabId]) {
                const [personHeading, personText] = createPersonTooltip(Persons[prefabId], prefabId);
                heading = personHeading;
                text += personText;
            }
            else if (PrefabPersons[prefabId]) {
                const [personHeading, personText] = createPersonTooltip(PrefabPersons[prefabId], prefabId);
                heading = personHeading;
                text += personText;
            }
        }
        if (tooltipKeys.includes('@building')) {
            // Using a different tooltip for every type to allow for hybrids that mix multiple behaviors
            const building = buildingCoords ? Buildings[buildingCoords] : null;
            if (building?.Element)
                text += describeBuildingStatuses(building);
            text += PrefabBuildings[prefabId].description + (PrefabBuildings[prefabId].innovationsDescription ? PrefabBuildings[prefabId].innovationsDescription : '');
            heading = PrefabBuildings[prefabId].name;

            const replacedPrefab = building?.inConstruction && building.previousBuildingId
                ? PrefabBuildings[building.previousBuildingId]
                : null;
            if (replacedPrefab && !replacedPrefab.isRock && !replacedPrefab.isEmpty)
                heading = t('tooltip.building.demolish', {name: replacedPrefab.name});
        }
        if (tooltipKeys.includes('@resource')) {
            const resource = Resources[prefabId];
            text += `${createImage(resource.imageName, "resource-icon-full", "")}${resource.description}<br/>`;
            heading = resource.name;
            if (tooltipKeys.includes('@resource-value'))
                heading += `: <span style="color:#cbcbcb">${CurrentResources[prefabId]}</span>`;
        }
        if (tooltipKeys.includes('@cost')) {
            text += '<br/>' + PrefabBuildings[closestPrefabId].cost.map(c => `${resourceIcon(Resources[c.resource], c.value)}`).join(' ');
        }
        if (tooltipKeys.includes('@person-search')) {
            text += t('tooltip.personSearch.html');
        }
        if (tooltipKeys.includes('@current-time')) {
            heading = t('tooltip.currentTime.heading', {day: CurrentDay, time: getDaytime()});
            text += '<span class="hide-in-small-container">';
            text += t('tooltip.currentTime.presumably');
            text += '</span>';
            text += t('tooltip.currentTime.dayLength', {seconds: SecondsPerDay});
            text += t('tooltip.currentTime.untilTomorrow', {seconds: SecondsPerDay - CurrentTime, paused: Ticking ? '' : t('tooltip.currentTime.paused')});
        }
        if (tooltipKeys.includes('@adventure-poi')) {
            const adventure = Adventures[prefabId];
            const timeRemaining = adventure.duration - adventure.timeProgress;
            const timeRemainingString = timeRemaining > 60
                ? t('ui.general.minutes', {count: Math.ceil(timeRemaining / 60)})
                : t('ui.general.seconds', {count: timeRemaining});

            const prefab = PrefabAdventures[prefabId];
            const rewards = prefab.possibleRewardsBase || [];
            let rewardHintsHTML = '';
            if (rewards.length > 0) {
                const iconWidth = 24;
                const iconGap = 4;
                const totalIconsWidth = rewards.length * iconWidth + Math.max(0, rewards.length - 1) * iconGap;
                const halfCount = Math.ceil(rewards.length / 2);
                const firstSegmentWidth = halfCount * iconWidth + Math.max(0, halfCount - 1) * iconGap;
                const secondSegmentWidth = totalIconsWidth - firstSegmentWidth;

                const buildIcon = (reward, index) => {
                    const revealed = isRewardIconRevealed(prefabId, index, rewards.length);
                    const hint = getRewardHint(reward);
                    const icon = revealed ? getRewardTooltipIcon(reward) : getAnonymousRewardIcon();
                    return `<div class="adventure-reward-icon${revealed ? ' revealed' : ' anonymous'}" ${revealed ? `data-tooltip="${hint}"` : ''}>${icon}</div>`;
                };

                if (rewards.length >= 8) {
                    const firstHalfHTML = rewards.slice(0, halfCount).map(buildIcon).join('');
                    const secondHalfHTML = rewards.slice(halfCount).map((reward, index) => buildIcon(reward, halfCount + index)).join('');
                    const firstHalfWidth = halfCount * iconWidth + Math.max(0, halfCount + 1) * iconGap;
                    const secondHalfWidth = (rewards.length - halfCount) * iconWidth + Math.max(0, rewards.length - halfCount + 1) * iconGap;

                    rewardHintsHTML = `
                    <div class="adventure-reward-hints">
                        <small>${t('tooltip.adventure.lootKnowledge')}</small>
                        <div class="adventure-reward-icons split">
                            <div class="adventure-reward-icons-half">
                                <div>
                                    ${firstHalfHTML}
                                </div>
                                <div class="adventure-progress-line">
                                    <div class="adventure-progress-segment${(AdventurePlayCount[prefabId] || 0) >= 3 ? ' completed' : ''}" style="width: ${firstHalfWidth}px;">
                                        <span class="adventure-progress-label">${getProgressLabel(prefabId, 3, rewards.length)}</span>
                                    </div>
                                </div>
                            </div>
                            <div class="adventure-reward-icons-half">
                                <div>
                                    ${secondHalfHTML}
                                </div>
                                <div class="adventure-progress-line">
                                    <div class="adventure-progress-segment${(AdventurePlayCount[prefabId] || 0) >= 7 ? ' completed' : ''}" style="width: ${secondHalfWidth}px;">
                                        <span class="adventure-progress-label">${getProgressLabel(prefabId, 7, rewards.length)}</span>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                    `;
                } else {
                    const iconsHTML = rewards.map(buildIcon).join('');

                    rewardHintsHTML = `
                    <div class="adventure-reward-hints">
                        <small>${t('tooltip.adventure.lootKnowledge')}</small>
                        <div class="adventure-reward-icons">${iconsHTML}</div>
                        <div class="adventure-reward-progress" style="width: ${totalIconsWidth}px;">
                            <div class="adventure-progress-line">
                                <div class="adventure-progress-segment${(AdventurePlayCount[prefabId] || 0) >= 3 ? ' completed' : ''}" style="width: ${firstSegmentWidth}px;">
                                    <span class="adventure-progress-label">${getProgressLabel(prefabId, 3, rewards.length)}</span>
                                </div>
                                <div class="adventure-progress-segment${(AdventurePlayCount[prefabId] || 0) >= 7 ? ' completed' : ''}" style="width: ${secondSegmentWidth}px;">
                                    <span class="adventure-progress-label">${getProgressLabel(prefabId, 7, rewards.length)}</span>
                                </div>
                            </div>
                        </div>
                    </div>
                    `;
                }
            }

            if (!UnlockedFeatures.includes('loot-knowledge'))
                rewardHintsHTML = '';

            text += `
            <div class="adventure-poi-tooltip report-design-default difficulty-${adventure.difficulty}">
                ${createImage(adventure.currentPreviewImage, '', '')}
                <div class="adventure-modal-banner" data-tooltip="${t('ui.general.difficulty', {difficulty: getDifficultyLabel(adventure.difficulty)})}"></div>
                 <div class="adventure-modal-headline">
                     <h2>${adventure.currentName}</h2>
                     <div class="adventure-modal-skills">
                         <div class="required-persons-display">
                             ${Array(adventure.requiredPersons).fill(resourceIcon(Resources.bedsUsage, '')).join('')}
                         </div>
                         <p class="icon-prefix-hourglass">${Math.round( PrefabAdventures[prefabId].duration / 60)}</p>
                         <div class="loot-scale"></div>
                     </div>
                 </div>
                 <div class="adventure-poi-tooltip-main">
                     <p>${adventure.preview}
                     <br/>
                     </p>
                     ${rewardHintsHTML}
                      ${adventure.state === 'started' ? '<small>' + t('ui.general.timeRemaining', {time: timeRemainingString}) + '</small>' : ''}
                      ${adventure.state === 'completed' ? '<small>' + t('tooltip.adventure.returned') + '</small>' : ''}
                      <br/>
                 </div>
            </div>
            `;
        }
        if (tooltipKeys.includes('@adventure-minor-poi')) {
            const minorAdventure = Adventures[prefabId];
            const rewards = minorAdventure.possibleRewards || [];

            text += `${minorAdventure.names[0] || ''}<br/><small>${minorAdventure.preview || ''}</small><br/>${createRewardDisplay(rewards)}`;
        }
    }
    return [heading, text];
}

document.addEventListener('mouseout', (e) => {
    const target = e.target.closest(cssSelector);
    if (target && target === currentTarget) {
        clearTimeout(timeoutId);
        timeoutId = null;
        currentTarget = null;
        hideTooltip();
    }
});

function hideTooltip() {
    currentTarget = null;
    tooltipVisible = false;
    tooltip.innerHTML = '';
    delete tooltip.dataset.ultimateInnovation;
    tooltip.style.display = 'none';
    tooltip.style.left = 'unset';
    tooltip.style.top = 'unset';
    tooltip.style.bottom = 'unset';
}


document.addEventListener('mousemove', (e) => {
    currentMouseX = e.clientX;
    currentMouseY = e.clientY;
    if (!tooltipVisible)
        return;
    positionTooltip(e.clientX, e.clientY);
});

function positionTooltip(x, y) {
    if (isTouchDevice())
        return;
    const tooltipPadding = 8;
    const offsetX = 12;
    const offsetY = 20;

    // Temporarily make visible to get dimensions
    tooltip.style.visibility = 'hidden';
    tooltip.style.left = '0px';
    tooltip.style.top = '0px';
    tooltip.style.display = 'block';
    const tooltipRect = tooltip.getBoundingClientRect();

    let left = x + offsetX - document.documentElement.scrollLeft;
    let top = y + offsetY - document.documentElement.scrollTop;

    // Right edge overflow
    if (left + tooltipRect.width + tooltipPadding + document.documentElement.scrollLeft > window.innerWidth) {
        left = window.innerWidth - tooltipRect.width - tooltipPadding - document.documentElement.scrollLeft;
    }

    // Bottom edge overflow
    if (top + tooltipRect.height + tooltipPadding + document.documentElement.scrollTop > window.innerHeight) {
        top = y - tooltipRect.height - tooltipPadding - document.documentElement.scrollTop;
    }

    // Top edge overflow
    if (top < tooltipPadding - document.documentElement.scrollTop) {
        top = tooltipPadding - document.documentElement.scrollTop;
    }

    tooltip.style.left = `${left + window.scrollX}px`;
    tooltip.style.top = `${top + window.scrollY}px`;
    tooltip.style.visibility = 'visible';
}

/* Reset tooltip timers on click, so it doesn't appear after starting a drag */
/* Also remove the current tooltip from tiles, so it doesn't obstruct menus that were opened by a click */
document.addEventListener('mousedown', function() {
    hideTooltip();
});


/* Touch devices ignore the timer. The tooltip is displayed at full width on the top or bottom half of the screen. */

function positionTooltipMobile(y) {
    tooltip.style.left = '0';
    tooltip.style.top = '0';
    tooltip.style.bottom = 'unset';
    tooltip.style.width = screen.width + 'px';
    if (y < screen.height / 2) {
        tooltip.style.top = 'unset';
        tooltip.style.bottom = '0';
    }
    tooltip.style.visibility = 'visible';
}

let touchDownX = 0;
let touchDownY = 0;
document.addEventListener('touchstart', (e) => {
    const target = e.target.closest(cssSelector);
    if (!target)
        return;
    currentTarget = target;
    touchDownX = e.targetTouches[0].clientX;
    touchDownY = e.targetTouches[0].clientY;
    setTimeout(function() {
        if (currentTarget === target) {
            if (displayTooltip(target))
                positionTooltipMobile(touchDownY);
        }
    }, 100);
});
document.addEventListener('touchend', () => {
    hideTooltip();
});
document.addEventListener('touchmove', (e) => {
    if (!tooltipVisible && diff(e.changedTouches[0].clientX, e.changedTouches[0].clientY, touchDownX, touchDownY) > 20)
        currentTarget = null;
    if (tooltipVisible && diff(e.changedTouches[0].clientX, e.changedTouches[0].clientY, touchDownX, touchDownY) > 100)
        hideTooltip();
});

// Update the visible tooltip every second, in case something changes
document.addEventListener('OnTick', function() {
    if (currentTarget && tooltipVisible)
        displayTooltip(currentTarget);
});

/* Which slot the pointer is on changes the hints of the building tooltip, and
 * no mouseover fires while it stays on the same building. */
document.addEventListener('OnSlotHoverChanged', function(event) {
    const {building, slotIndex} = event.detail || {};
    hoveredSlotBuilding = building || null;
    hoveredSlotIndex = slotIndex ?? -1;
    if (currentTarget && tooltipVisible)
        displayTooltip(currentTarget);
});


document.addEventListener('keydown', (event) => {
    if (currentTarget === null)
        return;

    if (event.repeat)
        return;

    // Check if the active element is an input or textarea
    const activeElement = document.activeElement;
    if (
        activeElement.tagName === 'INPUT' ||
        activeElement.tagName === 'TEXTAREA' ||
        activeElement.isContentEditable
    ) {
        return;
    }

    if (!currentTarget.dataset.tooltipNoUndock
        && eventMatchesShortcut(event, 'undock') && !hasPrimaryModifier(event) && !event.altKey) {
        requestTooltipUndocking(
            currentTarget,
            parseInt(tooltip.style.left.replace('px', '')) - 16,
            parseInt(tooltip.style.top.replace('px', '')) - 16
        );
        currentTarget = null;
        hideTooltip();
    }
});

/* Enriched words (the spans created by enrichContentWithTooltips) carry a
 * data-tooltip-title. Clicking one opens its tooltip as a pinned window. */
document.addEventListener('click', (event) => {
    const enriched = event.target.closest('[data-tooltip-title]');
    if (!enriched)
        return;
    if (enriched.closest('.building'))
        return; // Buildings are handled by the grid click routing.
    if (enriched.closest('button, a, summary, input, select, textarea'))
        return; // Keep the behaviour of interactive controls.

    /* An enriched word can sit inside an element that carries the full tooltip
     * (the building name in a message, for instance). Undock that element, the
     * same one Shift uses, so the pinned window is not left with only the
     * word's title. */
    const target = enriched.closest('[data-tooltip-keys], [data-tooltip]') ?? enriched;
    requestTooltipUndocking(target, event.clientX, event.clientY);
});

export function requestTooltipUndocking(target, x, y) {
    const closestPrefab = target.closest('[data-prefab-id]');
    document.dispatchEvent(new CustomEvent('OnTooltipUndockingRequest', {
        detail: {
            x: x,
            y: y,
            tooltip: target.dataset.tooltip,
            tooltipKeys: target.dataset.tooltipKeys,
            tooltipTitle: target.dataset.tooltipTitle,
            prefabId: target.dataset.prefabId,
            closestPrefabId: closestPrefab ? closestPrefab.dataset?.prefabId : null,
            buildingCoords: target.dataset.coords
        }
    }));
}

document.addEventListener('OnCursorDragStart', () => {
    cursorDragging = true;
    if (timeoutId) {
        clearTimeout(timeoutId);
        timeoutId = null;
    }
    if (tooltip)
        tooltip.style.display = 'none';
    currentTarget = null;
    hideTooltip();
});
document.addEventListener('OnCursorDragEnd', () => {
    cursorDragging = false;
});

function diff (x1,y1,x2,y2){
    if(!x2) x2=0;
    if(!y2) y2=0;
    return Math.sqrt((x2-x1)*(x2-x1)+(y2-y1)*(y2-y1));
}