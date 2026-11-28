import {Buildings, CurrentResources, CurrentTutorialStage, OverworldStructures, OverworldStructureUpgrades, Persons, Ticking, UnlockedFeatures, UnlockedInnovations} from './state.db96310d5d48.js';
import {Innovations, PrefabBuildings, PrefabOverworldStructures, Resources, decodeGameDataText} from './_game-data.edf2159c5424.js';
import {t} from './i18n.a04ffa4ca42e.js';
import {isThereEnoughOfResource, removeResource} from './resource-system.877ce7ae0dc5.js';
import {createImage, resourceIcon, TRANSPARENT_IMAGE_NAME} from './ui-html.deb034b8b25e.js';
import {UIHourglass} from './ui-component-hourglass.474eeb9a2943.js';
import {placementEffectForElement} from './dom-visual-effects.0f4e05c91437.js';
import {eventMatchesShortcut} from './input-hints.e88a1d0e3df5.js';

const VALID_UI = ['structure', 'adventures', 'progress', 'castle-namer', 'pending-persons'];
const DRAG_THRESHOLD_PX = 6;

const invalidStructureIds = new Set();
let lastRenderedSignature = null;
let downPoint = null;

// structureId -> mounted UIHourglass for an upgrade that is running
const upgradeTimers = new Map();

function toStaticImageName(path) {
    return typeof path === 'string' && path.endsWith('.webp') && !path.endsWith('-static.webp')
        ? path.slice(0, -'.webp'.length) + '-static.webp'
        : path;
}

export function getStage(structureId) {
    const stage = OverworldStructures?.[structureId];
    return Number.isInteger(stage) && stage >= 0 ? stage : 0;
}

export function setStage(structureId, stage) {
    OverworldStructures[structureId] = Number.isInteger(stage) && stage >= 0 ? stage : 0;
}

function requiredStructureId(requirement) {
    if (typeof requirement?.structureId === 'string')
        return requirement.structureId;
    return typeof requirement?.id === 'string' ? requirement.id : null;
}

function requiredStructureStage(requirement) {
    return Number.isInteger(requirement?.stage) ? requirement.stage : null;
}

// stageInnovations[i] is unlocked by the upgrade from stage i to stage i+1.
function getStageInnovationIds(structure, fromStage) {
    const entry = structure?.stageInnovations?.[fromStage];
    if (Array.isArray(entry))
        return entry.filter(innovationId => typeof innovationId === 'string' && innovationId !== '');
    return typeof entry === 'string' && entry !== '' ? [entry] : [];
}

// stageUnlockedFeatures[i] is unlocked by the upgrade from stage i to stage i+1.
function getStageUnlockedFeatureIds(structure, fromStage) {
    const entry = structure?.stageUnlockedFeatures?.[fromStage];
    if (Array.isArray(entry))
        return entry.filter(value => typeof value === 'string' && value !== '');
    return typeof entry === 'string' && entry !== '' ? [entry] : [];
}

export function getOverworldStructureImage(structureId, useStatic = false) {
    const structure = PrefabOverworldStructures[structureId];
    if (!structure)
        return TRANSPARENT_IMAGE_NAME;

    const stage = getStage(structureId);
    let path;
    if (stage === 0)
        path = structure.image;
    else
        path = structure.stageImages?.[stage - 1];

    /* A missing image (i.e. from a mod) could leave a hole where a stage image should be. Falling back to the
     * stage-0 art (and then to the empty pixel) keeps the whole row rendering. */
    if (typeof path !== 'string' || path === '')
        path = typeof structure.image === 'string' ? structure.image : TRANSPARENT_IMAGE_NAME;

    return useStatic ? toStaticImageName(path) : path;
}

