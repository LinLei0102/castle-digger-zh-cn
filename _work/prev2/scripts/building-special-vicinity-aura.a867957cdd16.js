import {Buildings} from './state.db96310d5d48.js';
import {getVicinityBuildings} from './building-rules-grid.490482464cef.js';
import {PrefabBuildings, Innovations} from './_game-data.edf2159c5424.js';
import {BONUS_PHASE, registerBonusProvider} from './bonus-system.da67e477d9d1.js';


/*
*  A building with a vicinity aura keeps a list of the auras that reach it in
*  special.vicinityBonuses. This module maintains that list; the bonus system reads
*  it as a provider and recomputes the affected values from clean base data.
* */

function getVicinityBonuses(building, property) {
    const auraBonuses = building.special.vicinityBonuses;
    if (!Array.isArray(auraBonuses))
        return [];

    if (property === 'slots' && !(Number(PrefabBuildings[building.prefabId]?.slots) > 0))
        return [];

    const sortedBonuses = [...auraBonuses].sort((a, b) => a.name.localeCompare(b.name));
    const seen = new Map();
    let addition = 0;
    let multiplier = 0;

    for (const auraBonus of sortedBonuses) {
        if (auraBonus.appliesTo[0] !== 'all' && !auraBonus.appliesTo.includes(building.prefabId) && !auraBonus.bonusAppliedToCasterInstead)
            continue;

        const index = auraBonus.properties.indexOf(property);
        if (index === -1)
            continue;

        // Diminishing returns when using the same multiplier more than once.
        const bonusKey = `${property}-${auraBonus.name}`;
        const count = (seen.get(bonusKey) || 0) + 1;
        seen.set(bonusKey, count);

        addition += Number(auraBonus.additions[index]) || 0;
        multiplier += (Number(auraBonus.multiplierBonuses[index]) || 0) / count;
    }

    if (property === 'slots')
        addition = Math.min(addition, 2);

    const bonuses = [];
    if (addition !== 0) {
        bonuses.push({
            id: 'vicinity:addition',
            target: property,
            phase: BONUS_PHASE.additive,
            apply: value => value + addition
        });
    }
    if (multiplier !== 0) {
        bonuses.push({
            id: 'vicinity:multiplier',
            target: property,
            phase: BONUS_PHASE.multiplicative,
            apply: value => value * (1 + multiplier)
        });
    }
    return bonuses;
}

for (const property of ['production.value', 'production.time', 'production.maxStorage', 'slots', 'rent']) {
    registerBonusProvider({
        id: `vicinity-${property}`,
        target: property,
        getBonuses: ({building}) => getVicinityBonuses(building, property)
    });
}


