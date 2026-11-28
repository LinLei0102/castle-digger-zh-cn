import {Adventures, Buildings, CurrentTutorialStage, InventoryItems, Persons} from './state.db96310d5d48.js';
import {getElementAbsolutePosition} from './dom-lookup.2e4a36266c22.js';
import {screenToWorldLayout} from './camera.cb3151c166c3.js';
import {getStage} from './overworld-structures-system.e3cb8dbafd8f.js';
import {t} from './i18n.8124385e0815.js';


const directionImageMap = new Map();
directionImageMap.set('right-long', 'images/onboarding-arrow-right-long.svg');
directionImageMap.set('left', 'images/onboarding-arrow-left.svg');
directionImageMap.set('right', 'images/onboarding-arrow-right.svg');
directionImageMap.set('down-slightly-right', 'images/onboarding-arrow-down-slightly-right.svg');
directionImageMap.set('top', 'images/onboarding-arrow-top.svg');
directionImageMap.set('down', 'images/onboarding-arrow-down.svg');

const uiLayer = document.getElementById("ui-layer");
const uiLayerWorld = document.getElementById("ui-layer-world-space");
let currentOnboardingStep = 0;
let currentArrows = [];
let purgedArrows = [];

let onboardingSteps = null;

let onboardingStateMachine = null;
document.addEventListener('OnGameStart', () => {
    if (CurrentTutorialStage > 3) {
        currentOnboardingStep = -1;
        if (onboardingStateMachine)
            onboardingStateMachine.destroy();
        return;
    }

    onboardingSteps = getOnboardingSteps();

    onboardingStateMachine = new OnboardingStateMachine();
    updateOnboardingArrows();
});

function getOnboardingSteps() {
    return {
        0: [{text: t('ui.onboarding.step.initial'), direction: 'right-long', positionKey: 'message-list', parent: uiLayer, hasCloseBtn: true, htmlId: 'onboarding-initial-message'}],
        1: [{text: t('ui.onboarding.step.demolishTool'), direction: 'down-slightly-right', positionKey: 'build-tool-demolish', parent: uiLayer}],
        2: [{text: t('ui.onboarding.step.wineCellar'), direction: 'down', positionKey: 'wine-cellar', parent: uiLayerWorld}],
        3: [{text: t('ui.onboarding.step.dragPortrait'), direction: 'left', positionKey: 'person-ruler-0', parent: uiLayer},
            {text: t('ui.onboarding.step.dropWorker'), direction: 'top', positionKey: 'wine-cellar', parent: uiLayerWorld}],
        // 4 is empty
        5: [{text: t('ui.onboarding.step.openInventory'), direction: 'down', positionKey: 'inventory-button', parent: uiLayer}],
        10: [{text: t('ui.onboarding.step.claimReward'), direction: 'right', positionKey: 'message-list-low', parent: uiLayer}],
        11: [{text: t('ui.onboarding.step.openBlueprints'), direction: 'down', positionKey: 'inventory-button', parent: uiLayer}],
        12: [{text: t('ui.onboarding.step.dragBlueprint'), direction: 'left', positionKey: 'inventory-building-bedroom', parent: uiLayer, htmlId: 'onboarding-inventory-building-bedroom'},
            {text: t('ui.onboarding.step.dropTile'), direction: 'down', positionKey: 'first-empty-tile', parent: uiLayerWorld}],
        13: [{text: t('ui.onboarding.step.assignWorker'), direction: 'top', positionKey: 'person-ruler-0', parent: uiLayer}],
        // 14 is empty
        20: [{text: t('ui.onboarding.step.claimRuins'), direction: 'down', positionKey: 'camp-action', parent: uiLayerWorld}],
        21: [{text: t('ui.onboarding.step.constructCamp'), direction: 'down', positionKey: 'camp-action', parent: uiLayerWorld}],
        22: [{text: t('ui.onboarding.step.enterCamp'), direction: 'down', positionKey: 'camp', parent: uiLayerWorld}],
        23: [{text: t('ui.onboarding.step.chooseAdventure'), parent: 'adventure-ui', centered: true, placement: 'bottom', hasArrow: false}],
        24: [{text: t('ui.onboarding.step.assignCharacter'), parent: 'adventure-modal-ui', centered: true, placement: 'bottom', hasArrow: false}],
        25: [{text: t('ui.onboarding.step.startAdventure'), parent: 'adventure-modal-ui', centered: true, placement: 'bottom', hasArrow: false}],
        26: [{text: t('ui.onboarding.step.watchAdventure'), parent: 'adventure-ui', centered: true, placement: 'bottom', hasArrow: false}],
        27: [{text: t('ui.onboarding.step.underway'), direction: 'right', positionKey: 'message-list', parent: uiLayer}],
        28: [{text: t('ui.onboarding.step.readReport'), direction: 'right', positionKey: 'message-list', parent: uiLayer}],
        // 29 is empty (waiting for the tutorial to advance)
        30: [{text: t('ui.onboarding.step.alwaysClaim'), direction: 'right', positionKey: 'message-list-low', parent: uiLayer}],
        31: [{text: t('ui.onboarding.step.digRock'), direction: 'down', positionKey: 'first-rock-tile', parent: uiLayerWorld},
            {text: t('ui.onboarding.step.constructQuarters'), direction: 'left', positionKey: 'inventory-building-quarters', parent: uiLayer, htmlId: 'onboarding-inventory-building-quarters'}],
        32: [{text: t('ui.onboarding.step.digRock'), direction: 'top', positionKey: 'first-rock-tile', parent: uiLayerWorld}],
        33: [{text: t('ui.onboarding.step.constructQuarters'), direction: 'left', positionKey: 'inventory-building-quarters', parent: uiLayer, htmlId: 'onboarding-inventory-building-quarters'}]
        // 99 is empty
    };
}

