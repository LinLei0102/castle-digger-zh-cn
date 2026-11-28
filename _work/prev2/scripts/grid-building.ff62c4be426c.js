import {Buildings, CurrentResources, UnlockedInnovations} from './state.db96310d5d48.js';
import {getConstructionTimeAtDepth, getRewardPerDepth} from './building-rules-economy.d6949d99d4f3.js';
import {resourceIcon} from './ui-html.deb034b8b25e.js';
import {timeFormatDisplay} from './utils.147fef576016.js';
import {updatePersonAssignmentDisplay} from './person-token-representation.eb8b25f43945.js';
import {unassignPerson} from './person-assignment.7eb258fc9a93.js';
import {unassignAllWorkersFromBuilding} from './person-assignment-work.872ac5885504.js';
import {buildingPersonSlotCount, buildingPersonSlots} from './person-slots.85d2026f0bfb.js';
import {ensureBuildingTokenLayer} from './building-person-slot-renderer.933e6a8a5b32.js';
import {updateCountdownDisplay} from './countdown.0e600fba6daf.js';
import {Innovations, Resources, PrefabBuildings, decodeGameDataText} from './_game-data.edf2159c5424.js';
import {t} from './i18n.a04ffa4ca42e.js';


const rockCounters = {};
export function setTile(id, x, y, partOfLargerBuilding, buildingOriginX, buildingOriginY, skipConstruction, loadedFromSave, free) {

    const coords = `${x},${y}`;
    let previousBuilding = null;
    let previousCost = [];
    let previousPreviousCost = []; /* used to reset rock values if a tunnel construction is aborted */
    const prefab = PrefabBuildings[id];
    let { name, additionalClass, isEmpty, isRock, isUnique, width, height, slots, special, description, time: constructionTimeTotal} = prefab;
    let cost = structuredClone(prefab.cost);

    // x-axis is in sequential order to allow for individual tile transition overlays
    // y-axis is deterministic but is a bit unpredictable thanks to an offset
    let imageVariant = (x + y * 3) % PrefabBuildings[id].imageName.length;
    // Rock variants are simply iterated by count, not defined by position. Here, determinism is less important than visuals.
    if (PrefabBuildings[id].isRock) {
        if (!rockCounters[id]) rockCounters[id] = 0;
        rockCounters[id]++;
        imageVariant = rockCounters[id] % PrefabBuildings[id].imageName.length;
    }   

    const imageName = PrefabBuildings[id].imageName[imageVariant];
    const currentlySelectedRecipe = Buildings[coords].selectedRecipe ? Buildings[coords].selectedRecipe : 0;

    if (Buildings[coords]) {
        const { Element, ...cloneablePart } = Buildings[coords];
        previousBuilding = structuredClone(cloneablePart);
        previousPreviousCost = Buildings[coords].previousCost;
        previousCost = Buildings[coords].cost;
    }

    if (!skipConstruction && previousBuilding && loadedFromSave) {
        previousCost = previousBuilding?.previousCost;
    }

    constructionTimeTotal = getConstructionTimeAtDepth(y, constructionTimeTotal, isEmpty);

    if (isEmpty) {
        // deleting/reclaiming/excavating (=building an empty room) takes a fraction the construction time of the original room
        if (!previousBuilding?.isRock)
            constructionTimeTotal = Buildings[coords].constructionTimeTotal / 4;
        else if (previousBuilding)
            constructionTimeTotal = previousBuilding.constructionTimeTotal;
    }

    // very early game bonus for when you only have a single character
    if (CurrentResources.bedsUsage === 1)
        constructionTimeTotal *= 0.5;

    // Having construction time at 0 could lead to unexpected behaviour; set it to 10s
    // This is used as a shortcut for buildings like ruins that are "explored" and should not scale with building skill or depth
    if (prefab.constructionTimeTotal === 0)
        constructionTimeTotal = 10;


    // Construction names
    if (isEmpty && !skipConstruction) {
        let previousPrefabId;
        let previousBuildingWasRock;

        if (loadedFromSave) {
            previousPrefabId = Buildings[coords].previousBuildingId;
            previousBuildingWasRock = PrefabBuildings[previousPrefabId].isRock;
        }
        else {
            previousPrefabId = previousBuilding.prefabId;
            previousBuildingWasRock = previousBuilding.isRock;
        }

        if (!previousBuildingWasRock)
            name = PrefabBuildings[previousPrefabId].name;
        else if (previousPrefabId === 'rock-addon-mushroom')
            name = t('game.building.constructionName.collectingMushrooms');
        else if (previousPrefabId === 'rock-addon-coal')
            name = t('game.building.constructionName.miningCoal');
        else if (previousPrefabId === 'rock-addon-iron-ore')
            name = t('game.building.constructionName.miningIronOre');
        else if (previousPrefabId === 'rock-addon-silver-ore')
            name = t('game.building.constructionName.miningSilverOre');
        else if (previousPrefabId === 'rock-addon-gold-ore')
            name = t('game.building.constructionName.miningGoldOre');
        else if (previousPrefabId.includes('rock-addon-ruins'))
            name = t('game.building.constructionName.exploring');
    }

    // Randomize cost for rocks (of any kind, doesn't need to be made of stone)
    if (isRock) {
        if (!loadedFromSave) {
            // If a rock deconstruction is canceled, reset the cost to the previous cost
            if (PrefabBuildings[Buildings[coords].previousBuildingId]?.isRock) {
                cost = Buildings[coords].previousCost;
            }
            // If this rock is just added freshly, randomize its cost
            else {
                const baseWorth = PrefabBuildings[id].cost[0].value;
                cost[0].value = Math.floor(((Math.random() * baseWorth / 2 + baseWorth / 2) + 1) * getRewardPerDepth(y));
            }
        }
        else {
            cost = previousCost;
        }
    }

    // Create the new tile html element
    const buildingElement = !partOfLargerBuilding ? createBuildingHTML(name, width, height, slots, special, !skipConstruction, isEmpty, isRock, currentlySelectedRecipe) : '';

    // Adjust the position of the building element
    // buildingElement.style.position = "absolute";
    // buildingElement.style.left = "${x * cellWidth}px";
    // buildingElement.style.top = "${y * cellHeight}px";

    // Replace existing tile with new building
    // We clone everything from the prefab building because the skills of each instance might change with upgrades
    Buildings[coords].Element.innerHTML = buildingElement.innerHTML;
    Object.assign(Buildings[coords], {
        prefabId: id,
        x, y,
        partOfLargerBuilding,
        buildingOriginX,
        buildingOriginY,
        previousCost,
        previousPreviousCost,
        name: name,
        description: description,
        imageName: imageName,
        additionalClass: additionalClass,
        isEmpty: isEmpty,
        isRock: isRock,
        isUnique: isUnique,
        height: height,
        width: width,
        inConstruction: !skipConstruction,
        constructionTimeProgress: 0,
        constructionTimeTotal: constructionTimeTotal,
        slots: slots,
        cost: cost,
        previousBuildingId: previousBuilding?.prefabId,
        special: loadedFromSave ? Buildings[coords].special : structuredClone(special),
        selectedRecipe: currentlySelectedRecipe
    });

    if (isRock || partOfLargerBuilding)
        Buildings[coords].visualOverlays = [];

    Buildings[coords].Element.dataset.coords = x+','+y;
    Buildings[coords].Element.dataset.prefabId = id;
    Buildings[coords].Element.dataset.tooltipKeys = '@building';
    Buildings[coords].Element.dataset.height = height;
    Buildings[coords].Element.dataset.width = width;

    let previousAdditionalClass = '';
    if (Buildings[coords].previousBuildingId)
        previousAdditionalClass = PrefabBuildings[Buildings[coords].previousBuildingId].additionalClass;

    updateElementClasses(Buildings[coords].Element, id, isEmpty, partOfLargerBuilding, isRock, skipConstruction, additionalClass, previousAdditionalClass);

    if (!skipConstruction)
        updateConstructionUI(Buildings[coords], loadedFromSave);

    dispatchEvents(Buildings[coords], previousBuilding, skipConstruction, partOfLargerBuilding, isRock, loadedFromSave, free);

    return Buildings[coords];
}


