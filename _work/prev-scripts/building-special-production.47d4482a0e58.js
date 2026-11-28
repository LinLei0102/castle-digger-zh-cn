import {Buildings, CurrentResources} from './state.db96310d5d48.js';
import {resourceIcon} from './ui-html.deb034b8b25e.js';
import {addResource, removeResource} from './resource-system.877ce7ae0dc5.js';
import {Resources, PrefabBuildings} from './_game-data.edf2159c5424.js';
import {getVicinityBuildings} from './building-rules-grid.490482464cef.js';
import {
    getBuildingAttribute,
    recalculateBuildingTarget
} from './bonus-system.da67e477d9d1.js';
import {t} from './i18n.8124385e0815.js';


function getAssignedWorkerSkill(building) {
    if (building.productionWorkerSkill === undefined)
        recalculateBuildingTarget(building, 'production.workerSkill');
    return getBuildingAttribute(building, 'production.workerSkill') ?? 0;
}

const fullStorageBuildings = new Set();
function progressAllProducers(steps) {
    buildingLoop: for (const building of Object.values(Buildings)) {
        if (building.inConstruction || !building.special.production || building.partOfLargerBuilding) {
            setProducerIssue(building, '');
            setProducerEfficiency(building, '');
            continue;
        }

        if (!building.Element) {
            console.warn('Building Element not found - this is weird.');
            continue;
        }

        if (!building.special.production[building.selectedRecipe])
            building.selectedRecipe = 0;
        const recipe = building.special.production[building.selectedRecipe];
        const currentRecipeClone = {
            ...recipe,
            costResource: [...recipe.costResource],
            costValue: [...recipe.costValue],
            requiredVicinityBonuses: [...recipe.requiredVicinityBonuses],
            requiredVicinityBuildings: [...(recipe.requiredVicinityBuildings || [])]
        };
        
        if (building.assignedWorkers.length === 0 || currentRecipeClone.baseWorkingSkill > 0)
            building.Element.classList.add('producing-or-empty');

        // Do not process this production if another production has items in storage
        // for (const anyProductionIndex in building.special.production) {
        //     const anyProduction = building.special.production[anyProductionIndex];
        //     if (anyProduction.currentStorage > 0 && Number(anyProductionIndex) !== Number(building.selectedRecipe)) {
        //         building.Element.dataset.tooltipProducerStatus = "Storage occupied";
        //         updateStatusDescription(building, currentRecipeClone, "Storage occupied by different recipe");
        //         continue buildingLoop;
        //     }
        // }

        currentRecipeClone.ready = currentRecipeClone.currentStorage > 0;


        let assignedWorkerSkill = getAssignedWorkerSkill(building);

        if (currentRecipeClone.baseWorkingSkill > 0)
            assignedWorkerSkill += Number(currentRecipeClone.baseWorkingSkill);

        const prefabRecipe = PrefabBuildings[building.prefabId]?.special?.production?.[building.selectedRecipe] ?? currentRecipeClone;
        const totalPrefabTime = prefabRecipe.baseTime ?? prefabRecipe.time ?? currentRecipeClone.time;
        const efficiency = assignedWorkerSkill === 0 || !currentRecipeClone.time
            ? 0
            : Math.round(assignedWorkerSkill * 100 * (totalPrefabTime / currentRecipeClone.time));
        setProducerEfficiency(building, t('game.production.efficiency', {percent: efficiency}), assignedWorkerSkill);

        // Do not process this production if a required vicinityBonus is missing.
        reqBonusLoop: for (const reqBonusIndex in currentRecipeClone.requiredVicinityBonuses) {
            for (const bonusIndex in building.special.vicinityBonuses) {
                if (currentRecipeClone.requiredVicinityBonuses[reqBonusIndex] === building.special.vicinityBonuses[bonusIndex].name)
                    continue reqBonusLoop;
            }
            building.Element.dataset.tooltipProducerStatus = t('game.production.missingRequiredBuilding');
            updateStatusDescription(building, currentRecipeClone, t('game.production.missingRequiredBuilding'));
            continue buildingLoop;
        }

        if (currentRecipeClone.requiredVicinityBuildings.length > 0) {
            const nearbyPrefabIds = getVicinityBuildings(building).map(neighbour => neighbour.prefabId);
            for (const requiredBuilding of currentRecipeClone.requiredVicinityBuildings) {
                if (nearbyPrefabIds.includes(requiredBuilding))
                    continue;
                building.Element.dataset.tooltipProducerStatus = t('game.production.missingRequiredBuilding');
                updateStatusDescription(building, currentRecipeClone, t('game.production.missingRequiredBuilding'));
                continue buildingLoop;
            }
        }


        // halt progress if the required items are not met
        for (let i = 0; i < currentRecipeClone.costResource.length; i++) {
            if (CurrentResources[currentRecipeClone.costResource[i]] < currentRecipeClone.costValue[i]) {
                building.Element.dataset.tooltipProducerStatus = t('game.production.notEnoughResource', {resource: Resources[currentRecipeClone.costResource[i]].name.toLowerCase()});
                updateStatusDescription(building, currentRecipeClone, t('game.production.notEnoughResource', {resource: Resources[currentRecipeClone.costResource[i]].name.toLowerCase()}));
                continue buildingLoop;
            }
        }

        // Production is fast-forwarded if the game is loaded to make it appear like the building was operating while the game was offline
        let missedIterationsWhileOffline = Math.floor(steps / currentRecipeClone.time * assignedWorkerSkill);
        if (missedIterationsWhileOffline > (currentRecipeClone.maxStorage - currentRecipeClone.currentStorage) / currentRecipeClone.value)
            missedIterationsWhileOffline = Math.floor((currentRecipeClone.maxStorage - currentRecipeClone.currentStorage) / currentRecipeClone.value);

        // Used as a multiplier, so it should never be lower than 1
        if (missedIterationsWhileOffline <= 1)
            missedIterationsWhileOffline = 1;

        // limit fast-forward production if the required resources are not met fully
        for (let i = 0; i < currentRecipeClone.costResource.length; i++) {
            if (CurrentResources[currentRecipeClone.costResource[i]] < currentRecipeClone.costValue[i] * missedIterationsWhileOffline) {
                missedIterationsWhileOffline = Math.floor(CurrentResources[currentRecipeClone.costResource[i]] / currentRecipeClone.costValue[i]);
            }
        }

        // halt progress if the storage is full
        if (currentRecipeClone.currentStorage >= currentRecipeClone.maxStorage) {
            building.Element.dataset.tooltipProducerStatus = t('game.production.fullStorage');
            currentRecipeClone.ready = true;
            updateStatusDescription(building, currentRecipeClone, t('game.production.fullStorage'));
            const fullStorageKey = `${building.x}-${building.y}-${currentRecipeClone.id}`;

            if (!fullStorageBuildings.has(fullStorageKey)) {
                fullStorageBuildings.add(fullStorageKey);
                document.dispatchEvent(new CustomEvent('OnBuildingProductionFull', {detail: {building}}));
            }

            continue buildingLoop;
        }

        updateStatusDescription(building, currentRecipeClone, "");

        if (currentRecipeClone.progress < currentRecipeClone.time - 1 && missedIterationsWhileOffline <= 1) {
            building.Element.classList.remove("production-finished");
            building.Element.classList.add('producing-or-empty');
            building.special.production[building.selectedRecipe].progress += assignedWorkerSkill * steps;

            if (assignedWorkerSkill === 0)
                setProducerIssue(building, t('ui.general.noWorker'));
        } else if (currentRecipeClone.currentStorage < currentRecipeClone.maxStorage && assignedWorkerSkill > 0) {
            const consumedResources = [];
            for (let i = 0; i < currentRecipeClone.costResource.length; i++) {
                // We already checked above, that only as many iterations are done, as costResources exist
                const amount = currentRecipeClone.costValue[i] * missedIterationsWhileOffline;
                removeResource(currentRecipeClone.costResource[i], amount);
                if (amount > 0)
                    consumedResources.push({resource: currentRecipeClone.costResource[i], amount});
            }
            if (consumedResources.length > 0) {
                document.dispatchEvent(new CustomEvent('OnProductionConsumed', {
                    detail: {building, resources: consumedResources}
                }));
            }

            const producedAmount = Math.floor(Number(currentRecipeClone.value) * missedIterationsWhileOffline);
            building.special.production[building.selectedRecipe].currentStorage += producedAmount;
            building.special.production[building.selectedRecipe].progress = 0;
            building.special.production[building.selectedRecipe].ready = true;

            if (producedAmount > 0) {
                document.dispatchEvent(new CustomEvent('OnProductionProduced', {
                    detail: {building, resource: currentRecipeClone.resource, amount: producedAmount}
                }));
            }
        }

        // Only the first valid production is progressed.
        continue buildingLoop;
    }
}

