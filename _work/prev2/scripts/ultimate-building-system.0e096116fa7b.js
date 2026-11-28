import {Buildings, UnlockedFeatures, UnlockedInnovations} from './state.db96310d5d48.js';
import {Innovations, UltimateBuilding} from './_game-data.edf2159c5424.js';
import {getStage} from './overworld-structures-system.9917b8ca5b05.js';
import {isThereEnoughMoney, isThereEnoughOfResource, removeResource} from './resource-system.877ce7ae0dc5.js';
import {addInnovation} from './innovations-system.9991842193c5.js';
import {getTrackerValue} from './tracking-system.242d0eeff262.js';

const FEATURE_ID = 'ultimate-building-innovations';
export const ULTIMATE_ARCHIVE_STRUCTURE_ID = 'overworld-structure-archive';
export const ULTIMATE_MIN_STAGE = 4;

export function isUltimateFeatureUnlocked() {
    if (UnlockedFeatures.includes(FEATURE_ID))
        return true;
    // Fallback for a save that reached the final Archive stage before the
    // feature flag was introduced.
    return getStage(ULTIMATE_ARCHIVE_STRUCTURE_ID) >= ULTIMATE_MIN_STAGE;
}

export function getUltimateBuildingEntry(buildingId) {
    return UltimateBuilding[buildingId] || null;
}

export function getUltimateCondition(buildingId) {
    return getUltimateBuildingEntry(buildingId)?.condition || null;
}

export function getUltimateConditionProgress(buildingId) {
    const condition = getUltimateCondition(buildingId);
    if (!condition)
        return {current: 0, amount: 0, met: false};
    const current = getTrackerValue(condition.tracker, condition.target);
    return {
        current,
        amount: condition.amount,
        met: current >= condition.amount
    };
}

export function isUltimateConditionMet(buildingId) {
    return getUltimateConditionProgress(buildingId).met;
}

export function getUltimateInnovationId(buildingId) {
    return getUltimateBuildingEntry(buildingId)?.innovationId || null;
}

export function isUltimateInnovationUnlocked(buildingId) {
    const innovationId = getUltimateInnovationId(buildingId);
    return innovationId !== null && UnlockedInnovations.includes(innovationId);
}

// The innovation data never changes at runtime, so the required list for a
// building is computed once and reused.
const requiredInnovationsCache = new Map();

// Every regular innovation that affects this building must be unlocked before its
// ultimate upgrade can be bought. The ultimate innovation itself is excluded.
export function getUltimateRequiredInnovations(buildingId) {
    const cached = requiredInnovationsCache.get(buildingId);
    if (cached)
        return cached;

    const required = Object.entries(Innovations)
        .filter(([, innovation]) => innovation.source !== 'ultimate-building'
            && Array.isArray(innovation.affectedBuildings)
            && innovation.affectedBuildings.includes(buildingId))
        .map(([innovationId]) => innovationId);
    requiredInnovationsCache.set(buildingId, required);
    return required;
}

export function areUltimateRequiredInnovationsUnlocked(buildingId) {
    return getUltimateRequiredInnovations(buildingId)
        .every((innovationId) => UnlockedInnovations.includes(innovationId));
}

export function getUltimateCost(buildingId) {
    return getUltimateBuildingEntry(buildingId)?.cost || [];
}

export function canPurchaseUltimateInnovation(buildingId) {
    if (!isUltimateFeatureUnlocked())
        return false;
    const entry = getUltimateBuildingEntry(buildingId);
    if (!entry || !Innovations[entry.innovationId])
        return false;
    if (isUltimateInnovationUnlocked(buildingId))
        return false;
    if (!isUltimateConditionMet(buildingId))
        return false;
    if (!areUltimateRequiredInnovationsUnlocked(buildingId))
        return false;
    return getUltimateCost(buildingId).every(({resource, value}) => isThereEnoughOfResource(resource, value));
}

function markBuildingElements(buildingId) {
    for (const building of Object.values(Buildings)) {
        if (!building || building.prefabId !== buildingId || building.partOfLargerBuilding)
            continue;
        if (building.Element)
            building.Element.dataset.ultimateInnovation = '';
    }
}

// The green contour is driven by the tile's data attribute, which a normal
// tile rebuild (setTile/updateElementClasses) writes. Purchasing is not the only
// way an innovation can be added, so mark the affected tiles for every
// ultimate innovation instead of relying on the tile being rebuilt.
document.addEventListener('OnInnovationAdded', function(event) {
    const innovation = Innovations[event.detail?.id];
    if (innovation?.source !== 'ultimate-building')
        return;
    for (const buildingId of innovation.affectedBuildings || [])
        markBuildingElements(buildingId);
});

const MONEY_IN_DENAR = {'money-denar': 1, 'money-albus': 8, 'money-florin': 240};

function spendCost({resource, value}) {
    // Money is always removed in denar; balanceMoney() re-splits the rest into
    // the largest coins afterwards.
    const denar = MONEY_IN_DENAR[resource];
    if (denar !== undefined) {
        if (isThereEnoughMoney(0, 0, value * denar))
            removeResource('money-denar', value * denar);
        return;
    }
    removeResource(resource, value);
}

export function purchaseUltimateInnovation(buildingId) {
    if (!canPurchaseUltimateInnovation(buildingId))
        return false;

    const entry = getUltimateBuildingEntry(buildingId);
    entry.cost.forEach(spendCost);
    addInnovation(entry.innovationId);
    document.dispatchEvent(new CustomEvent('OnUltimateInnovationPurchased', {
        detail: {buildingId, innovationId: entry.innovationId}
    }));
    return true;
}