function createBuildingHTML(name, width, height, slots, special, inConstruction, isEmpty, isRock, selectedRecipe) {
    const buildingElement = document.createElement("div");
    buildingElement.classList.add("building");

    const productionStorage = '<div class="production-storage"></div>';

    const schoolLessonForm = `
        <div class="school-wrap">
            <div class="school-setup">
                <div class="school-detail-cost">?</div>
                <button class="button-start-school push-button" data-action="building-school-start"><span>${t('game.building.school.teach')}</span></button>
            </div>
            <button class="abort-button" data-action="building-school-abort" data-tooltip-is-trivial="true" data-tooltip="${t('game.building.school.abortTooltip')}">↻</button>
            <div class="school-in-progress timer-wrap">
                <div class="time-left"><span class="counter">0</span></div>
            </div>
        </div>
    `;

    const visitorButton = `
        <div class="visitor-wrap">
            <button id="button-open-visitor-popup" class="push-button"><img src="#" id="visitor-btn-image"><span>${t('game.building.visitors.talk')}</span></button>
            <div class="visitor-stay-in-progress">
                <div class="time-left"><span class="counter">0</span></div>
            </div>            
            <button id="button-dismiss-visitor"  data-tooltip="${t('game.building.visitors.dismissTooltip')}"><svg xmlns="http://www.w3.org/2000/svg" height="48px" viewBox="0 -960 960 960" width="48px" fill="#e8eaed"><path d="m256-200-56-56 224-224-224-224 56-56 224 224 224-224 56 56-224 224 224 224-56 56-224-224-224 224Z"/></svg></button>
        </div>
    `;

    /* The canvas behind the grid owns every building's image, its empty-slot
     * column and its floating resource icons, so there is no <img> and no slot
     * column to put here - scripts/webgl-renderer-overlays.js draws all of them.
     * The building element itself carries the click action and the drop highlight. */
    const slotWrap = `
            <div class="person-slot-group person-slot-group--building person-slot-group__tokens"></div>
        `;
    const timerWrap = `
        <div class="timer-wrap">
            <span class="working-speed"></span>
            <div class="time-left"><span class="counter">0</span></div>
        </div>`;

    const issueIndicator = special.production
        ? `<span class="production-issue-indicator" hidden>(?)</span>`
        : '';
    const namePlate = (!isRock && (!isEmpty || inConstruction))
        ? `<div class="building-name">${name}${issueIndicator}</div>`
        : '';
    const productionRecipeSelector = special.production && !inConstruction
        ? createProductionRecipeSelectorHTML(special.production, selectedRecipe)
        : '';
    const abortButton = inConstruction
        ? `<button class="abort-button" data-tooltip="${t('game.building.abortConstructionTooltip')}" data-action="building-abort">↻</button>`
        : '';
    const nexusPanel = special.nexus
        ? `<div class="nexus-panel">${generateNexusButtons()}</div>`
        : '';

    buildingElement.innerHTML = `
        ${namePlate}
        ${productionRecipeSelector}
        ${inConstruction ? timerWrap  : ''}
        ${special.production ? productionStorage  : ''}
        ${special.school ? schoolLessonForm  : ''}
        ${special.visitorsHall ? visitorButton  : ''}
        ${abortButton}
        ${nexusPanel}
        ${slots > 0 || inConstruction ? slotWrap  : ''}
    `;

    return buildingElement;
}

