import {CurrentResources, InventoryItems, UnlockedInnovations, UnlockedUniqueBuildings} from './state.db96310d5d48.js';
import {createImage, resourceIcon} from './ui-html.deb034b8b25e.js';
import {getNumberOfPossibleInnovationsForBuilding, getNumberOfUnlockedInnovationsForBuilding} from './innovations-system.b2a8c197b46e.js';
import {Innovations, PrefabBuildings, Resources} from './_game-data.edf2159c5424.js';
import {t} from './i18n.8124385e0815.js';


const inventoryBar = document.querySelector("#inventory-bar");
const inventory = document.querySelector("#inventory");

export function addToInventory(prefabId) {
    if (InventoryItems.some(item => item.prefabId === prefabId))
        return;

    if (!PrefabBuildings[prefabId]) {
        console.log("Tried to add non-existing building with the id " + prefabId);
        return;
    }

    if (PrefabBuildings[prefabId].isUnique) {
        if (UnlockedUniqueBuildings[prefabId]) {
            console.log("Tried to add a unique building that was already unlocked.");
            return;
        }
        else {
            const isFirstUnlock = !UnlockedUniqueBuildings.includes(prefabId);
            UnlockedUniqueBuildings.push(prefabId);
            if (isFirstUnlock) {
                document.dispatchEvent(new CustomEvent('OnUniqueBuildingUnlocked', { detail: { prefabId } }));
            }
        }
    }

    InventoryItems.unshift({prefabId: prefabId, affordable: checkIfInventoryItemIsAffordable(prefabId)});

    createNewInventoryItem(InventoryItems[0], true);
    const event = new CustomEvent('OnAddedItemToInventory', { detail: { prefabId } });
    document.dispatchEvent(event);
}

export function removeFromInventory(prefabId) {
    const index = InventoryItems.findIndex(item => item.prefabId === prefabId);
    if (index !== -1) {
        InventoryItems.splice(index, 1);
        redrawInventory();
    }
}

/* Scroll the inventory horizontally using the mouse wheel */
inventoryBar.addEventListener('wheel', (e) => {
    e.preventDefault();
    inventoryBar.scrollLeft += e.deltaY * 3;
}, { passive: false });

/* display the actual inventory */
function redrawInventory() {
    inventory.innerHTML = "";
    InventoryItems.forEach(item => {
        createNewInventoryItem(item, false);
    });
}

document.addEventListener('OnGameStartLate', function() {
    redrawInventory();
}, { once: true });

function hasUltimateInnovation(prefabId) {
    return UnlockedInnovations.some(innovationId => {
        const innovation = Innovations[innovationId];
        return innovation?.source === 'ultimate-building'
            && innovation.affectedBuildings?.includes(prefabId);
    });
}

function createNewInventoryItem(item, prepend) {
    let costLabel = generateCostLabel(PrefabBuildings[item.prefabId].cost);
    if (costLabel === '')
        costLabel = t('game.inventory.free');
    const newItemDOM = document.createElement("div");
    newItemDOM.classList.add("inventory-item");
    newItemDOM.dataset.prefabId = item.prefabId;
    if (item.affordable) {
        newItemDOM.classList.add("affordable");
    }
    if (hasUltimateInnovation(item.prefabId)) {
        newItemDOM.dataset.ultimateInnovation = '';
    }
    newItemDOM.dataset.possibleInnovations = getNumberOfPossibleInnovationsForBuilding(item.prefabId);
    newItemDOM.dataset.unlockedInnovations = getNumberOfUnlockedInnovationsForBuilding(item.prefabId);
    newItemDOM.dataset.prefabWidth = PrefabBuildings[item.prefabId].width;
    newItemDOM.dataset.prefabHeight = PrefabBuildings[item.prefabId].height;
    newItemDOM.dataset.tooltipKeys = '@building @cost';
    newItemDOM.innerHTML = `
            <div class="click-target">${createImage(PrefabBuildings[item.prefabId].imageName[0], "", `alt="${PrefabBuildings[item.prefabId].name}"`)}</div>
            <div class="cost">${costLabel}</div>
            <div class="name-wrap"><p class="name">${PrefabBuildings[item.prefabId].name} ${PrefabBuildings[item.prefabId].isUnique ? t('game.inventory.uniqueSuffix') : ""}</p></div>
            <div class="size-icon"></div>
            <div class="innovation-stars"></div>`;

    if (prepend)
        inventory.prepend(newItemDOM);
    else
        inventory.appendChild(newItemDOM);
}

function generateCostLabel(cost) {
    return cost.map(c => `<span class="affordable-${(CurrentResources[c.resource] >= c.value)}">${resourceIcon(Resources[c.resource],c.value)}</span>`).join(' ');
}


document.addEventListener('OnResourceChanged', function() {
    checkAllInventoryItemsForAffordability();
});

function checkAllInventoryItemsForAffordability() {
    for (let itemKey in InventoryItems) {
        const isAffordable = checkIfInventoryItemIsAffordable(InventoryItems[itemKey].prefabId);
        if (InventoryItems[itemKey].affordable !== isAffordable){
            InventoryItems[itemKey].affordable = isAffordable;
            redrawInventory();
        }
    }
}

function checkIfInventoryItemIsAffordable(buildingId) {
    const buildingCosts = PrefabBuildings[buildingId].cost;
    return Object.values(buildingCosts).every(cost => CurrentResources[cost.resource] >= cost.value);
}

export function checkIfInventoryItemExists(buildingId) {
    for (let itemKey in InventoryItems) {
        if (InventoryItems[itemKey].prefabId === buildingId)
            return true;
    }
    return false;
}


/* button to minimize the inventory */
const inventoryWrap = document.querySelector("#bottomscreen-bar");
const inventoryButton = inventoryWrap.querySelector("#bottomscreen-btn-inventory");

inventoryButton.addEventListener('click', () => {
    const event = new CustomEvent('OnInventoryMinimizationStateChange', { detail: { minimized: !inventoryWrap.classList.contains('minimized') } });
    document.dispatchEvent(event);
    inventoryWrap.classList.remove("not-toggled-yet");
    inventoryWrap.classList.toggle("minimized");
});


// Redraw the full inventory if an innovation is gained
document.addEventListener('OnInnovationAdded', () => {
    redrawInventory();
});

// Redraw the full inventory after placing an item
document.addEventListener('OnDroppedBuildingAnywhere', () => {
    redrawInventory();
});