const CAMP_STRUCTURE_ID = 'overworld-structure-camp';
const ADVENTURE_STEP_WAITING = 29;

function adventuresUiIsOpen() {
    return document.getElementById('adventure-poi-wrap') !== null;
}

function adventureModalIsOpen() {
    return document.querySelector('.ui-element-content.adventures-modal-content') !== null;
}

// Where the adventure onboarding has to be, given how far the player already got.
// This is what makes an early upgrade skip the steps it made obsolete.
function getAdventureOnboardingTarget() {
    const campStage = getStage(CAMP_STRUCTURE_ID);
    if (campStage < 1)
        return 20;
    if (campStage < 2)
        return 21;

    if (Object.keys(Persons).filter(id =>
        Persons[id].assignment !== 'pending'
        && Persons[id].assignment !== 'removed'
    ).length > 1)
        return ADVENTURE_STEP_WAITING;

    const uiIsOpen = adventuresUiIsOpen();

    if (questHasState('completed'))
        return 28;
    if (questHasState('started'))
        return uiIsOpen ? 26 : 27;

    const stagedAdventure = stagedQuest();
    if (stagedAdventure) {
        if (!uiIsOpen)
            return 22;
        if (!adventureModalIsOpen())
            return 23;
        return stagedAdventure.assignedPersonIds?.length > 0 ? 25 : 24;
    }

    return uiIsOpen ? 23 : 22;
}

function hasSurvivors() {
    return Object.keys(Persons).filter(id =>
        Persons[id].assignment !== 'pending'
        && Persons[id].assignment !== 'removed'
    ).length > 1;
}

function questAdventures() {
    return Object.values(Adventures).filter(adventure => adventure && adventure.type !== 'minor');
}

function questHasState(state) {
    return questAdventures().some(adventure => adventure.state === state);
}

function stagedQuest() {
    return questAdventures().find(adventure => adventure.state === 'staged') ?? null;
}

function stagedQuestHasPerson() {
    return (stagedQuest()?.assignedPersonIds?.length ?? 0) > 0;
}

