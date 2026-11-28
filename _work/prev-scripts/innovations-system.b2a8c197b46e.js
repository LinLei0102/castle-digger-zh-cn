import {Buildings, GameResetCount, getState, InventoryItems, Persons, setState, UnlockedInnovations, UnlockedUniqueBuildings} from './state.db96310d5d48.js';
import {createRewardDisplay, Reward} from './reward-system.1db2161125a4.js';
import {addBuffToPerson} from './person-buff-system.4cffc0783b81.js';
import {Innovations, PrefabBuildings} from './_game-data.edf2159c5424.js';
import {t} from './i18n.8124385e0815.js';
import {
    BONUS_PHASE,
    isGlobalBonusTarget,
    registerBonusProvider
} from './bonus-system.da67e477d9d1.js';


// Numeric innovation bonuses are provided to the bonus system instead of
// being written into the building or the prefab, so every recomputation starts from
// clean base data and the order innovations were unlocked in cannot matter.
const INNOVATION_TARGETS = [
    'slots',
    'beds',
    'rent',
    'production.value',
    'production.time',
    'production.maxStorage'
];

function getInnovationBonuses(building, property) {
    const bonuses = [];
    for (const innovationId of [...UnlockedInnovations].sort()) {
        const innovation = Innovations[innovationId];
        if (!innovation || innovation.target !== 'building')
            continue;
        if (!Array.isArray(innovation.affectedBuildings) || !innovation.affectedBuildings.includes(building.prefabId))
            continue;

        const index = innovation.properties?.indexOf(property) ?? -1;
        if (index === -1)
            continue;

        const addition = Number(innovation.additions?.[index]) || 0;
        const multiplier = Number(innovation.multiplierBonuses?.[index]) || 0;
        if (addition !== 0) {
            bonuses.push({
                id: `${innovationId}:${property}:addition`,
                target: property,
                phase: BONUS_PHASE.additive,
                apply: value => value + addition
            });
        }
        if (multiplier !== 0) {
            bonuses.push({
                id: `${innovationId}:${property}:multiplier`,
                target: property,
                phase: BONUS_PHASE.multiplicative,
                apply: value => value * (1 + multiplier)
            });
        }
    }
    return bonuses;
}

function getInnovationGlobalBonuses(property) {
    const bonuses = [];
    for (const innovationId of [...UnlockedInnovations].sort()) {
        const innovation = Innovations[innovationId];
        if (!innovation || innovation.target !== 'global-variable')
            continue;

        const index = innovation.properties?.indexOf(property) ?? -1;
        if (index === -1)
            continue;

        const addition = Number(innovation.additions?.[index]) || 0;
        const multiplier = Number(innovation.multiplierBonuses?.[index]) || 0;
        if (addition !== 0) {
            bonuses.push({
                id: `${innovationId}:${property}:addition`,
                target: property,
                phase: BONUS_PHASE.additive,
                apply: value => value + addition
            });
        }
        if (multiplier !== 0) {
            bonuses.push({
                id: `${innovationId}:${property}:multiplier`,
                target: property,
                phase: BONUS_PHASE.multiplicative,
                apply: value => value * (1 + multiplier)
            });
        }
    }
    return bonuses;
}

for (const property of INNOVATION_TARGETS) {
    registerBonusProvider({
        id: `innovation-${property}`,
        target: property,
        getBonuses: ({building}) => getInnovationBonuses(building, property)
    });
}

const INNOVATION_GLOBAL_TARGETS = [
    'MaxConcurrentAdventures',
    'MinorAdventuresPerRegion',
    'LookAheadCells',
    'PersonSkillMax',
    'PersonTraitsMax'
];

for (const globalProperty of INNOVATION_GLOBAL_TARGETS) {
    registerBonusProvider({
        id: `innovation-global-${globalProperty}`,
        target: globalProperty,
        getBonuses: () => getInnovationGlobalBonuses(globalProperty)
    });
}


