import {CurrentResources, CurrentVisitor, CurrentVisitorId, InventoryItems, Persons, UnlockedInnovations, UnlockedUniqueBuildings, VisitorMemory} from './state.db96310d5d48.js';
import {isTouchDevice} from './input-device.8992f38ec72a.js';
import {calculateBuffPrice, calculatePersonPrice, calculateSkillPrice, confirmDeal, getCurrentVisitorMoneyChange, roundPrice} from './visitor-system.4dc74710eb66.js';
import {createImage, resourceIcon} from './ui-html.deb034b8b25e.js';
import {updatePersonAssignmentDisplay} from './person-token-representation.d694983c23cd.js';
import {canSetPersonAssignmentToElement, trySetPersonAssignment, unassignPerson} from './person-assignment.e93329f0e2e8.js';
import {createDropZone} from './input-drag-and-drop.502f9e037bf9.js';
import {UIElement, createUIElement, setSingletonUIElement} from './ui-element.a3f954a294d3.js';
import {Resources, PrefabBuildings, PrefabPersons, Innovations, Visitors} from './_game-data.edf2159c5424.js';
import {mountPersonSlotGroup} from './ui-component-person-slot-group.f4cf33491816.js';
import {personSlotIndexUnderDrop} from './person-slot-placement.788e38629a59.js';
import {t} from './i18n.8124385e0815.js';


class UIElementVisitorTradingScreen extends UIElement {
    constructor(options = {}) {
        super({
            width: Math.max(1200, window.innerWidth * 0.7),
            height: (isTouchDevice()) ? window.innerHeight * 0.9 : undefined,
            minWidth: 300,
            minHeight: 300,
            draggable: true,
            resizable: true,
            minimizable: true,
            pinnable: false,
            closable: true,
            locatable: false,
            ...options
        });

        setSingletonUIElement('UIElementVisitorTradingScreen');
        this.setupContent();
    }

    setupContent() {
        this.contentArea.innerHTML = `
            <div id="visitor-text" class="parchment">
                <div class="background"></div>
                <p>${getVisitorText(CurrentVisitor, CurrentVisitorId)}</p>
                <div class="folds"></div>
            </div>
            <img src="${Visitors[CurrentVisitorId].imageName}" id="visitor-image" draggable="false"/>
            <div id="visitor-panel">
                <div id="visitor-top">${createTop(CurrentVisitor)}</div>
                <div id="visitor-controls">${createControls(CurrentVisitor, CurrentVisitorId)}</div>
                <div id="visitor-buttons">
                    <button id="visitor-reset-btn" data-tooltip="${t('ui.visitor.resetTooltip')}"><svg xmlns="http://www.w3.org/2000/svg" height="48px" viewBox="0 -960 960 960" width="48px" fill="#e8eaed"><path d="M451-122q-123-10-207-101t-84-216q0-77 35.5-145T295-695l43 43q-56 33-87 90.5T220-439q0 100 66 173t165 84v60Zm60 0v-60q100-12 165-84.5T741-439q0-109-75.5-184.5T481-699h-20l60 60-43 43-133-133 133-133 43 43-60 60h20q134 0 227 93.5T801-439q0 125-83.5 216T511-122Z"/></svg></button>
                    <button id="visitor-confirm-btn" data-tooltip="${t('ui.visitor.confirmTooltip')}"><svg xmlns="http://www.w3.org/2000/svg" height="48px" viewBox="0 -960 960 960" width="48px" fill="#e8eaed"><path d="M475-160q4 0 8-2t6-4l328-328q12-12 17.5-27t5.5-30q0-16-5.5-30.5T817-607L647-777q-11-12-25.5-17.5T591-800q-15 0-30 5.5T534-777l-11 11 74 75q15 14 22 32t7 38q0 42-28.5 70.5T527-522q-20 0-38.5-7T456-550l-75-74-175 175q-3 3-4.5 6.5T200-435q0 8 6 14.5t14 6.5q4 0 8-2t6-4l136-136 56 56-135 136q-3 3-4.5 6.5T285-350q0 8 6 14t14 6q4 0 8-2t6-4l136-135 56 56-135 136q-3 2-4.5 6t-1.5 8q0 8 6 14t14 6q4 0 7.5-1.5t6.5-4.5l136-135 56 56-136 136q-3 3-4.5 6.5T454-180q0 8 6.5 14t14.5 6Zm-1 80q-37 0-65.5-24.5T375-166q-34-5-57-28t-28-57q-34-5-56.5-28.5T206-336q-38-5-62-33t-24-66q0-20 7.5-38.5T149-506l232-231 131 131q2 3 6 4.5t8 1.5q9 0 15-5.5t6-14.5q0-4-1.5-8t-4.5-6L398-777q-11-12-25.5-17.5T342-800q-15 0-30 5.5T285-777L144-635q-9 9-15 21t-8 24q-2 12 0 24.5t8 23.5l-58 58q-17-23-25-50.5T40-590q2-28 14-54.5T87-692l141-141q24-23 53.5-35t60.5-12q31 0 60.5 12t52.5 35l11 11 11-11q24-23 53.5-35t60.5-12q31 0 60.5 12t52.5 35l169 169q23 23 35 53t12 61q0 31-12 60.5T873-437L545-110q-14 14-32.5 22T474-80Zm-99-560Z"/></svg></button>
                </div>
            </div>
        `;

        this.setTitle(`${CurrentVisitor.name} (${CurrentVisitor.profession})`);
    }