function createProductionRecipeSelectorHTML(production, selectedRecipe) {
    const selectedRecipeData = production[selectedRecipe] ?? production[0];
    const recipeTooltip = selectedRecipeData
        ? t('game.production.changeTooltip', {description: createRecipeDescription(selectedRecipeData).replaceAll('"', '&quot;')})
        : t('game.production.change');
    return `<details class="recipe-selection-form dropdown production-gear" data-tooltip="${recipeTooltip}">
               <summary><span class="production-change-icon">${createRecipeIcon(production, selectedRecipe)}</span></summary>
               <ul>${generateRecipeOptions(production, selectedRecipe)}</ul>
           </details>`;
}

function createRecipeIcon(production, selectedRecipe) {
    const recipe = production[selectedRecipe] ?? production[0];
    return recipe ? resourceIcon(Resources[recipe.resource], '', false) : '';
}

/* Recipes can be added to an existing building by an innovation. The tile HTML
 * was built before the recipe existed, so its selection dropdown has to be
 * rebuilt without waiting for a reload. */
export function refreshBuildingRecipeSelector(building) {
    if (!building?.Element || !building.special?.production)
        return;

    if (!building.special.production[building.selectedRecipe])
        building.selectedRecipe = 0;

    const selectorHTML = createProductionRecipeSelectorHTML(building.special.production, building.selectedRecipe);
    const existingSelector = building.Element.querySelector('.recipe-selection-form');
    if (existingSelector) {
        existingSelector.outerHTML = selectorHTML;
        return;
    }

    const namePlate = building.Element.querySelector('.building-name');
    if (namePlate)
        namePlate.insertAdjacentHTML('afterend', selectorHTML);
    else
        building.Element.insertAdjacentHTML('afterbegin', selectorHTML);
}

