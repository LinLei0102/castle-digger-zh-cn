import {
    Buildings,
    CurrentResources,
    LookAheadCells,
    MaxConcurrentAdventures,
    MinorAdventuresPerRegion,
    Persons,
    PersonSkillMax,
    PersonTraitsMax,
    setState
} from './state.db96310d5d48.js';
import {RUNTIME_CONSTANTS} from './state-defaults.bb8eda3cdaac.js';
import {PrefabBuildings} from './_game-data.edf2159c5424.js';
import {setResource} from './resource-system.877ce7ae0dc5.js';

/*
This system handles all bonuses that are applied to buildings and the global values that are derived from them or from innovations.
Building targets write their value back into the building.
Global targets write it through setState(), so a global that has an accessor also fires its change event.
Person buffs are deliberately not part of this system: they have a per-person lifecycle and are handled by person-buff-system.js.
 */


export const BONUS_PHASE = {
    additive: 0,
    multiplicative: 1
};

const targets = new Map();
const bonuses = new Map();
const providers = new Map();
const overrides = new Map();

const dirtyBuildings = new Map();
const dirtyGlobals = new Set();
let flushScheduled = false;


function registerUnique(collection, id, kind) {
    if (typeof id !== 'string' || id === '')
        throw new TypeError(`A bonus ${kind} needs a non-empty id.`);
    if (collection.has(id))
        throw new Error(`Duplicate bonus ${kind} id: ${id}`);
}


export function registerBonusTarget(definition) {
    registerUnique(targets, definition.id, 'target');
    if (typeof definition.base !== 'function' || typeof definition.write !== 'function' || typeof definition.read !== 'function')
        throw new TypeError(`Bonus target ${definition.id} needs base, read and write functions.`);
    if (!['recipe', 'building', 'global'].includes(definition.scope))
        throw new TypeError(`Bonus target ${definition.id} has an unknown scope.`);
    targets.set(definition.id, {
        scope: 'building',
        normalize: value => value,
        isActive: () => true,
        ...definition
    });
}

export function registerBonus(definition) {
    registerUnique(bonuses, definition.id, 'bonus');
    if (!targets.has(definition.target))
        throw new Error(`Bonus ${definition.id} references unknown target ${definition.target}`);
    if (typeof definition.apply !== 'function')
        throw new TypeError(`Bonus ${definition.id} needs an apply function.`);
    bonuses.set(definition.id, {
        phase: BONUS_PHASE.additive,
        appliesTo: () => true,
        ...definition
    });
}

export function registerBonusProvider(definition) {
    registerUnique(providers, definition.id, 'provider');
    if (!targets.has(definition.target))
        throw new Error(`Bonus provider ${definition.id} references unknown target ${definition.target}`);
    if (typeof definition.getBonuses !== 'function')
        throw new TypeError(`Bonus provider ${definition.id} needs a getBonuses function.`);
    providers.set(definition.id, definition);
}

export function isGlobalBonusTarget(targetId) {
    return targets.get(targetId)?.scope === 'global';
}

export function setBonusOverride(targetId, value) {
    if (!targets.has(targetId))
        throw new Error(`Cannot override unknown bonus target ${targetId}`);
    overrides.set(targetId, Number(value) || 0);
    invalidateGlobalBonuses([targetId]);
}

export function clearBonusOverride(targetId) {
    if (!overrides.delete(targetId))
        return;
    invalidateGlobalBonuses([targetId]);
}


function getBonuses(building, targetId, context) {
    const applicable = [];

    for (const bonus of bonuses.values()) {
        if (bonus.target === targetId)
            applicable.push(bonus);
    }

    for (const provider of providers.values()) {
        if (provider.target !== targetId)
            continue;
        const generated = provider.getBonuses({building, context});
        if (Array.isArray(generated))
            applicable.push(...generated);
    }

    return applicable
        .filter(bonus => !bonus.appliesTo || bonus.appliesTo(building, context))
        .sort((a, b) => a.phase - b.phase || a.id.localeCompare(b.id));
}