    getTitle() {
        return t('ui.visitor.title');
    }

    onDestroy() {
        resetVisitorInputs(this);
    }
}

export function createVisitorUIElement() {
    const uiElement = createUIElement(UIElementVisitorTradingScreen, {id: 'popup-visitor'});
    setupEventListeners(uiElement);
    setupFunctionalityForControls(CurrentVisitor, uiElement);
    document.dispatchEvent(new CustomEvent('OnVisitorScreenOpened'));
}

function createTop(visitor) {
    return `<div class="heading-wrap">
                <h1>
                    <span class="visitor">${visitor.name}<span class="profession">${visitor.profession}</span></span>
                    <span class="ruler">${Persons['ruler-0'].name}<span class="profession">${Persons['ruler-0'].profession} ${t('ui.visitor.you')}</span></span>
                </h1>
            </div>
            <div class="money-displays-wrap">
                <div id="money-visitor">${createMoneyDisplay(visitor.denarAmount)}</div>
                <div id="money-ruler">${createMoneyDisplay(CurrentResources['money-denar'] + CurrentResources['money-albus'] * 8 + CurrentResources['money-florin'] * 240)}</div>
            </div>
            <div id="money-difference">${createMoneyDisplay(0)}</div>`;

}

function getVisitorText(visitor, visitorId) {
    if (VisitorMemory[visitorId].visitCount === 0)
        return visitor.introFirst;
    else
        return visitor.introRepeat[Math.floor(Math.random() * visitor.introRepeat.length)];
}


const tradeTypeHandlers = {
    'resource': (visitor, tradeItem, visitorId) => {
        const maxBuy = Math.min(tradeItem.maxBuy, CurrentResources[tradeItem.id]);
        const price = roundPrice(Resources[tradeItem.id].priceInDenar * tradeItem.priceMultiplier);
        return createResourceSlider(visitorId, tradeItem.id, -maxBuy, tradeItem.amount, price);
    },

    'building': (visitor, tradeItem) => {
        if (!PrefabBuildings[tradeItem.id]) return '';
        const price = roundPrice(PrefabBuildings[tradeItem.id].priceInDenar * tradeItem.priceMultiplier);
        return createBlueprintOffer(tradeItem.id, price);
    },

    'person': (visitor, tradeItem) => {
        if (!PrefabPersons[tradeItem.id]) return '';
        const price = roundPrice(calculatePersonPrice(PrefabPersons[tradeItem.id]) * tradeItem.priceMultiplier);
        return createPersonOffer(tradeItem.id, price, tradeItem.label, tradeItem.description);
    },

    'innovation': (visitor, tradeItem) => {
        if (!Innovations[tradeItem.id]) return '';
        const price = roundPrice(Innovations[tradeItem.id].priceInDenar * tradeItem.priceMultiplier);
        return createInnovationOffer(tradeItem.id, price);
    },

    'unique-decision': (visitor, tradeItem) => {
        return createUniqueDecision(tradeItem.id, tradeItem.label, tradeItem.description);
    },

    'label': (visitor, tradeItem) => {
        return createLabel(tradeItem.id, tradeItem.label, tradeItem.description);
    }
};