function isQuestAdventure(adventureId) {
    const adventure = Adventures[adventureId];
    return !!adventure && adventure.type !== 'minor';
}

document.addEventListener('OnMessageAccepted', (event) => {
    if (event.detail.manualRemovalId !== 'tutorial')
        return;

    if (CurrentTutorialStage > 4 )
        return;

    if (currentOnboardingStep < CurrentTutorialStage * 10)
        setOnboardingStep(CurrentTutorialStage * 10);
});

function setOnboardingStep(step) {
    if (step === 20 && CurrentTutorialStage === 2)
        step = getAdventureOnboardingTarget();

    if (step === 1) {
        const bottomscreenBar = document.getElementById('bottomscreen-bar');
        if (bottomscreenBar.classList.contains('minimized')) {
            bottomscreenBar.classList.remove('minimized', 'not-toggled-yet');
            document.dispatchEvent(new CustomEvent('OnInventoryMinimizationStateChange', {detail: {minimized: false}}));
        }
    }

    currentOnboardingStep = step;
    if (onboardingStateMachine)
        onboardingStateMachine.currentStep = step;
    updateOnboardingArrows();
}

function updateOnboardingArrows() {
    // Delete old arrows
    for (const arrow of currentArrows) {
        arrow.remove();
    }
    currentArrows = [];

    if (CurrentTutorialStage >= 4 )
        return;

    if (!onboardingSteps)
        return;

    // Add current arrows
    if (onboardingSteps[currentOnboardingStep]) {
        for (const arrowData of onboardingSteps[currentOnboardingStep]) {
            if (purgedArrows.includes(arrowData.htmlId))
                continue;

            const parent = resolveOnboardingParent(arrowData.parent);
            if (!parent)
                continue;

            const position = arrowData.centered ? null : getPosition(arrowData.positionKey);
            addOnboardingArrow(arrowData.text, arrowData.direction, position, parent,
                arrowData.hasCloseBtn, arrowData.htmlId, arrowData.hasArrow !== false, arrowData.centered === true,
                arrowData.placement);
        }
    }
}

// Most hints live in one of the two UI layers, but some belong inside a specific
// UI element so they move, clip and disappear with it.
function resolveOnboardingParent(parent) {
    if (parent === 'adventure-ui') {
        return document.querySelector('[data-ui-element-id="ui-element-adventure"]') ??
            document.querySelector('.ui-element-content.adventures')?.closest('.ui-element') ??
            null;
    }
    if (parent === 'adventure-modal-ui') {
        return document.querySelector('.ui-element-content.adventures-modal-content')?.closest('.ui-element') ??
            null;
    }
    return parent;
}

document.addEventListener('OnCameraZoomChanged', () => {
    if (!Buildings['1,0'])
        return;
    updateOnboardingArrows();
});