export function getNewAndUsefulInnovationKey(source) {
    const allViableInnovations = Object.keys(Innovations).filter(key => {

        if (Innovations[key].source !== source)
            return false;

        // Ultimate building innovations are purchased individually, never rolled.
        if (Innovations[key].source === 'ultimate-building')
            return false;

        if (Innovations[key].requireGameResetCount > GameResetCount)
            return false;

        if (!UnlockedInnovations?.includes(key)) {
            return true;
        }
    });

    if (allViableInnovations.length === 0)
        return null;

    const usefulInnovations =  allViableInnovations.filter(key => {
        const innovation = Innovations[key];

        if (innovation.target !== 'building')
            return allViableInnovations;

        // Extract prefabIds from InventoryItems
        const inventoryPrefabIds = InventoryItems?.map(item => item.prefabId) || [];

        // Check if at least one affected building exists in either InventoryItems (via prefabId) or UnlockedUniqueBuildings
        return innovation.affectedBuildings.some(building =>
            inventoryPrefabIds.includes(building) ||
            UnlockedUniqueBuildings?.includes(building)
        );
    });

    // Return a random valid innovation key, or anything if no useful candidate exist
    return usefulInnovations.length > 0
        ? usefulInnovations[Math.floor(Math.random() * usefulInnovations.length)]
        : allViableInnovations[Math.floor(Math.random() * allViableInnovations.length)];
}



export function addInnovation (innovationId) {
    if (UnlockedInnovations.includes(innovationId))
        return;

    UnlockedInnovations.push(innovationId);
    applyInnovationBonusToPrefabBuildings(innovationId);
    applyInnovationBonusToExistingBuildings(innovationId);
    applyInnovationBonusToGlobalVariables(innovationId);

    if (UnlockedInnovations.length === 1)
        document.getElementById('inventory').classList.add('innovation-stars-visible');

    // The numeric bonuses are read from UnlockedInnovations by the bonus providers;
    // this event makes the bonus system recompute the affected buildings and globals.
    document.dispatchEvent(new CustomEvent('OnInnovationAdded', { detail: {id: innovationId}}));
}

function applyInnovationBonusToPrefabBuildings(innovationId) {
    if (!Innovations[innovationId]) {
        compensateForDefectiveInnovation(innovationId);
        return;
    }

    const innovation = Innovations[innovationId];
    if (!Array.isArray(innovation.affectedBuildings))
        return;

    for (let i = 0; i < innovation.affectedBuildings.length; i++)
    {
        const affectedBuildingId = innovation.affectedBuildings[i];
        const prefabBuilding = PrefabBuildings[affectedBuildingId];
        if (!prefabBuilding)
            continue;

        if (innovation.target === 'building')
            PrefabBuildings[affectedBuildingId] = addInnovationBonusToBuilding(prefabBuilding, innovation);

        if (!prefabBuilding.innovationsDescription)
            prefabBuilding.innovationsDescription = '';
        prefabBuilding.innovationsDescription += `<p class="innovation-description">${innovation.name}</p>`;
    }
}

function applyInnovationBonusToExistingBuildings(innovationId) {
    if (!Innovations[innovationId]) {
        // Compensation is already given in applyInnovationBonusToPrefabBuildings.
        return;
    }

    if (Innovations[innovationId].target !== 'building')
        return;

    const affectedBuildingIds = Innovations[innovationId].affectedBuildings;
    const affectedBuildings = Object.values(Buildings).filter(building => affectedBuildingIds.includes(building.prefabId) && !building.partOfLargerBuilding);

    affectedBuildings.forEach((affectedBuilding) => {
        addInnovationBonusToBuilding(affectedBuilding, Innovations[innovationId]);
        applyInnovationPersonBuffEffects(affectedBuilding, Innovations[innovationId]);
    });
}

function applyInnovationBonusToGlobalVariables(innovationId) {
    if (!Innovations[innovationId])
        return;

    const innovation = Innovations[innovationId];

    if (innovation.target !== 'global-variable')
        return;

    for (let i = 0; i < innovation.properties.length; i++) {
        const name = innovation.properties[i];

        // Global targets owned by the bonus system are recomputed there,
        // from the innovation providers and the buildings' specials.
        if (isGlobalBonusTarget(name))
            continue;

        let currentValue;
        try {
            currentValue = getState(name);
        } catch {
            console.warn('Innovation [' + innovationId + '] targets [' + name + '], which is not a game state variable. Ignoring it.');
            continue;
        }

        // The addition is applied to the original value first, and then the multiplier to that sum.
        setState(name, (currentValue + innovation.additions[i]) * (1 + innovation.multiplierBonuses[i]));
    }
}