function applyBonuses(value, building, targetId, context) {
    for (const bonus of getBonuses(building, targetId, context))
        value = bonus.apply(value, {building, context});
    return value;
}

function getRecipeIndexes(building, target) {
    if (target.scope !== 'recipe')
        return [undefined];
    const recipes = building.special?.production;
    return Array.isArray(recipes) ? recipes.map((_, index) => index) : [];
}

export function getBuildingAttribute(building, targetId, recipeIndex) {
    const target = targets.get(targetId);
    if (!target || target.scope === 'global')
        return undefined;
    return target.read(building, recipeIndex);
}

export function previewBuildingAttribute(building, targetId, recipeIndex, context = {}) {
    const target = targets.get(targetId);
    if (!target || target.scope === 'global')
        return undefined;
    let value = target.base(building, recipeIndex);
    value = applyBonuses(value, building, targetId, {...context, recipeIndex});
    return target.normalize(value);
}

export function recalculateBuildingTarget(building, targetId, context = {}) {
    const target = targets.get(targetId);
    if (!target || target.scope === 'global')
        return false;
    if (!target.isActive(building))
        return false;

    let changed = false;
    for (const recipeIndex of getRecipeIndexes(building, target)) {
        let value = target.base(building, recipeIndex);
        value = applyBonuses(value, building, targetId, {...context, recipeIndex});
        value = target.normalize(value);
        if (target.read(building, recipeIndex) !== value)
            changed = true;
        target.write(building, recipeIndex, value);
    }
    return changed;
}

export function recalculateBuildingBonuses(building, targetIds = null) {
    const ids = targetIds ?? [...targets.values()]
        .filter(target => target.scope !== 'global')
        .map(target => target.id);
    const changed = new Set();
    for (const targetId of ids) {
        if (recalculateBuildingTarget(building, targetId))
            changed.add(targetId);
    }
    return changed;
}

export function recalculateGlobalTarget(targetId) {
    const target = targets.get(targetId);
    if (!target || target.scope !== 'global')
        return false;

    let value;
    if (overrides.has(targetId)) {
        value = overrides.get(targetId);
    }
    else {
        value = target.base();
        for (const building of Object.values(Buildings))
            value += target.collect(building, getBuildingAttribute);
        value = applyBonuses(value, null, targetId, {});
    }
    value = target.normalize(value);

    if (target.read() !== value)
        target.write(value);
    return true;
}

export function recalculateGlobalBonuses(targetIds = null) {
    const ids = targetIds ?? [...targets.values()]
        .filter(target => target.scope === 'global')
        .map(target => target.id);
    for (const targetId of ids)
        recalculateGlobalTarget(targetId);
}


function scheduleFlush() {
    if (flushScheduled)
        return;
    flushScheduled = true;
    queueMicrotask(flushBonuses);
}

function flushBonuses() {
    flushScheduled = false;

    const pendingBuildings = [...dirtyBuildings.entries()];
    dirtyBuildings.clear();
    const pendingGlobals = [...dirtyGlobals];
    dirtyGlobals.clear();

    for (const [building, targetIds] of pendingBuildings) {
        const changed = recalculateBuildingBonuses(building, targetIds ? [...targetIds] : null);
        if (changed.size > 0) {
            document.dispatchEvent(new CustomEvent('OnBuildingBonusesRecalculated', {
                detail: {building: building, targets: [...changed]}
            }));
        }
    }

    if (pendingGlobals.length > 0)
        recalculateGlobalBonuses(pendingGlobals);
}