export function validateOverworldStructures() {
    invalidStructureIds.clear();
    const structures = PrefabOverworldStructures || {};
    const validBySlot = new Map();
    let widthSum = 0;

    for (const [key, structure] of Object.entries(structures)) {
        if (!structure || typeof structure !== 'object') {
            invalidStructureIds.add(key);
            console.warn(`Overworld structure "${key}": entry is not an object; skipping.`);
            continue;
        }

        let valid = true;
        const problem = (message) => {
            valid = false;
            console.warn(`Overworld structure "${key}": ${message}`);
        };

        if (typeof structure.slotWidth === 'number' && Number.isFinite(structure.slotWidth))
            widthSum += structure.slotWidth;

        if (typeof structure.id !== 'string' || structure.id !== key)
            problem('id must be a string equal to its key.');
        if (typeof structure.slotWidth !== 'number' || !Number.isFinite(structure.slotWidth) || structure.slotWidth <= 0)
            problem('slotWidth must be a positive number.');
        if (typeof structure.image !== 'string' || structure.image === '')
            problem('image must be a non-empty string.');

        const stageMaxValid = Number.isInteger(structure.stageMax) && structure.stageMax >= 0;
        if (!stageMaxValid)
            problem('stageMax must be a non-negative integer.');

        if (stageMaxValid) {
            if (!Array.isArray(structure.upgradeCosts) || structure.upgradeCosts.length !== structure.stageMax) {
                problem('upgradeCosts must be an array with one entry per stage.');
            } else {
                structure.upgradeCosts.forEach((costs, index) => {
                    if (!Array.isArray(costs)) {
                        problem(`upgradeCosts[${index}] must be an array.`);
                        return;
                    }
                    costs.forEach((cost) => {
                        if (!cost || typeof cost.resource !== 'string' ||
                            !Object.prototype.hasOwnProperty.call(Resources, cost.resource) ||
                            typeof cost.value !== 'number' || !Number.isFinite(cost.value) || cost.value === 0)
                            problem(`upgradeCosts[${index}] has an unknown resource or an invalid value.`);
                    });
                });
            }

            if (!Array.isArray(structure.upgradeDurations) || structure.upgradeDurations.length !== structure.stageMax) {
                problem('upgradeDurations must be an array with one entry per stage.');
            } else {
                structure.upgradeDurations.forEach((duration, index) => {
                    if (typeof duration !== 'number' || !Number.isFinite(duration) || duration < 0)
                        problem(`upgradeDurations[${index}] must be a non-negative number of seconds.`);
                });
            }

            /* A non-upgradeable structure (stageMax 0) needs no stage images, but
               extras are harmless because stage 0 always uses `image`. */
            if (!Array.isArray(structure.stageImages) || structure.stageImages.length < structure.stageMax) {
                problem('stageImages must have at least one entry per stage.');
            } else {
                structure.stageImages.forEach((image, index) => {
                    if (typeof image !== 'string' || image === '')
                        problem(`stageImages[${index}] must be a non-empty string.`);
                });
            }

            if (!Array.isArray(structure.stageNames) || structure.stageNames.length !== structure.stageMax + 1) {
                problem('stageNames must be an array with one entry per stage, including stage 0.');
            } else {
                structure.stageNames.forEach((name, index) => {
                    if (typeof name !== 'string' || name === '')
                        problem(`stageNames[${index}] must be a non-empty string.`);
                });
            }

            if (!Array.isArray(structure.stageActions) || structure.stageActions.length !== structure.stageMax) {
                problem('stageActions must be an array with one entry per upgrade.');
            } else {
                structure.stageActions.forEach((action, index) => {
                    if (typeof action !== 'string' || action === '')
                        problem(`stageActions[${index}] must be a non-empty string.`);
                });
            }

            if (!Array.isArray(structure.stageDescription) || structure.stageDescription.length !== structure.stageMax) {
                problem('stageDescription must be an array with one entry per upgrade.');
            } else {
                structure.stageDescription.forEach((description, index) => {
                    if (typeof description !== 'string' || description === '')
                        problem(`stageDescription[${index}] must be a non-empty string.`);
                });
            }

            if (structure.stageInnovations !== undefined) {
                if (!Array.isArray(structure.stageInnovations) || structure.stageInnovations.length !== structure.stageMax) {
                    problem('stageInnovations must be an array with one entry per upgrade when present.');
                } else {
                    structure.stageInnovations.forEach((entry, index) => {
                        const innovationIds = Array.isArray(entry)
                            ? entry
                            : (typeof entry === 'string' && entry !== '') ? [entry] : [];
                        if (entry !== undefined && entry !== null && entry !== '' &&
                            !Array.isArray(entry) && typeof entry !== 'string') {
                            problem(`stageInnovations[${index}] must be an innovation id, an array of ids, or empty.`);
                            return;
                        }
                        innovationIds.forEach((innovationId) => {
                            if (typeof innovationId !== 'string' || !Object.prototype.hasOwnProperty.call(Innovations, innovationId))
                                problem(`stageInnovations[${index}] references unknown innovation "${innovationId}".`);
                        });
                    });
                }
            }

            if (structure.stageUnlockedFeatures !== undefined) {
                if (!Array.isArray(structure.stageUnlockedFeatures) || structure.stageUnlockedFeatures.length !== structure.stageMax) {
                    problem('stageUnlockedFeatures must be an array with one entry per upgrade when present.');
                } else {
                    structure.stageUnlockedFeatures.forEach((entry, index) => {
                        const featureIds = Array.isArray(entry)
                            ? entry
                            : (typeof entry === 'string' && entry !== '') ? [entry] : [];
                        if (entry !== undefined && entry !== null && entry !== '' &&
                            !Array.isArray(entry) && typeof entry !== 'string') {
                            problem(`stageUnlockedFeatures[${index}] must be a feature id, an array of ids, or empty.`);
                            return;
                        }
                        featureIds.forEach((featureId) => {
                            if (typeof featureId !== 'string' || featureId === '')
                                problem(`stageUnlockedFeatures[${index}] contains an invalid feature id.`);
                        });
                    });
                }
            }

            if (structure.stageRequirements !== undefined) {
                if (!Array.isArray(structure.stageRequirements) || structure.stageRequirements.length !== structure.stageMax) {
                    problem('stageRequirements must be an array with one entry per upgrade when present.');
                } else {
                    structure.stageRequirements.forEach((entry, index) => {
                        if (entry === null || entry === undefined)
                            return;
                        if (typeof entry !== 'object' || Array.isArray(entry)) {
                            problem(`stageRequirements[${index}] must be an object or null.`);
                            return;
                        }
                        const requirements = entry;
                        if (requirements.requiredPersons !== undefined && (!Number.isInteger(requirements.requiredPersons) || requirements.requiredPersons < 0))
                            problem(`stageRequirements[${index}].requiredPersons must be a non-negative integer.`);
                        if (requirements.requiredInnovations !== undefined && (!Number.isInteger(requirements.requiredInnovations) || requirements.requiredInnovations < 0))
                            problem(`stageRequirements[${index}].requiredInnovations must be a non-negative integer.`);
                        if (requirements.requiredStructures !== undefined) {
                            if (!Array.isArray(requirements.requiredStructures)) {
                                problem(`stageRequirements[${index}].requiredStructures must be an array.`);
                            } else {
                                requirements.requiredStructures.forEach((requirement, requirementIndex) => {
                                    const requiredId = requiredStructureId(requirement);
                                    const requiredStage = requiredStructureStage(requirement);
                                    if (!requiredId)
                                        problem(`stageRequirements[${index}].requiredStructures[${requirementIndex}] needs a structureId.`);
                                    else if (requiredId === key)
                                        problem(`stageRequirements[${index}].requiredStructures[${requirementIndex}] cannot require the structure itself.`);
                                    else if (!Object.prototype.hasOwnProperty.call(structures, requiredId))
                                        problem(`stageRequirements[${index}].requiredStructures[${requirementIndex}] references unknown structure "${requiredId}".`);
                                    if (requiredStage === null || requiredStage < 0)
                                        problem(`stageRequirements[${index}].requiredStructures[${requirementIndex}].stage must be a non-negative integer.`);
                                    else {
                                        const requiredStructure = structures[requiredId];
                                        if (requiredStructure && Number.isInteger(requiredStructure.stageMax) && requiredStage > requiredStructure.stageMax)
                                            problem(`stageRequirements[${index}].requiredStructures[${requirementIndex}].stage exceeds the stageMax of "${requiredId}".`);
                                    }
                                });
                            }
                        }
                        if (requirements.requiredBuildings !== undefined) {
                            if (!Array.isArray(requirements.requiredBuildings)) {
                                problem(`stageRequirements[${index}].requiredBuildings must be an array.`);
                            } else {
                                requirements.requiredBuildings.forEach((buildingId, requirementIndex) => {
                                    if (typeof buildingId !== 'string' || !Object.prototype.hasOwnProperty.call(PrefabBuildings, buildingId))
                                        problem(`stageRequirements[${index}].requiredBuildings[${requirementIndex}] references unknown building "${buildingId}".`);
                                });
                            }
                        }
                        for (const innovationId of getRequirementStringList(requirements.requiredInnovationIds)) {
                            if (!Innovations?.[innovationId])
                                problem(`stageRequirements[${index}].requiredInnovationIds references unknown innovation "${innovationId}".`);
                        }
                        if (requirements.requiredInnovationIds !== undefined
                            && getRequirementStringList(requirements.requiredInnovationIds).length === 0
                            && !Array.isArray(requirements.requiredInnovationIds)
                            && typeof requirements.requiredInnovationIds !== 'string')
                            problem(`stageRequirements[${index}].requiredInnovationIds must be an innovation id or an array of ids.`);
                        if (requirements.requiredFeatures !== undefined
                            && getRequirementStringList(requirements.requiredFeatures).length === 0
                            && !Array.isArray(requirements.requiredFeatures)
                            && typeof requirements.requiredFeatures !== 'string')
                            problem(`stageRequirements[${index}].requiredFeatures must be a feature id or an array of ids.`);
                    });
                }
            }

            if (structure.ui !== undefined && structure.ui !== null && structure.ui !== '' &&
                !VALID_UI.includes(structure.ui))
                problem(`ui must be one of ${VALID_UI.join(', ')} when present.`);
        }

        if (!valid) {
            invalidStructureIds.add(key);
            continue;
        }

        if (validBySlot.has(structure.slot)) {
            invalidStructureIds.add(key);
            console.warn(`Overworld structure "${key}": slot "${structure.slot}" is already used by "${validBySlot.get(structure.slot)}"; skipping.`);
            continue;
        }
        validBySlot.set(structure.slot, key);
    }

    if (widthSum !== 3360)
        console.warn(`Overworld structures: slot widths total ${widthSum}px, expected 3360px.`);
}