// Add handlers for person-related types that all use the same pattern
['person-remove', 'person-buff', 'person-skill'].forEach(type => {
    tradeTypeHandlers[type] = (visitor, tradeItem) => {
        const count = tradeItem.maxBuy || tradeItem.amount;
        return count > 0 ? createEmptyAssignmentSlots(tradeItem.id, count, tradeItem.label, tradeItem.description, type) : '';
    };
});

function createControls(visitor, visitorId) {
    return visitor.trade.map(tradeItem => {
        const handler = tradeTypeHandlers[tradeItem.type];
        if (handler) {
            return handler(visitor, tradeItem, visitorId);
        } else {
            console.error('Visitor contains unknown trade type: ' + tradeItem.type);
            return '';
        }
    }).join('');
}

function setupEventListeners(uiElement) {
    const visitorPopup = uiElement.element;
    const visitorPopupResetBtn = visitorPopup.querySelector('#visitor-reset-btn');
    const visitorPopupConfirmBtn = visitorPopup.querySelector('#visitor-confirm-btn');
    const visitorTop = visitorPopup.querySelector('#visitor-top');
    const visitorControls = visitorPopup.querySelector('#visitor-controls');

    visitorPopupResetBtn.addEventListener('click', () => {
        visitorTop.innerHTML = createTop(CurrentVisitor);
        visitorControls.innerHTML = createControls(CurrentVisitor, CurrentVisitorId);
        visitorPopup.classList.remove('not-balanced');
        resetVisitorInputs(uiElement);
        setupFunctionalityForControls(CurrentVisitor, uiElement);
    });
    visitorPopupConfirmBtn.addEventListener('click', () => {
        tryConfirmAndClose(uiElement);
    });
}

function tryConfirmAndClose(uiElement) {
    if (confirmDeal())
        uiElement.close();
}

const resetHandlers = {
    'person-remove': (tradeItem) => unassignPersonsFromElement(tradeItem.id),
    'person-buff': (tradeItem) => unassignPersonsFromElement(tradeItem.id),
    'person-skill': (tradeItem) => unassignPersonsFromElement(tradeItem.id)
};

function unassignPersonsFromElement(elementId) {
    Object.values(Persons).forEach(person => {
        if (person.assignment === 'element-' + elementId) {
            unassignPerson(person.prefabId);
            updatePersonAssignmentDisplay(person.prefabId, true);
        }
    });
}

function resetVisitorInputs(uiElement) {
    CurrentVisitor.trade.forEach(tradeItem => {
        const resetHandler = resetHandlers[tradeItem.type];
        if (resetHandler) {
            resetHandler(tradeItem);
        }
    });
}

const setupHandlers = {
    'person-remove': (visitor, tradeItem) => {
        if (tradeItem.maxBuy > 0) {
            createDropZone(`#element-${tradeItem.id}`, '.person-assignment-token', () => {}, () => {}, trySetPersonByDragAndDrop);
            updatePersonPricesOnDropZoneChange(tradeItem.id, document.querySelector(`#element-${tradeItem.id} .person-slot-group__dropzone`), tradeItem.priceMultiplier, calculatePersonPrice);
        }
    },
    'person-buff': (visitor, tradeItem) => {
        if (tradeItem.amount > 0) {
            createDropZone(`#element-${tradeItem.id}`, '.person-assignment-token', () => {}, () => {}, trySetPersonByDragAndDrop);
            updatePersonPricesOnDropZoneChange(tradeItem.id, document.querySelector(`#element-${tradeItem.id} .person-slot-group__dropzone`), tradeItem.priceMultiplier, calculateBuffPrice);
        }
    },
    'person-skill': (visitor, tradeItem) => {
        if (tradeItem.amount > 0) {
            createDropZone(`#element-${tradeItem.id}`, '.person-assignment-token', () => {}, () => {}, trySetPersonByDragAndDrop);
            updatePersonPricesOnDropZoneChange(tradeItem.id, document.querySelector(`#element-${tradeItem.id} .person-slot-group__dropzone`), tradeItem.priceMultiplier, calculateSkillPrice);
        }
    },
    'unique-decision': (visitor, tradeItem, uiElement) => {
        tryConfirmVisitorPopupAfterUniqueDecision(tradeItem.id, uiElement);
    }
};