function setProducerIssue(building, productionIssue) {
    if (!building?.Element)
        return;

    if (productionIssue)
        building.Element.dataset.tooltipProducerStatus = productionIssue;
    else
        delete building.Element.dataset.tooltipProducerStatus;

    /* Buildings that gain production through an innovation were created
     * without an issue indicator, so add one lazily. */
    let indicator = building.Element.querySelector('.production-issue-indicator');
    if (!indicator && building.special?.production) {
        const namePlate = building.Element.querySelector('.building-name');
        if (namePlate) {
            indicator = document.createElement('span');
            indicator.className = 'production-issue-indicator';
            indicator.hidden = true;
            namePlate.append(indicator);
        }
    }
    if (indicator) {
        indicator.hidden = !productionIssue;
        indicator.textContent = productionIssue === t('game.production.fullStorage') ? t('game.production.indicatorFull') : '(?)';
    }

    if (productionIssue)
        building.Element.classList.remove('producing-or-empty');
}

function setProducerEfficiency(building, efficiency, skill) {
    if (!building?.Element)
        return;

    if (efficiency) {
        building.Element.dataset.tooltipProducerEfficiency = efficiency;
        building.Element.dataset.tooltipProducerSkill = String(skill ?? 0);
    }
    else {
        delete building.Element.dataset.tooltipProducerEfficiency;
        delete building.Element.dataset.tooltipProducerSkill;
    }
}