export function invalidateBuildingBonuses(building, targetIds = null) {
    if (!building)
        return;

    if (targetIds === null) {
        dirtyBuildings.set(building, null);
    }
    else {
        const ids = Array.isArray(targetIds) ? targetIds : [targetIds];
        const pending = dirtyBuildings.get(building);
        if (pending !== null) {
            if (!pending)
                dirtyBuildings.set(building, new Set(ids));
            else
                ids.forEach(id => pending.add(id));
        }
    }
    scheduleFlush();
}

export function invalidateAllBuildingBonuses(targetIds = null) {
    for (const building of Object.values(Buildings))
        invalidateBuildingBonuses(building, targetIds);
}

export function invalidateGlobalBonuses(targetIds = null) {
    if (targetIds === null) {
        for (const target of targets.values()) {
            if (target.scope === 'global')
                dirtyGlobals.add(target.id);
        }
    }
    else {
        const ids = Array.isArray(targetIds) ? targetIds : [targetIds];
        ids.forEach(id => dirtyGlobals.add(id));
    }
    scheduleFlush();
}

export function flushBuildingBonuses() {
    flushBonuses();
}


/* ---------------------------------------------------------------
 * Targets
 * --------------------------------------------------------------- */

function prefabRecipe(building, recipeIndex) {
    return PrefabBuildings[building.prefabId]?.special?.production?.[recipeIndex];
}

function isActiveProductionBuilding(building) {
    return !building.inConstruction
        && !building.partOfLargerBuilding
        && !building.isEmpty
        && !building.isRock
        && Array.isArray(building.special?.production);
}

registerBonusTarget({
    id: 'production.value',
    scope: 'recipe',
    isActive: isActiveProductionBuilding,
    base: (building, recipeIndex) => {
        const recipe = prefabRecipe(building, recipeIndex);
        const value = building.special.production[recipeIndex]?.baseValue ?? recipe?.value ?? 0;
        return Number.parseFloat(value) || 0;
    },
    read: (building, recipeIndex) => building.special.production[recipeIndex]?.value,
    write: (building, recipeIndex, value) => {
        building.special.production[recipeIndex].value = value;
    },
    normalize: value => Number.isFinite(value) ? Math.floor(value) : 0
});

registerBonusTarget({
    id: 'production.time',
    scope: 'recipe',
    isActive: isActiveProductionBuilding,
    base: (building, recipeIndex) => {
        const recipe = prefabRecipe(building, recipeIndex);
        const time = building.special.production[recipeIndex]?.baseTime ?? recipe?.time ?? 0;
        return Number.parseFloat(time) || 0;
    },
    read: (building, recipeIndex) => building.special.production[recipeIndex]?.time,
    write: (building, recipeIndex, value) => {
        building.special.production[recipeIndex].time = value;
    },
    normalize: value => Number.isFinite(value) ? Math.max(1, Math.round(value)) : 1
});

registerBonusTarget({
    id: 'production.maxStorage',
    scope: 'recipe',
    isActive: isActiveProductionBuilding,
    base: (building, recipeIndex) => {
        const recipe = prefabRecipe(building, recipeIndex);
        const maxStorage = building.special.production[recipeIndex]?.baseMaxStorage ?? recipe?.maxStorage ?? 0;
        return Number.parseFloat(maxStorage) || 0;
    },
    read: (building, recipeIndex) => building.special.production[recipeIndex]?.maxStorage,
    write: (building, recipeIndex, value) => {
        building.special.production[recipeIndex].maxStorage = value;
    },
    normalize: value => Number.isFinite(value) ? Math.max(1, Math.round(value)) : 1
});

registerBonusTarget({
    id: 'production.workerSkill',
    scope: 'building',
    isActive: isActiveProductionBuilding,
    base: building => building.assignedWorkers.reduce(
        (total, workerId) => total + (Number(Persons[workerId]?.skillWorker) || 0), 0
    ),
    read: building => building.productionWorkerSkill,
    write: (building, recipeIndex, value) => {
        building.productionWorkerSkill = value;
    },
    normalize: value => Number.isFinite(value) ? Math.max(0, value) : 0
});