function hydratePersonSlotGroups(uiElement) {
    const visitorControls = uiElement?.element?.querySelector('#visitor-controls');
    if (!visitorControls)
        return;
    for (const placeholder of visitorControls.querySelectorAll('[data-person-slot-placeholder]')) {
        const assignment = placeholder.closest('[data-drop-zone-id]')?.dataset.dropZoneId;
        if (!assignment)
            continue;
        mountPersonSlotGroup(placeholder, {
            variant: 'trade',
            emptySlotTooltip: t('ui.visitor.assignAny'),
            personSlotValidator: (personId, slotIndex) =>
                canSetPersonAssignmentToElement(personId, assignment, slotIndex),
            assignPerson: (personId, slotIndex) => trySetPersonAssignment(personId, assignment, slotIndex)
        });
    }
}

function setupFunctionalityForControls(visitor, uiElement) {
    hydratePersonSlotGroups(uiElement);
    visitor.trade.forEach(tradeItem => {
        const setupHandler = setupHandlers[tradeItem.type];
        if (setupHandler) {
            setupHandler(visitor, tradeItem, uiElement);
        }
    });
}

/* ############### Callback function when a drop zone received a person ############### */
function trySetPersonByDragAndDrop (personPrefabId, dropZoneCoords, dropZoneId, dropZoneElement, dropEvent) {
    trySetPersonAssignment(personPrefabId, dropZoneId, personSlotIndexUnderDrop(dropZoneElement, dropEvent));
}

//  ################### MONEY ###################

function createMoneyDisplay(denarAmount) {
    const isNegative = denarAmount < 0;
    const absoluteAmount = Math.abs(denarAmount);

    let florinCount = Math.floor(absoluteAmount / 240);
    const remainingAfterFlorin = absoluteAmount % 240;
    const albusCount = Math.floor(remainingAfterFlorin / 8);
    const denarCount = Math.ceil(remainingAfterFlorin % 8);

    if (florinCount > 10000)
        florinCount = Math.round(florinCount / 1000) + "k";

    let florin = resourceIcon(Resources['money-florin'], isNegative ? -florinCount : florinCount);
    let albus = resourceIcon(Resources['money-albus'], isNegative ? -albusCount : albusCount);
    let denar = resourceIcon(Resources['money-denar'], isNegative ? -denarCount : denarCount);

    return '<div class="money-display">' + florin + albus + denar + '</div>';
}

window.refreshMoneyPreview = function () {
    if (!document.querySelector('[data-ui-element-id="popup-visitor"]'))
        return;

    const moneyChange = Math.round(getCurrentVisitorMoneyChange());
    const visitorMoney = CurrentVisitor.denarAmount + moneyChange;
    const rulerMoney = (CurrentResources['money-denar'] + CurrentResources['money-albus'] * 8 + CurrentResources['money-florin'] * 240) - Math.round(getCurrentVisitorMoneyChange());
    document.getElementById('money-visitor').innerHTML = createMoneyDisplay(visitorMoney);
    document.getElementById('money-ruler').innerHTML = createMoneyDisplay(rulerMoney);
    document.getElementById('money-difference').innerHTML = createMoneyDisplay(-moneyChange);
    const visitorPopup = window.UIElementRegistry.getUIElementById('popup-visitor').element;
    if (visitorMoney < 0 || rulerMoney < 0)
        visitorPopup.classList.add('not-balanced');
    else
        visitorPopup.classList.remove('not-balanced');
}