function getPosition(positionKey) {
    let pos = null;
    const inventoryIsMinimized = document.getElementById('bottomscreen-bar').classList.contains('minimized');
    const inventoryHeight = getElementAbsolutePosition(document.getElementById('inventory-bar')).height;
    switch (positionKey) {
        case 'screen-center':
            return {x: window.innerWidth / 2, y: window.innerHeight / 2};
        case 'wine-cellar':
            pos = getElementAbsolutePosition(Buildings['1,0'].Element);
            return {x: window.scrollX + pos.left + pos.width / 2, y: window.scrollY + pos.top + pos.height / 2 + 10};
        case 'build-tool-demolish': {
            const button = document.querySelector('[data-build-tool="demolish"]');
            if (!button)
                return {x: window.innerWidth - 40, y: window.innerHeight / 2};
            pos = getElementAbsolutePosition(button);
            return {x: pos.left, y: pos.top + pos.height / 2};
        }
        case 'person-ruler-0':
            pos = getElementAbsolutePosition(document.getElementById('unassigned-people'));
            return {x: pos.left + 50, y: pos.top + pos.height / 2};
        case 'message-list':
            pos = getElementAbsolutePosition(document.getElementById('message-list'));
            return {x: pos.left - 10, y: pos.top + 20};
        case 'message-list-low':
            pos = getElementAbsolutePosition(document.getElementById('message-list'));
            return {x: pos.left - 10, y: pos.top + 80};
        case 'inventory-button':
            pos = getElementAbsolutePosition(document.getElementById('bottomscreen-btn-inventory'));
            return {x: pos.left + pos.width / 2, y: pos.top + ((inventoryIsMinimized) ? 0 : inventoryHeight)};
        case 'inventory-building-bedroom':
            // approximation, because the actual inventory item may not exist yet
            pos = getElementAbsolutePosition(document.getElementById('inventory-bar'));
            return {x: pos.left + inventoryHeight - 10, y: pos.top + pos.height / 2 - ((inventoryIsMinimized) ? inventoryHeight : 0)};
        case 'inventory-building-quarters':
            // approximation, because the actual inventory item may not exist yet
            pos = getElementAbsolutePosition(document.getElementById('inventory-bar'));
            return {x: pos.left + inventoryHeight - 10, y: pos.top + pos.height / 2 - ((inventoryIsMinimized) ? inventoryHeight : 0)};
        case 'first-empty-tile':
            for (const building of Object.values(Buildings)) {
                if (building.buildingOriginY !== 0 || building.buildingOriginX < 2)
                    continue;
                if (building.isEmpty) {
                    pos = getElementAbsolutePosition(building.Element);
                    return {x: window.scrollX + pos.left + pos.width / 2 + 25, y: window.scrollY + pos.top + pos.height / 2};
                }
            }
            return {x: window.innerWidth / 2, y: window.innerHeight / 2}; // fallback
        case 'first-rock-tile':
            for (const building of Object.values(Buildings)) {
                if (building.buildingOriginY > 1 || building.buildingOriginX > 5 || building.buildingOriginX === 0)
                    continue;
                if (building.prefabId === 'rock') {
                    pos = getElementAbsolutePosition(building.Element);
                    return {x: window.scrollX + pos.left + pos.width / 2, y: window.scrollY + pos.top + pos.height / 2};
                }
            }
            return {x: window.innerWidth / 2, y: window.innerHeight / 2}; // fallback
        case 'camp':
            return elementCenter(document.querySelector('.overworld-structure[data-structure-id="overworld-structure-camp"]'));
        case 'camp-action': {
            const campUpgradeButton = document.querySelector(
                '#overworld-structure-upgrade .btn-overworld-structure-upgrade[data-structure-id="overworld-structure-camp"]'
            );
            return elementCenter(campUpgradeButton ??
                document.querySelector('.overworld-structure[data-structure-id="overworld-structure-camp"]'));
        }
        default:
            console.error('Unknown position key during onboarding: ' + positionKey);
            return {x: 0, y: 0};
    }
}

function elementCenter(element) {
    if (!element)
        return {x: window.innerWidth / 2, y: window.innerHeight / 2};

    const pos = getElementAbsolutePosition(element);
    return {x: pos.left + pos.width / 2, y: pos.top + pos.height / 2};
}


function addOnboardingArrow(text, directionKey, position, parent = uiLayer, hasCloseBtn = false, htmlId = null, hasArrow = true, centered = false, placement = null) {
    const newArrow = createHtml(text, directionKey, hasCloseBtn, htmlId, hasArrow, centered, placement);

    if (!centered) {
        const worldPosition = (parent === uiLayerWorld)
            ? screenToWorldLayout(position.x, position.y)
            : position;

        newArrow.style.left = worldPosition.x + "px";
        newArrow.style.top = worldPosition.y + "px";
    }
    parent.appendChild(newArrow);
    currentArrows.push(newArrow);
}