document.addEventListener('OnInnovationAdded', function (event) {
    const innovation = Innovations[event.detail?.id];
    if (!innovation || innovation.target !== 'building' || !Array.isArray(innovation.affectedBuildings))
        return;

    for (const building of Object.values(Buildings)) {
        if (!building || building.partOfLargerBuilding || !innovation.affectedBuildings.includes(building.prefabId))
            continue;
        refreshBuildingRecipeSelector(building);
    }
});

export function setBuildingSlotCount(building, slotCount, gameWasJustInitialized = false) {
    building.slots = slotCount;
    if (!gameWasJustInitialized) {
        const slots = buildingPersonSlots(building);
        for (const personId of [...building.assignedWorkers]) {
            if (slots.slotOf(personId) < slotCount)
                continue;
            unassignPerson(personId);
            updatePersonAssignmentDisplay(personId, true);
        }
    }

    if (building.Element) {
        /* The empty slots are drawn by the canvas - the tile's slot count is all
         * scripts/webgl-renderer-overlays.js needs to place their circles - so there is
         * no column to build here. The token layer still has to exist, though, because
         * person tokens are appended to it. Buildings that started with no slots did
         * not get one when they were created, so an innovation that adds slots has to
         * create it before the first worker can be rendered. */
        let createdSlotWrap = false;
        if (buildingPersonSlotCount(building) > 0 && !building.Element.querySelector('.person-slot-group__tokens')) {
            ensureBuildingTokenLayer(building);
            createdSlotWrap = true;
        }

        if (createdSlotWrap) {
            for (const personId of building.assignedWorkers)
                updatePersonAssignmentDisplay(personId, false);
        }
    }
}

function createRecipeDescription(recipe) {
    let description = '<div class="wrapper">';
    for (let j in recipe.costResource) {
        description += resourceIcon(Resources[recipe.costResource[j]], recipe.costValue[j]) + " ";
    }
    description += "► " + resourceIcon(Resources[recipe.resource], recipe.baseValue ?? recipe.value) + "&nbsp;<span class='less-important'>(" + (recipe.baseTime ?? recipe.time) + "◴)</span>";
    description += "</div>";
    if (recipe.requirementVerbal)
        description += `<span class="small-font less-important">${recipe.requirementVerbal}</span>`;
    return description;
}

function generateRecipeOptions(production, selectedRecipe) {
    let selectionOptions = '';
    for (let index in production) {
        const currentlySelected = (Number(index) === Number(selectedRecipe)) ? "selected" : "";
        selectionOptions += `<li class="${currentlySelected}"><a href="javascript:void(0)" data-action="building-recipe-selected" data-index="${index}">${createRecipeDescription(production[index])}</a></li>`;
    }
    return selectionOptions;
}

function generateNexusButtons () {
    return `<button class="push-button" onclick="window.open('https://discord.gg/CxV8ftGfBZ', '_blank', 'noopener')"><span>${t('game.building.nexus.joinDiscord')}</span></button>
        <button id="reset-link" class="push-button"><span>${t('game.building.nexus.activate')}</span></button>`;
}