registerBonusTarget({
    id: 'slots',
    scope: 'building',
    isActive: isActiveBuildingForGlobal,
    base: building => Number(PrefabBuildings[building.prefabId]?.slots) || 0,
    read: building => Number(building.slots) || 0,
    write: (building, recipeIndex, value) => {
        building.slots = value;
    },
    normalize: value => Number.isFinite(value) ? Math.max(0, Math.round(value)) : 0
});

registerBonusTarget({
    id: 'rent',
    scope: 'building',
    isActive: isActiveBuildingForGlobal,
    base: building => Number(PrefabBuildings[building.prefabId]?.special?.rent) || 0,
    read: building => Number(building.special?.rent) || 0,
    write: (building, recipeIndex, value) => {
        if (value !== 0 || building.special.rent !== undefined)
            building.special.rent = value;
    },
    normalize: value => Number.isFinite(value) ? Math.max(0, Math.floor(value)) : 0
});

registerBonusTarget({
    id: 'beds',
    scope: 'building',
    isActive: isActiveBuildingForGlobal,
    base: building => Number(PrefabBuildings[building.prefabId]?.special?.beds) || 0,
    read: building => Number(building.special?.beds) || 0,
    write: (building, recipeIndex, value) => {
        if (value !== 0 || building.special.beds !== undefined)
            building.special.beds = value;
    },
    normalize: value => Number.isFinite(value) ? Math.max(0, Math.round(value)) : 0
});

function isActiveBuildingForGlobal(building) {
    return !building.inConstruction
        && !building.partOfLargerBuilding
        && !building.isEmpty
        && !building.isRock;
}

registerBonusTarget({
    id: 'bedsCapacity',
    scope: 'global',
    base: () => 0,
    collect: (building, getAttribute) => {
        if (!isActiveBuildingForGlobal(building) || !building.special?.beds)
            return 0;
        return getAttribute(building, 'beds');
    },
    read: () => CurrentResources.bedsCapacity,
    write: value => {
        setResource('bedsCapacity', value);
        document.dispatchEvent(new CustomEvent('OnBedroomCapacityChange', {
            detail: {bedsCapacity: value}
        }));
    },
    normalize: value => Number.isFinite(value) ? Math.max(0, Math.round(value)) : 0
});

registerBonusTarget({
    id: 'MaxConcurrentAdventures',
    scope: 'global',
    base: () => RUNTIME_CONSTANTS.MaxConcurrentAdventures,
    collect: building => {
        if (!isActiveBuildingForGlobal(building))
            return 0;
        return Number(building.special?.increaseConcurrentAdventures) || 0;
    },
    read: () => MaxConcurrentAdventures,
    write: value => {
        setState('MaxConcurrentAdventures', value);
    },
    normalize: value => Number.isFinite(value) ? Math.max(0, Math.round(value)) : 0
});

/* Globals that only innovations change. They have no per-building contribution,
 * so their value is the runtime default plus the innovation bonuses. */
function registerInnovationGlobalTarget(id, read, write) {
    registerBonusTarget({
        id: id,
        scope: 'global',
        base: () => RUNTIME_CONSTANTS[id],
        collect: () => 0,
        read: read,
        write: write,
        normalize: value => Number.isFinite(value) ? Math.max(0, Math.round(value)) : 0
    });
}

registerInnovationGlobalTarget('MinorAdventuresPerRegion',
    () => MinorAdventuresPerRegion,
    value => setState('MinorAdventuresPerRegion', value));

registerInnovationGlobalTarget('LookAheadCells',
    () => LookAheadCells,
    value => setState('LookAheadCells', value));

registerInnovationGlobalTarget('PersonSkillMax',
    () => PersonSkillMax,
    value => setState('PersonSkillMax', value));

registerInnovationGlobalTarget('PersonTraitsMax',
    () => PersonTraitsMax,
    value => setState('PersonTraitsMax', value));