//  ################### SLIDER ###################
window.sliderUpdateInputText = function(visitorId, resourceId, sliderPercent, minValue, maxValue) {
    let actualValue;
    sliderPercent = parseInt(sliderPercent);

    if (sliderPercent < 0) {
        actualValue = Math.round((sliderPercent / 100) * Math.abs(minValue)); // Negative side (selling)
    } else if (sliderPercent > 0) {
        actualValue = Math.round((sliderPercent / 100) * maxValue); // Positive side (buying)
    } else {
        actualValue = 0;
    }

    document.getElementById(resourceId + '-input').value = actualValue;
    sliderRefreshAllPreviewValues(visitorId, resourceId, maxValue, actualValue);
};

window.sliderUpdateSliderRange = function(visitorId, resourceId, inputValue, minValue, maxValue) {
    let value = parseInt(inputValue) || 0;
    value = Math.max(-minValue, Math.min(maxValue, value));

    let sliderPercent;
    if (value < 0) {
        sliderPercent = Math.round((value / minValue) * 100); // Negative value (selling)
    } else if (value > 0) {
        sliderPercent = Math.round((value / maxValue) * 100); // Positive value (buying)
    } else {
        sliderPercent = 0;
    }


    document.getElementById(resourceId + '-slider').value = sliderPercent;
    if (!inputValue.includes('-0') && inputValue !== '-') {
        document.getElementById(resourceId + '-input').value = value;
        sliderRefreshAllPreviewValues(visitorId, resourceId, maxValue, value);
    }
};

window.sliderRefreshAllPreviewValues = function (visitorId, resourceId, maxValue, selectedValue) {
    document.getElementById('visitor-resource-' + resourceId).innerText = (maxValue - selectedValue).toString();
    document.getElementById('ruler-resource-' + resourceId).innerText = CurrentResources[resourceId] + parseInt(selectedValue);
    refreshMoneyPreview();
}

// Position the text element at the same spot as the thumb
window.sliderUpdateUnitPricePosition = function (resourceId) {
    const slider = document.querySelector(`#${resourceId}-slider`);
    const thumbText = document.querySelector(`#element-${resourceId} .unit-price`);
    const value = slider.value;
    const max = slider.max;
    const min = slider.min;
    const percentage = ((value - min) / (max - min)) * 100;
    thumbText.style.left = `calc(${percentage}% + (${8 - percentage * 0.15}px))`;
}

window.sliderHandleKeydown = function (event, resourceId, visitorId, minValue, maxValue) {
    const input = document.querySelector(`#${resourceId}-input`);

    if (event.key === 'ArrowUp')
        input.value = parseInt(input.value) + 1;
    else if (event.key === 'ArrowDown')
        input.value = parseInt(input.value) - 1;
    else
        return;

    sliderUpdateSliderRange(visitorId, resourceId, input.value, minValue, maxValue);
    sliderUpdateUnitPricePosition(resourceId);
}



function createResourceSlider(visitorId, resourceId, visitorBuysMax, visitorSellsMax, unitPrice) {
    // Create a centered slider that goes from -100 to 100 (percentage)
    const rulerBuys = (visitorBuysMax < 0);
    const visitorSells = (visitorSellsMax > 0);
    const minScale = rulerBuys ? -100 : 0;
    const maxScale = visitorSells ? 100 : 0;
    const initialPercentage = ((0 - minScale) / (maxScale - minScale)) * 100;
    const rangeSidedness = (rulerBuys === visitorSells) ? 'both' : (rulerBuys ? 'buy' : 'sell');
    return `<div class="visitor-slider" id="element-${resourceId}" oninput="sliderUpdateUnitPricePosition('${resourceId}')">
    <div class="visitor-slider-range-price-wrap" data-slider-range="${rangeSidedness}">
        <div class="unit-price-wrap"><span class="unit-price" style="left:calc(${initialPercentage}% + (${8 - initialPercentage * 0.15}px))">${resourceIcon(Resources['money-denar'], unitPrice)}</span></div>
        <input type="range" min="${minScale}" max="${maxScale}" value="0" class="slider" id="${resourceId}-slider" 
           oninput="sliderUpdateInputText('${visitorId}', '${resourceId}', this.value, ${visitorBuysMax}, ${visitorSellsMax})">
        <input type="text" class="manual-input" id="${resourceId}-input" value="0" 
           onkeydown="sliderHandleKeydown(event, '${resourceId}', '${visitorId}', '${parseInt(visitorBuysMax) * -1}', '${visitorSellsMax}')" oninput="sliderUpdateSliderRange('${visitorId}', '${resourceId}', this.value, ${parseInt(visitorBuysMax) * -1}, ${visitorSellsMax})">
   </div>
    <div class="visitor-slider-resource-bottomscreen-bar">
       <div id="visitor-resource-${resourceId}" class="slider-resource-inventory">${parseInt(visitorSellsMax)}</div>
       <div id="ruler-resource-${resourceId}" class="slider-resource-inventory">${CurrentResources[resourceId]}</div>
   </div>
  </div>`;
}