function createHtml(text, directionKey, hasCloseBtn, htmlId = null, hasArrow = true, centered = false, placement = null) {
    const newArrow = document.createElement('div');
    newArrow.classList.add('onboarding-arrow');
    if (centered) {
        newArrow.classList.add('centered');
        if (placement)
            newArrow.classList.add(placement);
    } else {
        newArrow.classList.add(directionKey);
    }
    if (htmlId)
        newArrow.id = htmlId;
    if (hasCloseBtn)
        newArrow.onclick = () => {
            newArrow.remove();
            purgedArrows.push(newArrow.id);
        }
    newArrow.innerHTML = `
        <div class="onboarding-arrow-label">${text}${hasCloseBtn ? '<button class="close" data-tooltip="' + t('ui.onboarding.dismiss') + '"><svg xmlns="http://www.w3.org/2000/svg" height="60px" viewBox="0 -960 960 960" width="60px" fill="#ffffff"><path d="m291-240-51-51 189-189-189-189 51-51 189 189 189-189 51 51-189 189 189 189-51 51-189-189-189 189Z"></path></svg></button>' : ''}</div>
        ${hasArrow ? `<div class="arrow" draggable="false">
            <img src="${directionImageMap.get(directionKey)}"/>
        </div>` : ''}
        
    `;
    return newArrow;
}


// ############## ONBOARDING STEP PROGRESSION #############

class OnboardingStateMachine {
    constructor() {
        this.currentStep = 0;
        this.eventListeners = [];
        this.transitions = [];
        this.setupTransitions();
        this.setupEventListeners();
    }

    addTransition(from, to, transition) {
        this.transitions.push({from, to, ...transition});
    }

