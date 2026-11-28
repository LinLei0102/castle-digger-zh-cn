import {Buildings, CurrentResources, GlobalTrackers} from './state.db96310d5d48.js';
import {Resources} from './_game-data.edf2159c5424.js';


// Trackers are counters that persist across game resets.
// They are keyed by "<tracker>:<target>" so a single map can hold every tracked fact.
// They are used by the ultimate building conditions, but nothing in here knows about that feature.
// In the future they might be used for achievements

let trackingActive = false;
const lastResourceValues = new Map();

export function trackerKey(tracker, target) {
    return `${tracker}:${target}`;
}

export function getTrackerValue(tracker, target) {
    return GlobalTrackers[trackerKey(tracker, target)] || 0;
}

export function setTrackerValue(tracker, target, value) {
    const key = trackerKey(tracker, target);
    const numericValue = Number.isFinite(value) ? value : 0;
    GlobalTrackers[key] = numericValue;
    document.dispatchEvent(new CustomEvent('OnTrackerChanged', {
        detail: { tracker, target, key, value: numericValue }
    }));
    return numericValue;
}

export function addTrackerValue(tracker, target, amount) {
    if (!Number.isFinite(amount) || amount === 0)
        return getTrackerValue(tracker, target);
    return setTrackerValue(tracker, target, getTrackerValue(tracker, target) + amount);
}

export function incrementTracker(tracker, target, amount = 1) {
    return addTrackerValue(tracker, target, amount);
}

// Conditions that ask for a value "at once" keep the highest value ever seen,
// so reaching it once is enough even if the value drops again later.
function trackPeak(tracker, target, value) {
    if (!Number.isFinite(value) || value <= getTrackerValue(tracker, target))
        return;
    setTrackerValue(tracker, target, value);
}

const ORE_RESOURCES = new Set(['iron-ore', 'silver-ore', 'gold-ore']);
const SMELTER_BUILDINGS = new Set(['building-smelter', 'building-sunforge-smelter']);

function totalProductionStorage() {
    let total = 0;
    for (const building of Object.values(Buildings)) {
        if (!building || building.partOfLargerBuilding || building.inConstruction)
            continue;
        const production = building.special?.production;
        if (!Array.isArray(production))
            continue;
        const recipe = production[building.selectedRecipe] || production[0];
        const maxStorage = Number(recipe?.maxStorage);
        if (Number.isFinite(maxStorage))
            total += maxStorage;
    }
    return total;
}

function trackProductionStoragePeak() {
    if (!trackingActive)
        return;
    trackPeak('production-storage-at-once', 'any', totalProductionStorage());
}

export function trackBuildingBuilt(prefabId) {
    incrementTracker('building-built', prefabId);
    incrementTracker('building-built', 'any');
}

export function trackResourceEarned(resourceId, amount) {
    incrementTracker('resource-earned', resourceId, amount);
    incrementTracker('resource-earned', 'any', amount);
}

export function trackResourceSpent(resourceId, amount) {
    incrementTracker('resource-spent', resourceId, amount);
    incrementTracker('resource-spent', 'any', amount);
}

export function trackAdventureCompleted(adventureId) {
    incrementTracker('adventure-completed', adventureId);
    incrementTracker('adventure-completed', 'any');
}

export function trackPersonArrived(prefabId) {
    incrementTracker('person-arrived', prefabId);
    incrementTracker('person-arrived', 'any');
}

export function trackSchoolLesson(subject) {
    incrementTracker('school-lessons', subject);
    incrementTracker('school-lessons', 'any');
}

export function isTrackingActive() {
    return trackingActive;
}

function seedResourceValues() {
    lastResourceValues.clear();
    for (const resourceId of Object.keys(Resources)) {
        lastResourceValues.set(resourceId, CurrentResources[resourceId] ?? 0);
    }
}


document.addEventListener('OnGameStartLatest', function() {
    trackingActive = true;
    seedResourceValues();
    for (const resourceId of Object.keys(Resources))
        trackPeak('resource-at-once', resourceId, CurrentResources[resourceId] ?? 0);
    trackProductionStoragePeak();
});

document.addEventListener('OnBuildingConstructionFinish', function(event) {
    if (!trackingActive || !event.detail.isNew)
        return;
    const building = event.detail.building;
    if (!building || !building.prefabId || building.isRock || building.isEmpty)
        return;
    trackBuildingBuilt(building.prefabId);
});

document.addEventListener('OnResourceChanged', function(event) {
    if (!trackingActive)
        return;
    const resourceId = event.detail.resourceId;
    if (resourceId.includes('money'))
        return;
    const absoluteValue = Number.isFinite(event.detail.amount) ? event.detail.amount : event.detail.value;
    if (!Number.isFinite(absoluteValue))
        return;

    const previous = lastResourceValues.has(resourceId)
        ? lastResourceValues.get(resourceId)
        : absoluteValue;
    lastResourceValues.set(resourceId, absoluteValue);

    const delta = absoluteValue - previous;
    if (delta > 0)
        trackResourceEarned(resourceId, delta);
    else if (delta < 0)
        trackResourceSpent(resourceId, -delta);

    trackPeak('resource-at-once', resourceId, absoluteValue);
});

document.addEventListener('OnProductionConsumed', function(event) {
    if (!trackingActive)
        return;
    const building = event.detail?.building;
    for (const {resource, amount} of event.detail?.resources || []) {
        incrementTracker('production-resource-used', resource, amount);
        if (SMELTER_BUILDINGS.has(building?.prefabId) && ORE_RESOURCES.has(resource))
            incrementTracker('ore-smelted', 'any', amount);
    }
});

document.addEventListener('OnProductionProduced', function(event) {
    if (!trackingActive)
        return;
    const {resource, amount} = event.detail || {};
    incrementTracker('resource-produced', resource, amount);
});

document.addEventListener('OnLifterCollected', function(event) {
    if (!trackingActive)
        return;
    incrementTracker('lifter-collected', 'any', Number(event.detail?.amount) || 0);
});

for (const eventName of ['OnBuildingConstructionFinish', 'OnBuildingChange', 'OnInnovationAdded', 'OnVicinityBonusApplied'])
    document.addEventListener(eventName, trackProductionStoragePeak);
document.addEventListener('OnTileBtnRecipeChangeClick', () => queueMicrotask(trackProductionStoragePeak));

document.addEventListener('OnAdventureFinished', function(event) {
    if (!trackingActive)
        return;
    const adventureId = event.detail.id;
    if (typeof adventureId === 'string' && adventureId !== '')
        trackAdventureCompleted(adventureId);
});

document.addEventListener('OnNewPersonAdded', function(event) {
    if (!trackingActive)
        return;
    const prefabId = event.detail.person?.prefabId;
    if (typeof prefabId === 'string' && prefabId !== '')
        trackPersonArrived(prefabId);
});
