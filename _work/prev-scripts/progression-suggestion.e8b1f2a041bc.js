import {GameResetCount, InventoryItems, UnlockedInnovations, UnlockedUniqueBuildings} from './state.db96310d5d48.js';
import {PrefabBuildings, Innovations} from './_game-data.edf2159c5424.js';


const blueprintsInOrder = [
    'building-bedroom',
    'building-bedroom-servants',
    'building-mushroom-farm',
    'building-smelter',
    'building-mint',
    'building-storage',
    'building-lifter',
    'building-collector-food',
    'building-collector-coal',
    'building-adventurers-guild',
    'building-collector-wood',
    'building-workshop',
    'building-stonemasons-guild',
    'building-toolsmithy',
    'building-school-forage',
    'building-farmstead',
    'building-school-build',
    'building-rationers-workshop',
    'building-school-work',
    'building-tavern',
    'building-hospital',
    'building-sheepfold',
    'building-chapel'
];
document.addEventListener('OnBaseInitialization', function() {
    // If any unlockable blueprints are missing in the ordered list, add them at the end.
    // This will handle any blueprints I forgot, and also allows modded ones to appear here.
    Object.keys(PrefabBuildings).forEach(key => {
        if (!blueprintsInOrder.includes(key) && PrefabBuildings[key].allowRandomUnlock) {
            blueprintsInOrder.push(key);
        }
    });
}, { once: true });

export function getNextHelpfulBuildingBlueprint () {
    for (let i = 0; i<blueprintsInOrder.length;i++) {
        if (InventoryItems.some(item => item.prefabId === blueprintsInOrder[i]))
            continue;
        if (UnlockedUniqueBuildings.includes(blueprintsInOrder[i]))
            continue;
        return blueprintsInOrder[i];
    }
    return null;
}


const drifterInnovationsInOrder = [
    "person-skill-max-1", //9600
    "slot-aura-building-workshop", //19200
    "extra-rent-building-bedroom-servants", //38400

    "minor-adventures-per-region-1", //9600
    "max-concurrent-adventures-1", //19200
    "person-traits-max-1", //38400
    "bonus-rent-in-upper-floors-building-bedroom-servants", //48000

    "clairvoyance-1", //38400
    "slot-aura-building-storage", //48000
    "bonus-rent-next-to-nonbedrooms-building-bedroom", //60000

    "minor-adventures-per-region-2", //19200
    "adventure-choices-amount-1", //60000
    "clairvoyance-2", //72000

    "person-skill-max-2", //72000
    "clairvoyance-3", //90000
];
document.addEventListener('OnBaseInitialization', function() {
    // If any unlockable drifter are missing in the ordered list, add them at the end.
    // This will handle any blueprints I forgot, and also allows modded ones to appear here.
    Object.keys(Innovations).forEach(key => {
        if (!drifterInnovationsInOrder.includes(key) && Innovations[key].source === 'visitor-drifter') {
            drifterInnovationsInOrder.push(key);
        }
    });

    // Sort all innovations by price (priceInDenar), lowest first
    drifterInnovationsInOrder.sort((a, b) => {
        const priceA = Innovations[a]?.priceInDenar || 0;
        const priceB = Innovations[b]?.priceInDenar || 0;
        return priceA - priceB;
    });
}, { once: true });

export function getNextViableDrifterInnovation () {
    for (let i = 0; i<drifterInnovationsInOrder.length;i++) {
        if (UnlockedInnovations.includes(drifterInnovationsInOrder[i]))
            continue;
        if (Innovations[drifterInnovationsInOrder[i]].requireGameResetCount > GameResetCount)
            continue;
        return drifterInnovationsInOrder[i];
    }
    return null;
}