    setupTransitions() {
        // Define all valid transitions with their conditions

        this.addTransition(0, 10, {
            event: 'OnGameStartLatest',
            condition: () => this.currentStep === 0 && CurrentTutorialStage === 1,
            once: true
        });

        this.addTransition(0, 20, {
            event: 'OnGameStartLatest',
            condition: () => this.currentStep === 0 && CurrentTutorialStage === 2,
            once: true
        });

        this.addTransition(0, 30, {
            event: 'OnGameStartLatest',
            condition: () => this.currentStep === 0 && CurrentTutorialStage === 3,
            once: true
        });

        this.addTransition(0, 40, {
            event: 'OnGameStartLatest',
            condition: () => this.currentStep === 0 && CurrentTutorialStage === 4,
            once: true
        });


        this.addTransition(0, 1, {
            event: 'OnMessageAccepted',
            condition: () => CurrentTutorialStage === 0,
            once: true
        });

        this.addTransition(1, 2, {
            event: 'OnBuildToolChanged',
            condition: (event) => event.detail.toolId === 'demolish'
        });

        this.addTransition(2, 1, {
            event: 'OnBuildToolChanged',
            condition: (event) => event.detail.toolId !== 'demolish'
        });

        /* The demolish toolbar fades with the inventory, so a minimized
         * inventory leaves step 1 without a target. Ask for the inventory
         * first and return to step 1 once it is open again. */
        this.addTransition(1, 5, {
            event: 'OnInventoryMinimizationStateChange',
            condition: (event) => event.detail.minimized === true,
            defer: true
        });

        this.addTransition(5, 1, {
            event: 'OnInventoryMinimizationStateChange',
            condition: (event) => event.detail.minimized === false,
            defer: true
        });

        this.addTransition(2, 3, {
            event: 'OnBuildingChange',
            condition: (event) => event.detail.previousBuilding.prefabId === 'clutter-wine-cellar'
        });

        this.addTransition(3, 1, {
            event: 'OnBuildingChange',
            condition: (event) => event.detail.newBuilding.prefabId === 'clutter-wine-cellar'
        });

        this.addTransition(3, 4, {
            event: 'OnPersonAssignedAsWorker',
            condition: (event) => {
                const building = event.detail.building;
                return building.buildingOriginX === 1 && building.buildingOriginY === 0;
            }
        });

        this.addTransition(4, 1, {
            event: 'OnBuildingChange',
            condition: (event) => event.detail.newBuilding.prefabId === 'clutter-wine-cellar'
        });

        this.addTransition(4, 3, {
            event: 'OnPersonUnassigned',
            condition: (event) => {
                const oldBuilding = Buildings[event.detail.oldAssignment];
                return oldBuilding?.buildingOriginX === 1 && oldBuilding?.buildingOriginY === 0 && oldBuilding?.constructionTimeProgress < oldBuilding?.constructionTimeTotal;
            }
        });

        this.addTransition(4, 11, {
            event: 'OnAddedItemToInventory',
            condition: (event) => event.detail.prefabId === 'building-bedroom' && document.getElementById('bottomscreen-bar').classList.contains('minimized')
        });

        this.addTransition(10, 11, {
            event: 'OnAddedItemToInventory',
            condition: (event) => event.detail.prefabId === 'building-bedroom' && document.getElementById('bottomscreen-bar').classList.contains('minimized')
        });

        this.addTransition(10, 11, {
            event: 'OnTick',
            condition: () => MessageQueue.messages.length === 1
        });

        this.addTransition(11, 12, {
            event: 'OnInventoryMinimizationStateChange',
            condition: (event) => event.detail.minimized === false
        })

        this.addTransition(12, 11, {
            event: 'OnInventoryMinimizationStateChange',
            condition: (event) => event.detail.minimized === true
        });

        this.addTransition(4, 12, {
            event: 'OnAddedItemToInventory',
            condition: (event) => event.detail.prefabId === 'building-bedroom' && !document.getElementById('bottomscreen-bar').classList.contains('minimized')
        });

        this.addTransition(10, 12, {
            event: 'OnAddedItemToInventory',
            condition: (event) => event.detail.prefabId === 'building-bedroom' && !document.getElementById('bottomscreen-bar').classList.contains('minimized')
        });

        this.addTransition(12, 13, {
            event: 'OnBuildingChange',
            condition: (event) => event.detail.newBuilding.prefabId === 'building-bedroom' && event.detail.newBuilding.inConstruction
        });

        this.addTransition(13, 12, {
            event: 'OnBuildingChange',
            condition: (event) => event.detail.previousBuilding.prefabId === 'building-bedroom'
        });

        this.addTransition(13, 14, {
            event: 'OnPersonAssignedAsWorker',
            condition: (event) => {
                const building = event.detail.building;
                return building.prefabId === 'building-bedroom';
            }
        });

        this.addTransition(14, 13, {
            event: 'OnPersonUnassigned',
            condition: (event) => {
                const oldBuilding = Buildings[event.detail.oldAssignment];
                return oldBuilding?.prefabId === 'building-bedroom' && oldBuilding?.constructionTimeProgress < oldBuilding?.constructionTimeTotal;
            }
        });


        // Adventure onboarding (20-29)
        this.addTransition(20, 21, {
            event: 'OnOverworldStructureStateChanged',
            condition: (event) => event.detail.structureId === CAMP_STRUCTURE_ID && getStage(CAMP_STRUCTURE_ID) >= 1
        });

        this.addTransition(21, 22, {
            event: 'OnOverworldStructureStateChanged',
            condition: (event) => event.detail.structureId === CAMP_STRUCTURE_ID && getStage(CAMP_STRUCTURE_ID) >= 2
        });

        this.addTransition(22, 23, {
            event: 'OnOverworldStructureUiRequested',
            condition: (event) => event.detail.ui === 'adventures' && adventuresUiIsOpen()
        });

        this.addTransition(23, 25, {
            event: 'OnAdventureModalOpened',
            condition: (event) => isQuestAdventure(event.detail.adventureId) && stagedQuestHasPerson(),
            defer: true
        });

        this.addTransition(23, 24, {
            event: 'OnAdventureModalOpened',
            condition: (event) => isQuestAdventure(event.detail.adventureId),
            defer: true
        });

        this.addTransition(23, 22, {
            event: 'OnUIElementDestroyed',
            condition: (event) => event.detail.id === 'ui-element-adventure'
        });

        this.addTransition(24, 25, {
            event: 'OnPersonAssignedAsAdventurer',
            condition: () => stagedQuestHasPerson()
        });

        this.addTransition(24, 23, {
            event: 'OnAdventureModalClosed',
            condition: () => adventuresUiIsOpen()
        });

        this.addTransition(24, 22, {
            event: 'OnAdventureModalClosed',
            condition: () => !adventuresUiIsOpen()
        });

        this.addTransition(24, 23, {
            event: 'OnUIElementDestroyed',
            condition: (event) => event.detail.type === 'UiElementAdventuresModal' && adventuresUiIsOpen()
        });

        this.addTransition(24, 22, {
            event: 'OnUIElementDestroyed',
            condition: (event) => event.detail.type === 'UiElementAdventuresModal' || event.detail.id === 'ui-element-adventure'
        });

        this.addTransition(25, 26, {
            event: 'OnAdventureStarted',
            condition: (event) => isQuestAdventure(event.detail.adventureId) && adventuresUiIsOpen()
        });

        this.addTransition(25, 27, {
            event: 'OnAdventureStarted',
            condition: (event) => isQuestAdventure(event.detail.adventureId) && !adventuresUiIsOpen()
        });

        this.addTransition(25, 24, {
            event: 'OnPersonUnassigned',
            condition: () => !stagedQuestHasPerson() && adventureModalIsOpen()
        });

        this.addTransition(25, 23, {
            event: 'OnAdventureModalClosed',
            condition: () => adventuresUiIsOpen()
        });

        this.addTransition(25, 22, {
            event: 'OnAdventureModalClosed',
            condition: () => !adventuresUiIsOpen()
        });

        this.addTransition(25, 23, {
            event: 'OnUIElementDestroyed',
            condition: (event) => event.detail.type === 'UiElementAdventuresModal' && adventuresUiIsOpen()
        });

        this.addTransition(25, 22, {
            event: 'OnUIElementDestroyed',
            condition: (event) => event.detail.type === 'UiElementAdventuresModal' || event.detail.id === 'ui-element-adventure'
        });

        this.addTransition(26, 28, {
            event: 'OnAdventureFinished',
            condition: () => questHasState('completed')
        });

        this.addTransition(26, 27, {
            event: 'OnUIElementDestroyed',
            condition: (event) => event.detail.id === 'ui-element-adventure'
        });

        this.addTransition(26, 23, {
            event: 'OnAdventureStaged',
            condition: () => !questHasState('started') && stagedQuest() !== null
        });

        this.addTransition(27, 26, {
            event: 'OnOverworldStructureUiRequested',
            condition: (event) => event.detail.ui === 'adventures' && adventuresUiIsOpen()
        });

        this.addTransition(27, 28, {
            event: 'OnAdventureFinished',
            condition: () => questHasState('completed')
        });

        this.addTransition(27, 23, {
            event: 'OnAdventureStaged',
            condition: () => !questHasState('started') && stagedQuest() !== null
        });

        this.addTransition(28, 29, {
            event: 'OnNewPersonAdded',
            condition: () => hasSurvivors()
        });

        this.addTransition(28, 29, {
            event: 'OnAdventureClaimed',
            condition: () => hasSurvivors()
        });

        this.addTransition(28, 23, {
            event: 'OnAdventureClaimed',
            condition: () => !hasSurvivors() && adventuresUiIsOpen()
        });

        this.addTransition(28, 22, {
            event: 'OnAdventureClaimed',
            condition: () => !hasSurvivors() && !adventuresUiIsOpen()
        });

        for (const step of [20, 21, 22, 23, 24, 25, 26, 27]) {
            this.addTransition(step, ADVENTURE_STEP_WAITING, {
                event: 'OnNewPersonAdded',
                condition: () => hasSurvivors()
            });
        }


        this.addTransition(30, 31, {
            event: 'OnAddedItemToInventory',
            condition: (event) => event.detail.prefabId === 'building-bedroom-servants'
        });

        this.addTransition(30, 31, {
            event: 'OnMessageAccepted',
            condition: () => InventoryItems.some(item => item.prefabId === 'building-bedroom-servants')
        });

        this.addTransition(30, 31, {
            event: 'OnTick',
            condition: () => MessageQueue.messages.length === 1
        });

        this.addTransition(31, 32, {
            event: 'OnBuildingChange',
            condition: (event) => event.detail.newBuilding.prefabId === 'building-bedroom-servants'
        });

        this.addTransition(32, 99, {
            event: 'OnBuildingChange',
            condition: (event) => event.detail.previousBuilding.isRock
        });

        this.addTransition(31, 33, {
            event: 'OnBuildingChange',
            condition: (event) => event.detail.previousBuilding.isRock
        });

        this.addTransition(33, 99, {
            event: 'OnBuildingChange',
            condition: (event) => event.detail.newBuilding.prefabId === 'building-bedroom-servants'
        });


        this.addTransition(0, 31, {
            event: 'OnGameStartLate',
            condition: () => InventoryItems.some(item => item.prefabId === 'building-bedroom-servants')
        });

        this.addTransition(0, 13, {
            event: 'OnGameStartLate',
            condition: () => {
                if (CurrentTutorialStage > 1)
                    return false;
                for (const building of Object.values(Buildings)) {
                    if (building.prefabId === 'building-bedroom' && building.inConstruction)
                        return true;
                }
            }
        });

        this.addTransition(0, 11, {
            event: 'OnGameStartLate',
            condition: () => {
                if (CurrentTutorialStage > 1)
                    return false;
                return InventoryItems.some(item => item.prefabId === 'building-bedroom') && document.getElementById('bottomscreen-bar').classList.contains('minimized')
            }
        });

        this.addTransition(0, 12, {
            event: 'OnGameStartLate',
            condition: () => {
                if (CurrentTutorialStage > 1)
                    return false;
                return InventoryItems.some(item => item.prefabId === 'building-bedroom') && !document.getElementById('bottomscreen-bar').classList.contains('minimized')
            }
        });


        this.addTransition(0, 14, {
            event: 'OnGameStartLate',
            condition: () => {
                for (const building of Object.values(Buildings)) {
                    if (building.prefabId === 'building-bedroom' && !building.inConstruction)
                        return true;
                }
            }
        });
    }