export function getOrderedStructures() {
    return Object.entries(PrefabOverworldStructures || {})
        .filter(([id, structure]) => !invalidStructureIds.has(id) && structure && typeof structure.slot === 'string')
        .map(([, structure]) => structure)
        .sort((a, b) => a.slot.localeCompare(b.slot));
}

export function stageLabel(structure, stageCurrent) {
    return t('game.overworld.stageLabel', {current: stageCurrent + 1, total: structure.stageMax + 1});
}

export function getStageName(structure, stage) {
    return structure.stageNames?.[stage] ?? '';
}

export function getUpgradeInProgress(structureId) {
    const record = OverworldStructureUpgrades?.[structureId];
    return record && typeof record === 'object' ? record : null;
}

export function isUpgradeInProgress(structureId) {
    return getUpgradeInProgress(structureId) !== null;
}

export function isStructureRequirementMet(requirement) {
    const structureId = requiredStructureId(requirement);
    const requiredStage = requiredStructureStage(requirement);
    if (!structureId || requiredStage === null || !PrefabOverworldStructures?.[structureId])
        return false;
    return getStage(structureId) >= requiredStage;
}

export function isBuildingRequirementMet(buildingId) {
    if (!PrefabBuildings?.[buildingId])
        return false;
    return Object.values(Buildings || {}).some(building =>
        building?.prefabId === buildingId
        && !building.inConstruction
        && !building.partOfLargerBuilding
    );
}