//  ################### ANY NON-RESOURCE ELEMENT ###################

function markElementPurchase(buildingId, checked) {
    const elementOffer = document.querySelector(`#element-${buildingId}`);
    elementOffer.dataset.addedToCart = checked ? 'yes' : 'no';
    refreshMoneyPreview();
}

document.addEventListener('change', (event) => {
    const toggle = event.target.closest('.element-purchase-toggle');
    if (!toggle)
        return;
    const offer = toggle.closest('[id^="element-"]');
    if (!offer)
        return;
    markElementPurchase(offer.id.slice('element-'.length), toggle.checked);
});

//  ################### SHARED ELEMENT FUNCTIONS ###################

function createToggleElement(elementId, contentHtml, priceInDenar, alreadyUnlocked, cssClass) {
    return `<div class="${cssClass}" id="element-${elementId}">    
                ${contentHtml}
                <div class="switch-money-wrap">
                    <label class="switch">
                      <input type="checkbox" class="element-purchase-toggle" ${alreadyUnlocked ? 'disabled checked' : ''}>
                      <span class="slider"></span>
                    </label>
                    <div class="money-item-price">${createMoneyDisplay(priceInDenar)}</div>
                </div>
            </div>`;
}

//  ################### BLUEPRINT ###################

function createBlueprintOffer(buildingId, priceInDenar) {
    const building = PrefabBuildings[buildingId];
    const buildingImgName = building.imageName[Math.floor(Math.random() * building.imageName.length)];
    const alreadyUnlocked =
        InventoryItems.some(item => item.prefabId === buildingId) ||
        UnlockedUniqueBuildings.includes(buildingId);

    const contentHtml = `<figure class="building-ui-token" data-tooltip-keys="@building" data-prefab-id="${buildingId}">
                            ${createImage(buildingImgName, "building-image", "")}
                            <figcaption>${building.name}</figcaption>
                        </figure>`;

    return createToggleElement(buildingId, contentHtml, priceInDenar, alreadyUnlocked, 'visitor-blueprint-offer');
}

//  ################### PERSON-SLOT (FILLED) ###################

function createPersonOffer(personId, priceInDenar, label, description) {
    const person = PrefabPersons[personId];
    const alreadyUnlocked = !!Persons[personId];
    description = description.replace('[NAME]', person.name);

    const contentHtml = `<div class="reward-item">
                            <figure class="person-ui-token" data-tooltip-keys="@person" data-prefab-id="${personId}">
                                ${createImage(person.imageName, "reward-person", "")}
                                <figcaption>${label || person.name}<span class="description">${description}</span></figcaption>
                            </figure>
                        </div>`;

    return createToggleElement(personId, contentHtml, priceInDenar, alreadyUnlocked, 'visitor-person-offer');
}


//  ################### PERSON-SLOT (EMPTY) | person-leave | person-buff | person-skill ###################