    setupEventListeners() {
        // Get unique events from transitions
        const events = [...new Set(this.transitions.map(transition => transition.event))];

        events.forEach(eventType => {
            const handler = (event) => this.handleEvent(eventType, event);
            document.addEventListener(eventType, handler);
            this.eventListeners.push({eventType, handler});
        });
    }

    handleEvent(eventType, event) {
        // Find matching transitions for current step and event type
        const matchingTransitions = this.transitions
            .filter(transition => transition.from === this.currentStep &&
                                  transition.event === eventType);

        // Check each matching transition
        for (const transition of matchingTransitions) {
            if (transition.condition(event)) {
                // Some events fire before the element they concern is in the DOM.
                if (transition.defer)
                    setTimeout(() => {
                        if (this.currentStep === transition.from)
                            this.transitionTo(transition.to);
                    }, 0);
                else
                    this.transitionTo(transition.to);

                // Remove listener if it's a one-time transition
                if (transition.once) {
                    this.removeEventListener(eventType);
                }
                break; // Only execute first matching transition
            }
        }
    }

    transitionTo(newStep) {
        this.currentStep = newStep;

        // console.log(`Onboarding: ${this.currentStep}`);

        setOnboardingStep(newStep);
        updateOnboardingArrows();
    }

    removeEventListener(eventType) {
        const listenerIndex = this.eventListeners.findIndex(l => l.eventType === eventType);
        if (listenerIndex !== -1) {
            const {handler} = this.eventListeners[listenerIndex];
            document.removeEventListener(eventType, handler);
            this.eventListeners.splice(listenerIndex, 1);
        }
    }

    destroy() {
        this.eventListeners.forEach(({eventType, handler}) => {
            document.removeEventListener(eventType, handler);
        });
        this.eventListeners = [];
    }
}