// This is used in case an innovation is removed with an update
// Players should be compensated if their save file contains them
function compensateForDefectiveInnovation(oldInnovation) {
    console.log("The save file contains an innovation called [" + oldInnovation + "] that does not exist anymore.");
    let rewards = [];
    const usefulInnovationKey = getNewAndUsefulInnovationKey("dungeon-ruin");
    if (usefulInnovationKey)
        rewards.push(Reward.innovation(usefulInnovationKey));
    else
        console.log('Could not reward any new and useful innovation.');

    setState('UnlockedInnovations', UnlockedInnovations.filter(item => item !== oldInnovation));
    MessageQueue.addMessage(t('message.innovation.compensation.heading'), t('message.innovation.compensation.body', {name: oldInnovation}) + ' ' + createRewardDisplay(rewards), 'ClaimRewards', {closeButtonText: t('ui.general.claim'), rewards: rewards});
}


function getSpecialDefinitions(innovation) {
    if (Array.isArray(innovation.newSpecials))
        return innovation.newSpecials;
    return innovation.newSpecial ? [innovation.newSpecial] : [];
}

// A recipe that came from an innovation is data only; the production system
// expects the runtime fields that a prefab recipe already carries.
function prepareProductionSpecial(building) {
    if (!Array.isArray(building.special.production))
        return;

    for (const recipe of building.special.production) {
        if (!Array.isArray(recipe.costResource))
            recipe.costResource = [];
        if (!Array.isArray(recipe.costValue))
            recipe.costValue = [];
        if (!Array.isArray(recipe.requiredVicinityBonuses))
            recipe.requiredVicinityBonuses = [];
        if (!Array.isArray(recipe.requiredVicinityBuildings))
            recipe.requiredVicinityBuildings = [];
        if (!Number.isFinite(recipe.progress))
            recipe.progress = 0;
        if (typeof recipe.ready !== 'boolean')
            recipe.ready = false;
        if (!Number.isFinite(recipe.currentStorage))
            recipe.currentStorage = 0;
    }

    if (!Number.isInteger(building.selectedRecipe))
        building.selectedRecipe = 0;

    if (!building.Element)
        return;

    building.Element.classList.add('production');
    if (!building.Element.querySelector('.production-storage')) {
        const storage = document.createElement('div');
        storage.className = 'production-storage';
        building.Element.appendChild(storage);
    }
}

function addGlobalBuffToAllPersons(buffName) {
    for (const person of Object.values(Persons)) {
        if (person.assignment !== 'pending')
            addBuffToPerson(person, buffName);
    }
}

// Person buffs are a runtime effect, not a derived building value,
// so they still have to be applied to the persons that are already around.
function applyInnovationPersonBuffEffects(building, innovation) {
    if (building.inConstruction)
        return;

    for (const definition of getSpecialDefinitions(innovation)) {
        if (definition.special === 'globalPersonBuff' && definition.globalPersonBuff)
            addGlobalBuffToAllPersons(definition.globalPersonBuff);
    }
}

// Recipes that an innovation adds to a building are stored with their raw values as
// base data, so the bonus system can recompute them without relying on prefab order.
function stampRecipeBase(recipe) {
    if (recipe.baseValue === undefined)
        recipe.baseValue = recipe.value;
    if (recipe.baseTime === undefined)
        recipe.baseTime = recipe.time;
    if (recipe.baseMaxStorage === undefined)
        recipe.baseMaxStorage = recipe.maxStorage;
    return recipe;
}