function updateVicinityAura(building) {
    if (building.partOfLargerBuilding)
        return;
    if (!building.special.vicinityAura)
        return;

    // Recalculate ALL bonuses where this building is BOTH the caster AND the target
    if (building.special.vicinityAura.bonusAppliedToCasterInstead === true) {
        const casterKey = building.buildingOriginX + "," + building.buildingOriginY;
        const targetBuilding = Buildings[casterKey];
        if (targetBuilding && targetBuilding.special.vicinityBonuses) {
            targetBuilding.special.vicinityBonuses = targetBuilding.special.vicinityBonuses.filter(
                bonus => !(bonus.caster === casterKey && bonus.bonusAppliedToCasterInstead === true)
            );
            if (targetBuilding.special.vicinityBonuses.length === 0) {
                delete targetBuilding.special.vicinityBonuses;
            }
            applyVicinityBonuses(targetBuilding);
        }
    }

    // Default case: Update all neighbours
    let neighbours = getVicinityBuildings(building, building.special.vicinityAura.range || 1);
    for (let neighbouringBuilding of neighbours) {
        if (neighbouringBuilding.inConstruction || neighbouringBuilding.isEmpty)
            continue;

        let vicinityBonus = structuredClone(building.special.vicinityAura);
        vicinityBonus.caster = building.buildingOriginX + "," + building.buildingOriginY;


        // Special keys are used as shorthands
        if (vicinityBonus.appliesTo[0] === "all-affected-by-sun") {
            vicinityBonus.appliesTo = ["building-farmstead", "building-sunforge-smelter", "building-sheepfold", "building-infinite-iron-ore", "building-infinite-silver-ore", "building-infinite-gold-ore"];
        }
        else if (vicinityBonus.appliesTo[0] === "all-metallurgy") {
            vicinityBonus.appliesTo = ["building-mint", "building-smelter", "building-toolsmithy"];
        }
        else if (vicinityBonus.appliesTo[0] === "all-except-beds") {
            vicinityBonus.appliesTo = Object.keys(PrefabBuildings).filter(key => {
                const building = PrefabBuildings[key];
                return !building.isRock && !building.isEmpty && (!building.special?.beds || building.special.beds === 0);
            });
        }


        // The bonus can be reversed to apply to only the aura caster instead of the aura targets.
        // In this sense, the caster itself now becomes the "neighbouringBuilding" of its target that receives the bonus instead of the actual targeted neighbour.
        if (vicinityBonus.bonusAppliedToCasterInstead === true) {
            if (vicinityBonus.appliesTo[0] === "all" || vicinityBonus.appliesTo.includes(neighbouringBuilding.prefabId))
                neighbouringBuilding = Buildings[vicinityBonus.caster];
            else
                continue;
        }

        if (!neighbouringBuilding.special.vicinityBonuses) {
            neighbouringBuilding.special.vicinityBonuses = [];
        }

        // Remove the current aura of this caster before adding it again. Each caster may only maintain a single aura on its neighbours.
        neighbouringBuilding.special.vicinityBonuses = neighbouringBuilding.special.vicinityBonuses.filter(
            bonus => bonus.caster !== vicinityBonus.caster
        );

        if (!building.inConstruction && !building.isEmpty && Buildings[building.buildingOriginX + "," + building.buildingOriginY].prefabId === building.prefabId) {
            neighbouringBuilding.special.vicinityBonuses.push(vicinityBonus);
        }

        if (neighbouringBuilding.special.vicinityBonuses.length === 0)
            delete neighbouringBuilding.special.vicinityBonuses;

        applyVicinityBonuses(neighbouringBuilding);
    }
}

// An aura can reach further than one tile. A newly built or removed building
// therefore has to look for casters up to the longest possible aura range.
const MAX_AURA_RANGE = 3;

function updateAllVicinityAurasNextToBuilding(building) {
    const neighbours = getVicinityBuildings(building, MAX_AURA_RANGE);
    for (let key in neighbours) {
        const neighbouringBuilding = neighbours[key];
        if (neighbouringBuilding.special.vicinityAura)
            updateVicinityAura(neighbouringBuilding);
    }
}

function applyVicinityBonuses(building) {
    if (building.inConstruction)
        return;
    if (building.partOfLargerBuilding)
        return;

    document.dispatchEvent(new CustomEvent('OnVicinityBonusApplied', { detail: {building: building}}));
}

document.addEventListener('OnBuildingConstructionFinish', function(event) {
    if (event.detail.building.special.vicinityAura)
        updateVicinityAura(event.detail.building);

    updateAllVicinityAurasNextToBuilding(event.detail.building);
});
document.addEventListener('OnBuildingChange', function(event) {
    if (event.detail.loadedFromSave)
        return;
    if (event.detail.newBuilding.special.vicinityAura)
        updateVicinityAura(event.detail.newBuilding);
    if (event.detail.previousBuilding.special.vicinityAura)
        updateVicinityAura(event.detail.previousBuilding);

    updateAllVicinityAurasNextToBuilding(event.detail.newBuilding);
});


document.addEventListener('OnInnovationAdded', function(event) {
    const innovation = Innovations[event.detail.id];
    if (!innovation)
        return;
    const definitions = Array.isArray(innovation.newSpecials)
        ? innovation.newSpecials
        : innovation.newSpecial ? [innovation.newSpecial] : [];
    const addsAura = definitions.some(definition => definition.special === 'vicinityAura');
    const changesAura = Array.isArray(innovation.properties)
        && (innovation.properties.includes('vicinity-aura-range') || innovation.properties.includes('vicinity-aura-bonus'));
    if (!addsAura && !changesAura)
        return;

    Object.values(Buildings).forEach(buildingTile => {
        if (buildingTile.special.vicinityAura)
            updateVicinityAura(buildingTile);
    })
});

document.addEventListener('OnGameStartLate', function() {
    Object.values(Buildings).forEach(buildingTile => {
        if (buildingTile.special.vicinityAura && !buildingTile.partOfLargerBuilding) {
            updateVicinityAura(buildingTile);
        }
    });
}, { once: true });
