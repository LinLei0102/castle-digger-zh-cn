import {CurrentResources, Persons} from './state.db96310d5d48.js';
import {resourceIcon} from './ui-html.deb034b8b25e.js';
import {getCurrentWages} from './resource-need-wage.77b5f1a1e487.js';
import {Resources} from './_game-data.edf2159c5424.js';
import {t} from './i18n.8124385e0815.js';


const resourcesParent = document.getElementById("resources");

// Store references to DOM elements and value spans
const resourceElements = {};
let resourceUpdateScheduled = false;

// Cache original descriptions
let originalDescriptionForDenar = "";
let originalDescriptionForAlbus = "";
let originalDescriptionForFlorin = "";
let originalDescriptionForFood = "";

let foodNeed = 0;

const animationData = {};

// ---------------------- Resource Display ----------------------
function updateResourceDisplay() {
    // Precompute upper threshold
    if (foodNeed === 0)
        foodNeed = Object.keys(Persons).filter(id =>
            Persons[id].assignment !== 'pending'
            && Persons[id].assignment !== 'removed'
        ).length * 2;

    for (let resourceKey in Resources) {
        if (resourceKey === "bedsCapacity") continue;

        // Create element if it doesn't exist
        if (!resourceElements[resourceKey]) {
            const resourceDiv = document.createElement('div');
            resourceDiv.classList.add('resource');
            resourceDiv.dataset.tooltipKeys = '@resource @resource-value';
            resourceDiv.dataset.prefabId = resourceKey;

            // Use resourceIcon once to create the DOM structure
            resourceDiv.innerHTML = resourceIcon(Resources[resourceKey], CurrentResources[resourceKey], false);
            resourcesParent.appendChild(resourceDiv);
            resourceElements[resourceKey] = resourceDiv;

            // Store initial value for future animations
            resourceElements[resourceKey].lastDisplayedValue = CurrentResources[resourceKey];
        }

        const element = resourceElements[resourceKey];
        const valueSpan = element.querySelector('.resource-value');
        const currentValue = CurrentResources[resourceKey];
        const lastValue = element.lastDisplayedValue || currentValue;

        // Handle deficit classes
        if (resourceKey === "bedsUsage") {
            if (CurrentResources[resourceKey] > CurrentResources["bedsCapacity"])
                element.classList.add('deficit');
            else
                element.classList.remove('deficit');
        } else if (resourceKey === "food") {
            const foodNeed = Object.keys(Persons).filter(id =>
                Persons[id].assignment !== 'pending'
                && Persons[id].assignment !== 'removed'
            ).length * 5;
            if (CurrentResources[resourceKey] < foodNeed)
                element.classList.add('deficit');
            else
                element.classList.remove('deficit');
        }

        // Only animate if value actually changed and it's a numeric change
        if (currentValue !== lastValue && typeof currentValue === 'number' && typeof lastValue === 'number') {
            animateResourceValue(resourceKey, lastValue, currentValue, element);
            element.lastDisplayedValue = currentValue;
        } else if (!animationData[resourceKey]) {
            // No animation needed, just update directly
            const formattedValue = formatResourceValue(currentValue, resourceKey);
            if (valueSpan && valueSpan.textContent !== formattedValue.toString()) {
                valueSpan.textContent = formattedValue;
            }
            element.lastDisplayedValue = currentValue;
        }
    }
}

// Schedule resource updates using requestAnimationFrame to batch rapid changes
function scheduleResourceUpdate() {
    if (resourceUpdateScheduled) return;
    resourceUpdateScheduled = true;
    requestAnimationFrame(() => {
        updateResourceDisplay();
        resourceUpdateScheduled = false;
    });
}


// ---------------------- Accounting ----------------------
function updateAccountingDescription(wageInDenar, totalRentInDenar, enoughMoney) {
    if (!originalDescriptionForDenar)
        originalDescriptionForDenar = Resources["money-denar"].description;
    if (!originalDescriptionForAlbus)
        originalDescriptionForAlbus = Resources["money-albus"].description;
    if (!originalDescriptionForFlorin)
        originalDescriptionForFlorin = Resources["money-florin"].description;

    const paydayDescription = t('game.resource.accounting.payday', {
        total: wageInDenar + totalRentInDenar,
        rent: totalRentInDenar,
        wage: wageInDenar,
        note: enoughMoney ? t('game.resource.accounting.paid') : t('game.resource.accounting.unpaid')
    });

    Resources["money-denar"].description = originalDescriptionForDenar + paydayDescription;
    Resources["money-albus"].description = originalDescriptionForAlbus + paydayDescription;
    Resources["money-florin"].description = originalDescriptionForFlorin + paydayDescription;
}

// ---------------------- Food ----------------------

function updateFoodDescription(enoughFood) {
    if (originalDescriptionForFood === "")
        originalDescriptionForFood = Resources["food"].description;
    Resources["food"].description = originalDescriptionForFood + t('game.resource.food.consumption', {
        count: foodNeed,
        note: enoughFood ? t('game.resource.food.everyone') : t('game.resource.food.hungry')
    });
}

// ---------------------- Event Listeners ----------------------
document.addEventListener('OnResourceChanged', scheduleResourceUpdate);

document.addEventListener('OnGameStart', function() {
    updateResourceDisplay();
    const currentWages = getCurrentWages();
    updateAccountingDescription(currentWages.wageInDenar, currentWages.rentInDenar, currentWages.enoughMoney);
    updateFoodDescription(Array.from(Persons).length * 5);
}, { once: true });

document.addEventListener('OnPayday', function(event) {
    updateAccountingDescription(event.detail.wageInDenar, event.detail.rentInDenar, event.detail.enoughMoney);
    scheduleResourceUpdate();
});

document.addEventListener('OnMealtime', function(event) {
    foodNeed = event.detail.foodNeed;
    updateFoodDescription(event.detail.enoughFood);
    scheduleResourceUpdate();
});

// ---------------------- Animation Utilities ----------------------
function formatResourceValue(value, resourceKey) {
    let formattedValue = value;
    if (value > 10000) formattedValue = Math.round(value / 1000) + "k";

    if (resourceKey === "bedsUsage") {
        formattedValue += '/' + CurrentResources["bedsCapacity"];
    }

    return formattedValue;
}

function animateResourceValue(resourceKey, startValue, endValue, element) {
    // Cancel existing animation for this resource
    if (animationData[resourceKey]) {
        cancelAnimationFrame(animationData[resourceKey].frameId);
    }

    const valueSpan = element.querySelector('.resource-value');
    if (!valueSpan) return;

    const duration = 800; // Animation duration in ms
    const startTime = performance.now();

    animationData[resourceKey] = {
        startValue,
        endValue,
        startTime,
        duration,
        frameId: null
    };

    function animate(currentTime) {
        const elapsed = currentTime - startTime;
        const progress = Math.min(elapsed / duration, 1);

        // Use easeOutCubic for smooth deceleration
        const easeProgress = 1 - Math.pow(1 - progress, 3);

        // Interpolate between start and end values
        const currentValue = Math.round(startValue + (endValue - startValue) * easeProgress);

        // Format and display the current value
        valueSpan.textContent = formatResourceValue(currentValue, resourceKey);
        element.classList.add('animated-number');

        if (progress < 1) {
            animationData[resourceKey].frameId = requestAnimationFrame(animate);
        } else {
            // clean up
            element.classList.remove('animated-number');
            delete animationData[resourceKey];
        }
    }

    animationData[resourceKey].frameId = requestAnimationFrame(animate);
}