// Only structural changes are written into the data directly: new specials and recipes,
// vicinity aura definitions, cost, person buff lists and the description. Numeric bonuses
// are not applied here; they are read from UnlockedInnovations by the bonus providers,
// so every recomputation starts from clean base data.
function addInnovationBonusToBuilding(building, innovation) {
    let specialDefinitionIndex = 0;

    for (let j = 0; j < innovation.properties.length; j++) {
        const property = innovation.properties[j];

        if (property === 'add-new-special') {
            const specialDefinitions = getSpecialDefinitions(innovation);
            if (specialDefinitions.length === 0) {
                console.error(`Innovation ${innovation.name} tried to add new special but has no properties for that special defined`);
                return;
            }
            // Each add-new-special property consumes exactly one definition, so an
            // innovation with several specials does not apply all of them repeatedly.
            const definition = specialDefinitions[specialDefinitionIndex++];
            if (!definition)
                continue;
            const {special, ...specialProperties} = definition;
            if (typeof special !== 'string' || special === '') {
                console.error(`Innovation ${innovation.name} has a special without a name`);
                continue;
            }
            if (special === 'globalPersonBuff') {
                const newBuffName = definition.globalPersonBuff;
                if (typeof newBuffName !== 'string' || newBuffName === '')
                    continue;
                const currentBuff = building.special.globalPersonBuff;
                if (Array.isArray(currentBuff)) {
                    if (!currentBuff.includes(newBuffName))
                        currentBuff.push(newBuffName);
                } else if (typeof currentBuff === 'string' && currentBuff !== newBuffName) {
                    building.special.globalPersonBuff = [currentBuff, newBuffName];
                } else {
                    building.special.globalPersonBuff = newBuffName;
                }
                continue;
            }
            if (special === 'production') {
                building.special.production = structuredClone(definition.production || []).map(stampRecipeBase);
                prepareProductionSpecial(building);
                continue;
            }
            building.special[special] = structuredClone(specialProperties);
        }
        else if (property === 'vicinity-aura-range') {
            if (!building.special.vicinityAura)
                continue;
            building.special.vicinityAura.range = innovation.additions[j];
        }
        else if (property === 'vicinity-aura-bonus') {
            if (!building.special.vicinityAura)
                continue;
            const aura = building.special.vicinityAura;
            const bonus = innovation.vicinityAuraBonus;
            if (!bonus)
                continue;
            for (let k = 0; k < bonus.properties.length; k++) {
                const existing = aura.properties.indexOf(bonus.properties[k]);
                if (existing !== -1) {
                    aura.multiplierBonuses[existing] += bonus.multiplierBonuses[k];
                } else {
                    aura.properties.push(bonus.properties[k]);
                    aura.additions.push(bonus.additions[k]);
                    aura.multiplierBonuses.push(bonus.multiplierBonuses[k]);
                }
            }
        }
        else if (property === 'cost') {
            if (Array.isArray(innovation.cost))
                building.cost = structuredClone(innovation.cost);
        }
        else if (property === 'add-recipe') {
            const recipes = Array.isArray(innovation.recipes) ? innovation.recipes : [];
            if (recipes.length === 0) {
                console.error(`Innovation ${innovation.name} tried to add recipes but has none defined`);
                continue;
            }
            if (!Array.isArray(building.special.production))
                building.special.production = [];
            for (const recipe of recipes) {
                building.special.production.push(stampRecipeBase(structuredClone(recipe)));
            }
            prepareProductionSpecial(building);
        }

    }

    if (innovation.descriptionOverwrite) {
        building.description = innovation.descriptionOverwrite;
    }

    return building;
}

export function getNumberOfPossibleInnovationsForBuilding(buildingId) {
    let count = 0;
    for (let key in Innovations) {

        if (Innovations[key].target !== "building")
            continue;

        if (Innovations[key].source === 'ultimate-building')
            continue;

        if (Innovations[key].affectedBuildings.includes(buildingId)) {
            count++;
        }
    }
    return count;
}

export function getNumberOfUnlockedInnovationsForBuilding(buildingId) {
    let count = 0;
    for (let i = 0; i < UnlockedInnovations.length; i++) {
        const innovationId = UnlockedInnovations[i];
        if (Innovations[innovationId].target !== "building")
            continue;
        if (Innovations[innovationId].source === 'ultimate-building')
            continue;
        if (Innovations[innovationId].affectedBuildings.includes(buildingId)) {
            count++;
        }
    }
    return count;
}

document.addEventListener('OnOverworldStructureInnovationUnlocked', function(event) {
    const innovationId = event.detail?.innovationId;
    if (typeof innovationId === 'string' && Innovations[innovationId])
        addInnovation(innovationId);
});

document.addEventListener('OnBaseDataLoaded', function() {
    // Sort alphabetically, so the resulting final bonuses of innovations are always predetermined and not dependent on the order they were unlocked
    UnlockedInnovations.sort();

    UnlockedInnovations.forEach((innovationId) => {
        applyInnovationBonusToPrefabBuildings(innovationId);
        applyInnovationBonusToGlobalVariables(innovationId);
    });

    if (UnlockedInnovations.length > 0)
        document.getElementById('inventory').classList.add('innovation-stars-visible');
});