function hasUltimateInnovation(prefabId) {
    return UnlockedInnovations.some(innovationId => {
        const innovation = Innovations[innovationId];
        return innovation?.source === 'ultimate-building'
            && innovation.affectedBuildings?.includes(prefabId);
    });
}

function updateElementClasses(element, prefabId, isEmpty, partOfLargerBuilding, isRock, skipConstruction, additionalClass, previousAdditionalClass) {
    element.classList.remove("empty");
    element.classList.remove("part-of-larger-building");
    element.classList.remove("rock");
    element.classList.remove("rock-addon");
    element.classList.remove("production");
    element.classList.remove("producing-or-empty");
    delete element.dataset.ultimateInnovation;

    if (additionalClass !== '')
        element.classList.remove(...additionalClass.split(','));
    if (previousAdditionalClass !== '')
        element.classList.remove(previousAdditionalClass);

    if (isEmpty) {
        element.classList.add("empty");
    }
    if (partOfLargerBuilding) {
        element.classList.add("part-of-larger-building");
    }
    if (isRock) {
        element.classList.add("rock");
        if (prefabId !== "rock")
            element.classList.add("rock-addon");
    }
    if (!skipConstruction) {
        element.classList.add("in-construction");
    }
    if (PrefabBuildings[prefabId].special?.production) {
        element.classList.add("production");
        element.classList.add("producing-or-empty"); /* will be removed on when production is halted */
    }

    if (additionalClass !== '')
        element.classList.add(...additionalClass.split(','));

    if (!isEmpty && !isRock && !partOfLargerBuilding && prefabId && hasUltimateInnovation(prefabId))
        element.dataset.ultimateInnovation = '';
}
export function setBuildingNameText(building, text) {
    const namePlate = building.Element?.querySelector('.building-name');
    if (!namePlate)
        return;

    const textNode = Array.from(namePlate.childNodes).find(node => node.nodeType === 3);
    if (textNode)
        textNode.nodeValue = text;
    else
        namePlate.insertBefore(document.createTextNode(text), namePlate.firstChild);
}

export function updateConstructionNamePlate(building) {
    if (!building?.inConstruction)
        return;

    const total = Number(building.constructionTimeTotal) || 0;
    const progressPercent = total > 0
        ? Math.min(100, Math.floor(building.constructionTimeProgress / total * 100))
        : 0;
    /* A construction that replaces an existing building is a demolition: its
     * progress runs from 0 to 100, so the nameplate counts the remaining
     * structure down from 100 to 0 instead. */
    const previousPrefab = building.previousBuildingId
        ? PrefabBuildings[building.previousBuildingId]
        : null;
    const isDemolition = previousPrefab && !previousPrefab.isRock && !previousPrefab.isEmpty;
    const percent = isDemolition ? 100 - progressPercent : progressPercent;
    setBuildingNameText(building, t('game.building.nameProgress', {name: decodeGameDataText(building.name), percent}));
}

function updateConstructionUI(building, loadedFromSave) {
    const counter = building.Element.querySelector(".timer-wrap .time-left .counter");
    counter.innerHTML = timeFormatDisplay(building.constructionTimeTotal, counter, 120).toString();
    updateCountdownDisplay(building.Element.querySelector(".timer-wrap .time-left"), 0, building.constructionTimeTotal);
    updateConstructionNamePlate(building);
    building.slots = 1; // All constructions have exactly 1 slot until the construction is finished.
    if (!loadedFromSave)
        unassignAllWorkersFromBuilding(building);
}

function dispatchEvents(building, previousBuilding, skipConstruction, partOfLargerBuilding, isRock, loadedFromSave, free) {
    if (!skipConstruction) {
        building.Element.classList.remove("effect-new"); /* remove new effect so the construction doesn't receive new effect if the previous tunnel still has it */
        const event = new CustomEvent('OnBuildingConstruction', { detail: {building: building, loadedFromSave: loadedFromSave, free: Boolean(free)} });
        document.dispatchEvent(event);
    }

    if (!partOfLargerBuilding && !isRock) {
        const event = new CustomEvent('OnBuildingChange', {detail: {newBuilding: building, previousBuilding: previousBuilding, loadedFromSave: loadedFromSave}});
        document.dispatchEvent(event);
    }
}