export function isRequirementMet(structure) {
    return isStageRequirementMet(structure, 0);
}

// A stageRequirements entry describes what is needed to reach the next stage.
export function getStageRequirements(structure, stage) {
    const raw = Array.isArray(structure?.stageRequirements) ? structure.stageRequirements[stage] : undefined;
    return raw && typeof raw === 'object' ? raw : {};
}

function getRequirementStructureList(requirements) {
    return Array.isArray(requirements?.requiredStructures) ? requirements.requiredStructures : [];
}

function getRequirementBuildingList(requirements) {
    return Array.isArray(requirements?.requiredBuildings) ? requirements.requiredBuildings : [];
}

function getRequirementStringList(value) {
    if (Array.isArray(value))
        return value.filter(item => typeof item === 'string' && item !== '');
    return typeof value === 'string' && value !== '' ? [value] : [];
}

export function isStageRequirementMet(structure, stage) {
    const requirements = getStageRequirements(structure, stage);

    const requiredPersons = Number(requirements.requiredPersons) || 0;
    if (requiredPersons > 0) {
        const value = CurrentResources?.bedsUsage;
        if (!Number.isFinite(value) || value < requiredPersons)
            return false;
    }

    if (!getRequirementStructureList(requirements).every(isStructureRequirementMet))
        return false;

    if (!getRequirementBuildingList(requirements).every(isBuildingRequirementMet))
        return false;

    const requiredInnovations = Number(requirements.requiredInnovations) || 0;
    if (requiredInnovations > 0 && (UnlockedInnovations?.length || 0) < requiredInnovations)
        return false;

    const requiredInnovationIds = getRequirementStringList(requirements.requiredInnovationIds);
    if (!requiredInnovationIds.every(innovationId => UnlockedInnovations?.includes(innovationId)))
        return false;

    const requiredFeatures = getRequirementStringList(requirements.requiredFeatures);
    if (!requiredFeatures.every(featureId => UnlockedFeatures?.includes(featureId)))
        return false;

    return true;
}

export function getStageRequirementSummary(structure, stage) {
    const requirements = getStageRequirements(structure, stage);
    const parts = [];

    const requiredPersons = Number(requirements.requiredPersons) || 0;
    if (requiredPersons > 0)
        parts.push(t('game.overworld.requirements.subjects', {count: requiredPersons}));

    for (const requirement of getRequirementStructureList(requirements)) {
        const structureId = requiredStructureId(requirement);
        const requiredStage = requiredStructureStage(requirement);
        if (!structureId || requiredStage === null)
            continue;
        const requiredStructure = PrefabOverworldStructures?.[structureId];
        const name = requiredStructure ? getStageName(requiredStructure, requiredStage) : structureId;
        parts.push(t('game.overworld.requirements.structureAtStage', {name, stage: requiredStage + 1}));
    }

    for (const buildingId of getRequirementBuildingList(requirements))
        parts.push(PrefabBuildings?.[buildingId]?.name || buildingId);

    const requiredInnovations = Number(requirements.requiredInnovations) || 0;
    if (requiredInnovations > 0)
        parts.push(t('game.overworld.requirements.innovations', {count: requiredInnovations}));

    const requiredInnovationIds = getRequirementStringList(requirements.requiredInnovationIds);
    for (const innovationId of requiredInnovationIds)
        parts.push(Innovations?.[innovationId]?.name || innovationId);

    const requiredFeatures = getRequirementStringList(requirements.requiredFeatures);
    for (const featureId of requiredFeatures)
        parts.push(featureId);

    return parts.join(t('game.overworld.requirements.and'));
}

export function getRequirementSummary(structure) {
    return getStageRequirementSummary(structure, 0);
}

export function getOverworldStructureNextImage(structureId, useStatic = false) {
    const structure = PrefabOverworldStructures[structureId];
    if (!structure)
        return TRANSPARENT_IMAGE_NAME;

    const stage = getStage(structureId);
    if (stage >= structure.stageMax)
        return getOverworldStructureImage(structureId, useStatic);

    const path = structure.stageImages?.[stage];
    const resolved = (typeof path === 'string' && path !== '') ? path : structure.image;
    return useStatic ? toStaticImageName(resolved) : resolved;
}