function updateStatusDescription(building, currentRecipe, productionIssue) {
    if (!currentRecipe)
        return;

    if (!building.Element){
        console.warn('Tried to update status description for building without element.', building);
        return;
    }

    setProducerIssue(building, productionIssue);
    updateOverlay(building, currentRecipe);
}


const storageCache = new Map();
function updateOverlay(building, currentRecipe) {
    if (currentRecipe.currentStorage > 0)
        currentRecipe.ready = true;

    // If the recipe is not ready, clean up
    if (currentRecipe.ready === false) {
        if (building.Element.classList.contains("production-ready")) {
            building.Element.classList.remove("production-ready");
        }
    }

    const productionStorageDisplay = building.Element.querySelector(".production-storage");
    const { currentStorage, maxStorage, resource } = currentRecipe;

    // Generate a unique key for caching using the building coordinates and recipe ID
    const cacheKey = `${building.x}-${building.y}-${currentRecipe.id}`;

    // Retrieve cached values
    const cached = storageCache.get(cacheKey);

    // Compare with cached values; if unchanged, return early
    if (cached && cached.currentStorage === currentStorage && cached.maxStorage === maxStorage) {
        return;
    }

    // Update the cache with new values
    storageCache.set(cacheKey, { currentStorage, maxStorage });

    /* The floating icons are not built here: the canvas draws them, and
     * scripts/webgl-renderer-overlays.js collapses the same storage into the same
     * icons. The only DOM is the storage label, which is text. */

    // Update the DOM once
    if (productionStorageDisplay)
        productionStorageDisplay.innerHTML = `<span class='label'>${currentStorage}/${maxStorage}</span>`;

    // Batch class updates
    building.Element.classList.add("production-ready");

    document.dispatchEvent(new CustomEvent('OnProductionOverlayUpdated', {detail: {building: building}}));
}