function updatePersonPricesOnDropZoneChange(slotId, dropZone, priceMultiplier, basePriceCallback) {
    const parentElement = document.getElementById(`element-${slotId}`);
    const priceDisplay = parentElement?.querySelector('.money-item-price');
    if (!dropZone || !priceDisplay)
        return;

    const observer = new MutationObserver(() => {
        let price = 0;
        for (const person of Object.values(Persons)) {
            if (person.assignment !== 'element-' + slotId)
                continue;
            if (person.Element.classList.contains('is-being-dragged'))
                continue;
            price += basePriceCallback(person, slotId) * priceMultiplier;
        }
        price = roundPrice(price);
        window.refreshMoneyPreview();

        priceDisplay.innerHTML = createMoneyDisplay(price);
    });

    observer.observe(dropZone, {childList: true });
}


function createEmptyAssignmentSlots(slotId, count, label, description, type) {
    return `<div class="visitor-person-input-slot" data-slot-type="${type}" id="element-${slotId}" data-drop-zone-id="element-${slotId}">
                <div class="caption">${label}<span class="description">${description}</span></div>
                <div data-person-slot-placeholder data-slot-count="${count}"></div>
                <div class="money-item-price">${createMoneyDisplay(0)}</div>
            </div>`;
}


//  ################### UNIQUE DECISION ###################

function tryConfirmVisitorPopupAfterUniqueDecision (decisionId, uiElement) {
    const btn = document.getElementById('btn-' + decisionId);
    btn.addEventListener('click', () => {
        const elementDecision = document.getElementById('element-' + decisionId);
        elementDecision.dataset.addedToCart = 'yes';
        tryConfirmAndClose(uiElement);
    });
}

function createUniqueDecision (decisionId, label, description) {
    return `<div class="visitor-unique-decision" id="element-${decisionId}">
                <p>${description}</p>
                <button class="visitor-decision-button push-button" id="btn-${decisionId}"><span>${label}</span></button>
            </div>`;
}

//  ################### LABEL ###################

function createLabel (decisionId, label, description) {
    return `<div class="visitor-label" id="element-${decisionId}">
                ${label}
                <p class="description">${description}</p>
            </div>`;
}


//  ################### INNOVATION ###################

function createInnovationOffer(innovationId, priceInDenar) {
    const innovation = Innovations[innovationId];
    const alreadyUnlocked = UnlockedInnovations.includes(innovationId);
    const description = t('ui.visitor.innovationDescription');

    let contentHtml = '';
    if (innovation.target === "building") {
        const building = PrefabBuildings[innovation.affectedBuildings[0]];
        contentHtml = `<figure class="building-ui-token" data-tooltip="${description}">
                          ${createImage(building.imageName[0], "building-image", "")}
                          <figcaption>${t('ui.visitor.innovationForBuilding', {innovation: `<em>${innovation.name}</em>`, building: building.name})}</figcaption>
                      </figure>`;
    } else if (innovation.target === "global-variable") {
        const affectedName = innovation.category[0];
        contentHtml = `<div class="reward-item reward-text" data-tooltip="${description}">
                          <div class="reward-text-icon"><svg xmlns="http://www.w3.org/2000/svg" height="1em" viewBox="0 -960 960 960" width="1em" fill="#e8eaed"><path d="M320-160q-33 0-56.5-23.5T240-240v-120h120v-90q-35-2-66.5-15.5T236-506v-44h-46L60-680q36-46 89-65t107-19q27 0 52.5 4t51.5 15v-55h480v520q0 50-35 85t-85 35H320Zm120-200h240v80q0 17 11.5 28.5T720-240q17 0 28.5-11.5T760-280v-440H440v24l240 240v56h-56L510-514l-8 8q-14 14-29.5 25T440-464v104ZM224-630h92v86q12 8 25 11t27 3q23 0 41.5-7t36.5-25l8-8-56-56q-29-29-65-43.5T256-684q-20 0-38 3t-36 9l42 42Zm376 350H320v40h286q-3-9-4.5-19t-1.5-21Zm-280 40v-40 40Z"/></svg></div>
                          ${affectedName}: <em>${innovation.name}</em>
                      </div>`;
    }

    return createToggleElement(innovationId, contentHtml, priceInDenar, alreadyUnlocked, 'visitor-innovation-offer');
}