function requirementTooltipHtml(structure, stage) {
    const requirements = [];
    const stageRequirements = getStageRequirements(structure, stage);

    const requiredPersons = Number(stageRequirements.requiredPersons) || 0;
    if (requiredPersons > 0)
        requirements.push(t('game.overworld.requirements.requiresSubjects', {count: requiredPersons, icon: resourceIcon(Resources.bedsUsage, requiredPersons, false)}));

    for (const requirement of getRequirementStructureList(stageRequirements)) {
        const structureId = requiredStructureId(requirement);
        const requiredStage = requiredStructureStage(requirement);
        if (!structureId || requiredStage === null)
            continue;
        const requiredStructure = PrefabOverworldStructures?.[structureId];
        const name = requiredStructure ? getStageName(requiredStructure, requiredStage) : structureId;
        requirements.push(t('game.overworld.requirements.requiresStructure', {name, stage: requiredStage + 1}));
    }

    for (const buildingId of getRequirementBuildingList(stageRequirements))
        requirements.push(t('ui.general.requires', {name: PrefabBuildings?.[buildingId]?.name || buildingId}));

    const requiredInnovations = Number(stageRequirements.requiredInnovations) || 0;
    if (requiredInnovations > 0)
        requirements.push(t('game.overworld.requirements.requiresInnovations', {count: requiredInnovations}));

    for (const innovationId of getRequirementStringList(stageRequirements.requiredInnovationIds))
        requirements.push(t('ui.general.requires', {name: Innovations?.[innovationId]?.name || innovationId}));

    for (const featureId of getRequirementStringList(stageRequirements.requiredFeatures))
        requirements.push(t('ui.general.requires', {name: featureId}));

    return requirements.join('<br>');
}

function tooltipText(structure, stageCurrent) {
    if (stageCurrent >= structure.stageMax && structure.maxedTooltip)
        return structure.maxedTooltip;

    let text = t('game.overworld.tooltipTitle', {name: getStageName(structure, stageCurrent), stage: stageLabel(structure, stageCurrent)});
    const requirements = requirementTooltipHtml(structure, stageCurrent);
    if (requirements)
        text += `<br>${requirements}`;
    return text;
}

function canClaimRuins(structure, stage) {
    return structure.stageMax > 0
        && stage === 0
        && isRequirementMet(structure)
        && !isUpgradeInProgress(structure.id);
}

function isStructureActionable(structure, stage) {
    return canClaimRuins(structure, stage) || canUpgradeStructure(structure.id);
}

// Action labels are hints, not controls: the structure stays clickable.
// They only appear once the tutorial has introduced the overworld, so they cannot irritate a new player during onboarding.
// Alternatively, if the tutorial is ignored, as a fallback: Camp was built.
const ACTION_LABEL_TUTORIAL_STAGE = 2;
function areActionLabelsVisible() {
    return CurrentTutorialStage >= ACTION_LABEL_TUTORIAL_STAGE || OverworldStructures['overworld-structure-camp'] >= 2;
}

function getPendingPersonCount() {
    return Object.values(Persons).filter(person => person.assignment === 'pending').length;
}

function actionableLabelMarkup(structure, stage) {
    const waiting = structure.id === 'overworld-structure-gate' ? getPendingPersonCount() : 0;
    const visible = waiting > 0 || (areActionLabelsVisible() && isStructureActionable(structure, stage));
    const label = waiting > 0 ? t('game.overworld.pendingPersons', {count: waiting}) : (structure.stageActions?.[stage] ?? t('game.overworld.claimResources'));
    return `<span class="overworld-structure-action-label${visible ? ' visible' : ''}">` +
        `<span class="overworld-structure-actionable-text">${label}</span>` +
        `<span class="overworld-structure-actionable-arrow"></span>` +
        `</span>`;
}

function createStructureImageMarkup(structure) {
    const imageName = getOverworldStructureImage(structure.id, !Ticking);
    return createImage(
        imageName,
        'overworld-structure-image',
        'alt="" draggable="false"',
        {spriteElement: 'span'}
    );
}