document.addEventListener('OnProductionValueRecalculated', function (event) {
    const building = event.detail.building;
    if (!building.special.production || !building.Element)
        return;
    updateStatusDescription(building, building.special.production[building.selectedRecipe], "");
});

document.addEventListener('click', function (event) {
    document.querySelectorAll('.recipe-selection-form[open]').forEach(dropdown => {
        if (!dropdown.contains(event.target))
            dropdown.removeAttribute('open');
    });
}, true);

document.addEventListener('contextmenu', function () {
    document.querySelectorAll('.recipe-selection-form[open]').forEach(dropdown => {
        dropdown.removeAttribute('open');
    });
}, true);

// Add functionality to recipe selection dropdown
document.addEventListener('OnTileBtnRecipeChangeClick', function (event) {
    const selectionDropdown = event.detail.element.closest('.recipe-selection-form');
    if (!selectionDropdown) return;
    const selectionDropdownOptions = selectionDropdown.querySelectorAll('li>a');
    if (!selectionDropdownOptions) return;

    const building = Buildings[event.detail.x+','+event.detail.y];
    if (!building) return;

    building.selectedRecipe = event.detail.element.dataset.index;
    selectionDropdownOptions.forEach(opt => {
        opt.parentElement.classList.remove("selected");
    });
    event.detail.element.parentElement.classList.add("selected");
    selectionDropdown.dataset.tooltip = t('game.production.changeTooltip', {description: event.detail.element.innerHTML});
    selectionDropdown.removeAttribute('open');

    const gearIcon = building.Element?.querySelector('.production-change-icon');
    const selectedRecipe = building.special.production[building.selectedRecipe];
    if (gearIcon && selectedRecipe)
        gearIcon.innerHTML = resourceIcon(Resources[selectedRecipe.resource], '', false);

    updateStatusDescription(building, building.special.production[building.selectedRecipe], "");
});


function tryClaimResources(event) {
    const { x, y } = event.detail;
    const building = Buildings[`${x},${y}`];
    const { buildingOriginX: originX, buildingOriginY: originY } = building;
    const buildingSpecial = Buildings[`${originX},${originY}`].special;

    if (!buildingSpecial.production)
        return;

    const bonusAmount = Number(event.detail.bonusAmount) || 0;
    let bonusRemaining = bonusAmount;

    for (const productionIndex in building.special.production) {
        const production = building.special.production[productionIndex];
        if (production.currentStorage > 0) {
            const {resource, currentStorage} = production;
            // The lifter bonus is a single amount for this collection, not one
            // per recipe that happens to have stored resources.
            const claimedAmount = currentStorage + bonusRemaining;
            bonusRemaining = 0;
            addResource(resource, claimedAmount);
            production.currentStorage = 0;
            const cacheKey = `${building.x}-${building.y}-${production.selectedRecipe}`;
            fullStorageBuildings.delete(cacheKey);
            storageCache.delete(cacheKey);
            document.dispatchEvent(new CustomEvent('OnProducerResourcesClaimed', {detail: {building: Buildings[`${originX},${originY}`], resource: resource, amount: claimedAmount}}));
            if (event.type === 'OnTileBtnClaimResources') {
                document.dispatchEvent(new CustomEvent('OnLifterCollected', {
                    detail: {building: Buildings[`${originX},${originY}`], resource, amount: claimedAmount}
                }));
            }
        }
    }
}

document.addEventListener('OnTick', function () {
    progressAllProducers(1);
});
document.addEventListener('OnTickFastForward', function (e) {
    progressAllProducers(e.detail.seconds);
});
document.addEventListener('OnProducerResourcesClaimed', function () {
    progressAllProducers(0);
});
document.addEventListener('OnTileClick', tryClaimResources);
document.addEventListener('OnTileBtnClaimResources', tryClaimResources);