function escapeAttribute(value) {
    return String(value).replace(/[&<>"]/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'}[c]));
}

function createStructureMarkup(structure) {
    const stage = getStage(structure.id);
    const name = getStageName(structure, stage);
    const imageName = getOverworldStructureImage(structure.id, !Ticking);
    const tooltip = ` data-tooltip="${escapeAttribute(tooltipText(structure, stage))}"`;
    const shortcutId = structureShortcutId(structure, stage);
    const hint = shortcutId ? ` data-input-hints="${shortcutId}"` : '';
    const shared = `class="overworld-structure" data-structure-id="${structure.id}" ` +
        `data-stage="${stage}" data-stage-max="${structure.stageMax}"${tooltip}${hint} ` +
        `data-name="${name}" ` +
        `style="width:${Number(structure.slotWidth)}px;--structure-image:url('../${imageName}')"`;    const image = createStructureImageMarkup(structure);
    const nameMarkup = `<span class="overworld-structure-name">${name}</span>`;
    const indicator = actionableLabelMarkup(structure, stage);
    const timer = `<span class="overworld-structure-timer"><span class="overworld-structure-hourglass-counter"></span></span>`;

    if (structure.stageMax === 0)
        return `<div ${shared} data-reserved="true">${image}${nameMarkup}${indicator}${timer}</div>`;

    return `<button ${shared}>${image}${nameMarkup}${indicator}${timer}</button>`;
}

function findStructureElement(container, structureId) {
    for (const child of container.children) {
        if (child.dataset.structureId === structureId)
            return child;
    }
    return null;
}

function updateActionLabel(element, structure, stage) {
    const indicator = element.querySelector('.overworld-structure-action-label');
    if (!indicator)
        return;

    const waiting = structure.id === 'overworld-structure-gate' ? getPendingPersonCount() : 0;
    indicator.classList.toggle('visible', waiting > 0 || (areActionLabelsVisible() && isStructureActionable(structure, stage)));
    const label = indicator.querySelector('.overworld-structure-actionable-text');
    if (label)
        label.textContent = decodeGameDataText(waiting > 0 ? t('game.overworld.pendingPersons', {count: waiting}) : (structure.stageActions?.[stage] ?? t('game.overworld.claimResources')));
}

function updateStructureElement(element, structure) {
    const stage = getStage(structure.id);
    const name = decodeGameDataText(getStageName(structure, stage));
    element.dataset.stage = String(stage);
    element.dataset.stageMax = String(structure.stageMax);
    element.dataset.name = name;
    element.setAttribute('data-tooltip', tooltipText(structure, stage));

    const shortcutId = structureShortcutId(structure, stage);
    if (shortcutId)
        element.setAttribute('data-input-hints', shortcutId);
    else
        element.removeAttribute('data-input-hints');

    const nameElement = element.querySelector('.overworld-structure-name');
    if (nameElement)
        nameElement.textContent = name;

    updateActionLabel(element, structure, stage);

    const imageName = getOverworldStructureImage(structure.id, !Ticking);
    const existingImage = element.querySelector('.overworld-structure-image');
    if (!existingImage)
        return;

    if (existingImage.tagName === 'IMG') {
        existingImage.setAttribute('src', imageName);
    } else {
        existingImage.outerHTML = createStructureImageMarkup(structure);
    }
}

function destroyUpgradeTimer(structureId) {
    const hourglass = upgradeTimers.get(structureId);
    if (!hourglass)
        return;
    hourglass.destroy();
    upgradeTimers.delete(structureId);
    updateUpgradeTimerCounter(structureId, null);
}

function updateUpgradeTimerCounter(structureId, record) {
    const container = document.getElementById('overworld-foreground');
    if (!container)
        return;
    const element = findStructureElement(container, structureId);
    const counter = element?.querySelector('.overworld-structure-hourglass-counter');
    if (!counter)
        return;

    const remaining = record
        ? Math.max(0, (Number(record.duration) || 0) - (Number(record.timeProgress) || 0))
        : 0;
    const minutes = Math.ceil(remaining / 60);
    counter.textContent = minutes > 0 ? minutes + '×' : '';
}

function destroyAllUpgradeTimers() {
    for (const structureId of [...upgradeTimers.keys()])
        destroyUpgradeTimer(structureId);
}

function syncUpgradeTimers() {
    const container = document.getElementById('overworld-foreground');
    if (!container)
        return;

    const active = new Set(Object.keys(OverworldStructureUpgrades || {}));
    for (const structureId of [...upgradeTimers.keys()]) {
        if (!active.has(structureId))
            destroyUpgradeTimer(structureId);
    }

    for (const structureId of active) {
        if (upgradeTimers.has(structureId))
            continue;

        const record = getUpgradeInProgress(structureId);
        const element = findStructureElement(container, structureId);
        if (!record || !element)
            continue;

        const mount = element.querySelector('.overworld-structure-timer');
        if (!mount)
            continue;

        const hourglass = new UIHourglass({
            progress: Math.max(0, Number(record.timeProgress) || 0),
            duration: Math.max(1, Number(record.duration) || 1),
            sandAmount: 60,
            flippable: true,
            sandColor: '#42b2bd',
            frameSrc: '/images/hourglass.png'
        });
        hourglass.mount(mount);
        upgradeTimers.set(structureId, hourglass);
        updateUpgradeTimerCounter(structureId, record);
    }
}

function nextStageRequiresResource(structure, resourceId) {
    const stage = getStage(structure.id);
    if (stage >= structure.stageMax)
        return false;
    const costs = structure.upgradeCosts?.[stage];
    return Array.isArray(costs) && costs.some(cost => cost.resource === resourceId);
}

export function renderOverworldStructures(structureId = null, resourceId = null) {
    const container = document.getElementById('overworld-foreground');
    if (!container)
        return;

    const structures = getOrderedStructures();
    const signature = structures.map(structure => `${structure.id}:${structure.stageMax}`).join('|');

    if (signature !== lastRenderedSignature || container.children.length !== structures.length) {
        destroyAllUpgradeTimers();
        container.innerHTML = structures.map(createStructureMarkup).join('');
        lastRenderedSignature = signature;
        syncUpgradeTimers();
        return;
    }

    if (structureId !== null) {
        const structure = PrefabOverworldStructures[structureId];
        if (!structure)
            return;
        const element = findStructureElement(container, structureId);
        if (element)
            updateStructureElement(element, structure);
        syncUpgradeTimers();
        return;
    }

    for (const structure of structures) {
        if (resourceId !== null && !nextStageRequiresResource(structure, resourceId))
            continue;
        const element = findStructureElement(container, structure.id);
        if (!element)
            continue;
        if (resourceId !== null)
            updateActionLabel(element, structure, getStage(structure.id));
        else
            updateStructureElement(element, structure);
    }
    syncUpgradeTimers();
}

export function canUpgradeStructure(structureId) {
    const structure = PrefabOverworldStructures[structureId];
    if (!structure)
        return false;
    if (structure.stageMax <= 0)
        return false;
    if (isUpgradeInProgress(structureId))
        return false;

    const stage = getStage(structureId);
    if (stage >= structure.stageMax)
        return false;
    if (!isStageRequirementMet(structure, stage))
        return false;
    if (!Array.isArray(structure.upgradeCosts) || stage < 0 || stage >= structure.upgradeCosts.length)
        return false;

    const costs = structure.upgradeCosts[stage];
    if (!Array.isArray(costs))
        return false;

    return costs.every(cost => isThereEnoughOfResource(cost.resource, cost.value));
}

function spawnStructurePlacementEffect(structureId) {
    const container = document.getElementById('overworld-foreground');
    if (!container)
        return;
    const element = container.querySelector(`[data-structure-id="${structureId}"]`);
    if (element)
        placementEffectForElement(element, true);
}

function finishUpgrade(structureId, targetStage) {
    const structure = PrefabOverworldStructures[structureId];
    delete OverworldStructureUpgrades[structureId];
    destroyUpgradeTimer(structureId);

    if (!structure) {
        renderOverworldStructures();
        return;
    }

    setStage(structureId, targetStage);
    renderOverworldStructures();
    spawnStructurePlacementEffect(structureId);

    for (const innovationId of getStageInnovationIds(structure, targetStage - 1)) {
        document.dispatchEvent(new CustomEvent('OnOverworldStructureInnovationUnlocked', {
            detail: {structureId, innovationId, stageCurrent: targetStage}
        }));
    }

    for (const featureId of getStageUnlockedFeatureIds(structure, targetStage - 1)) {
        if (UnlockedFeatures.includes(featureId))
            continue;
        UnlockedFeatures.push(featureId);
        document.dispatchEvent(new CustomEvent('OnNewUnlockedFeature', {detail: {featureId}}));
    }

    document.dispatchEvent(new CustomEvent('OnOverworldStructureStateChanged', {
        detail: {structureId, stageCurrent: getStage(structureId), stageMax: structure.stageMax}
    }));
}

export function upgradeStructure(structureId, fromStage) {
    if (Number.isInteger(fromStage) && getStage(structureId) !== fromStage)
        return false;
    if (!canUpgradeStructure(structureId))
        return false;

    const structure = PrefabOverworldStructures[structureId];
    const stage = getStage(structureId);
    for (const cost of structure.upgradeCosts[stage])
        removeResource(cost.resource, cost.value);

    const duration = Number(structure.upgradeDurations?.[stage]) || 0;
    if (duration <= 0) {
        finishUpgrade(structureId, stage + 1);
        return true;
    }

    OverworldStructureUpgrades[structureId] = {
        targetStage: stage + 1,
        timeProgress: 0,
        duration
    };

    renderOverworldStructures(structureId);
    document.dispatchEvent(new CustomEvent('OnOverworldStructureStateChanged', {
        detail: {structureId, stageCurrent: stage, stageMax: structure.stageMax, upgradeStarted: true}
    }));
    return true;
}

function progressAllUpgrades(steps) {
    const records = Object.entries(OverworldStructureUpgrades || {});
    if (records.length === 0)
        return;

    for (const [structureId, record] of records) {
        if (!record || typeof record !== 'object')
            continue;

        record.timeProgress = (Number(record.timeProgress) || 0) + steps;
        const duration = Number(record.duration) || 0;
        if (record.timeProgress >= duration)
            finishUpgrade(structureId, Number(record.targetStage));
    }

    for (const structureId of upgradeTimers.keys()) {
        const record = getUpgradeInProgress(structureId);
        if (record)
            updateUpgradeTimerCounter(structureId, record);
    }
}

document.addEventListener('OnTick', () => progressAllUpgrades(1));
document.addEventListener('OnTickFastForward', (event) => progressAllUpgrades(Number(event.detail?.seconds) || 0));

document.addEventListener('OnBaseDataLoaded', validateOverworldStructures, {once: true});



function hasDedicatedUi(structure) {
    return structure.ui === 'adventures' || structure.ui === 'progress' || structure.ui === 'castle-namer' || structure.ui === 'pending-persons';
}

// Hotkeys 1-3 open the dedicated UI of the three main overworld structures.
const STRUCTURE_SHORTCUTS = {
    'overworld-structure-gate': 'gatehouse',
    'overworld-structure-camp': 'camp',
    'overworld-structure-archive': 'archive'
};

// The hint only appears once the structure reached its named stage, so the
// tooltip label and the hotkey agree on what the key opens.
function structureShortcutId(structure, stage) {
    if (!STRUCTURE_SHORTCUTS[structure.id] || !hasDedicatedUi(structure))
        return null;
    return stage >= dedicatedUiStage(structure) ? STRUCTURE_SHORTCUTS[structure.id] : null;
}

// A dedicated UI opens from the fixed stage index, or from the final stage for a structure that has fewer stages than that.
// Stages 0 and 1 are generally ruins and the construction site, but in the case of castle-namer there are no ruins and stageMax is 1.
const DEDICATED_UI_STAGE = 2;
function dedicatedUiStage(structure) {
    return Math.min(DEDICATED_UI_STAGE, structure.stageMax);
}

document.addEventListener('OnOverworldStructureClicked', (event) => {
    const structure = PrefabOverworldStructures[event.detail.structureId];
    if (!structure || structure.stageMax <= 0)
        return;

    const stage = getStage(structure.id);
    if (stage >= structure.stageMax && !hasDedicatedUi(structure))
        return;

    const ui = hasDedicatedUi(structure) && stage >= dedicatedUiStage(structure) ? structure.ui : 'structure';

    document.dispatchEvent(new CustomEvent('OnOverworldStructureUiRequested', {
        detail: {structureId: structure.id, ui}
    }));
});

// Hotkeys 1-3 act like clicking the structure in the overworld.
document.addEventListener('keydown', (event) => {
    if (event.ctrlKey || event.metaKey || event.altKey)
        return;

    const activeElement = document.activeElement;
    if (activeElement
        && (activeElement.tagName === 'INPUT' || activeElement.tagName === 'TEXTAREA' || activeElement.isContentEditable))
        return;

    for (const [structureId, shortcutId] of Object.entries(STRUCTURE_SHORTCUTS)) {
        if (!eventMatchesShortcut(event, shortcutId))
            continue;

        event.preventDefault();
        document.dispatchEvent(new CustomEvent('OnOverworldStructureClicked', {
            detail: {structureId}
        }));
        return;
    }
});

document.addEventListener('OnOverworldStructureUpgradeRequested', (event) => {
    upgradeStructure(event.detail.structureId, event.detail.fromStage);
});

document.addEventListener('OnGameLoaded', () => {
    renderOverworldStructures();
    for (const structure of getOrderedStructures()) {
        document.dispatchEvent(new CustomEvent('OnOverworldStructureStateChanged', {
            detail: {structureId: structure.id, stageCurrent: getStage(structure.id), stageMax: structure.stageMax}
        }));
    }
});

/* The claim requirement reads the population, which changes as resources update. */
document.addEventListener('OnResourceChanged', (event) => {
    const resourceId = event.detail?.resourceId;
    if (resourceId === 'bedsUsage') {
        renderOverworldStructures();
        return;
    }
    renderOverworldStructures(null, resourceId ?? null);
});

document.addEventListener('OnTogglePause', () => renderOverworldStructures());
document.addEventListener('OnTutorialStageChanged', () => renderOverworldStructures());
document.addEventListener('OnPersonPendingChanged', () => renderOverworldStructures());

document.addEventListener('OnGameStart', () => {
    const container = document.getElementById('overworld-foreground');
    if (!container)
        return;

    container.addEventListener('mousedown', (event) => {
        downPoint = {x: event.clientX, y: event.clientY};
    });

    container.addEventListener('touchstart', (event) => {
        const touch = event.touches[0];
        if (touch)
            downPoint = {x: touch.clientX, y: touch.clientY};
    }, {passive: true});

    container.addEventListener('click', (event) => {
        const target = event.target.closest('.overworld-structure');
        if (!target || !target.dataset.structureId || target.dataset.reserved) {
            downPoint = null;
            return;
        }

        // A camera pan does not move the DOM, so the click still lands on the structure.
        // The distance between down and click is what discards it.
        const wasDrag = downPoint &&
            (Math.abs(event.clientX - downPoint.x) > DRAG_THRESHOLD_PX ||
             Math.abs(event.clientY - downPoint.y) > DRAG_THRESHOLD_PX);
        downPoint = null;
        if (wasDrag)
            return;

        document.dispatchEvent(new CustomEvent('OnOverworldStructureClicked', {
            detail: {structureId: target.dataset.structureId}
        }));
    });
}, {once: true});
