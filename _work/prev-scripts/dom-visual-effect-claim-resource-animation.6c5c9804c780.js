import {animateElementMove} from './dom-animation.bbb84dcd3fe8.js';
import {getElementAbsolutePosition} from './dom-lookup.2e4a36266c22.js';
import {Resources} from './_game-data.edf2159c5424.js';


/* ############ When claiming the resources travel towards the corresponding resource icon in the resource bar ############# */

// Cache target positions for each resource type
const targetPositionCache = {};
const uiLayer = document.getElementById('ui-layer');

function getResourceTargetPosition(resourceKey) {
    // Try to get from cache first
    if (targetPositionCache[resourceKey] && targetPositionCache[resourceKey].timestamp > Date.now() - 1000) {
        return targetPositionCache[resourceKey].position;
    }

    // Find the specific resource element in the resource display
    const resourceElement = document.querySelector(`#resources .resource[data-prefab-id="${resourceKey}"]`);

    if (resourceElement) {
        const position = getElementAbsolutePosition(resourceElement);
        // Center the target on the resource icon
        const targetPos = {
            left: position.left + position.width / 2 - 16, // -16 to center a 32px icon
            top: position.top + position.height / 2 - 16
        };

        // Cache the position with timestamp
        targetPositionCache[resourceKey] = {
            position: targetPos,
            timestamp: Date.now()
        };

        return targetPos;
    }

    // Fallback
    return { left: window.innerWidth / 2, top: 16 };
}

function spawnMovingResourceIcon(startingElement, resource, amount) {
    const targetPosition = getResourceTargetPosition(resource);

    let newDiv = document.createElement('div');
    newDiv.classList.add('moving-icon');
    // Keep the recycled icon off screen until its next animation starts.
    newDiv.style.transform = 'translate(-10000px, -10000px)';
    let newImg = document.createElement('img');
        newImg.src = Resources[resource].imageName;
    newDiv.appendChild(newImg);
    (uiLayer ?? document.body).appendChild(newDiv);

    if (amount > 5)
        amount = 5;

    const durationTotal = 2000;
    const interval = 50;
    let animationDuration = Math.min(durationTotal / amount, 500);

    for (let i = 0; i < amount; i++) {
        setTimeout(() => {
            // If no startingPosition is set, use the mouse position as starting position
            let startingPosition = {left: window.currentMouseX, top: window.currentMouseY};
            if (startingElement) {
                startingPosition = getElementAbsolutePosition(startingElement);
                startingPosition.top += startingPosition.height / 2;
                startingPosition.left += startingPosition.width * 0.75;
            }
            // Abort if the starting position is almost at the top or higher than the current screen,
            // because that doesn't look good when the target is the fixed resource bar at the very top of the screen.
            if (startingPosition.top < 50)
                return;
            animateElementMove(
                newDiv,
                startingPosition.left,
                startingPosition.top,
                targetPosition.left,
                targetPosition.top,
                animationDuration
            );
        }, i * animationDuration + i * interval);
    }

    setTimeout(() => {
        newDiv.remove();
    }, durationTotal + interval * amount);
}


// Clear cache on window resize
window.addEventListener('resize', function() {
    for (let key in targetPositionCache) {
        delete targetPositionCache[key];
    }
});


document.addEventListener('OnProducerResourcesClaimed', function(event) {
    spawnMovingResourceIcon(event.detail.building.Element, event.detail.resource, event.detail.amount);
    if (event.detail.amount > 5){
        setTimeout(() => {
            spawnMovingResourceIcon(event.detail.building.Element, event.detail.resource, event.detail.amount - 5);
        }, 200);
    }
    if (event.detail.amount > 10){
        setTimeout(() => {
            spawnMovingResourceIcon(event.detail.building.Element, event.detail.resource, event.detail.amount - 10);
        }, 100);
    }
    if (event.detail.amount > 15){
        setTimeout(() => {
            spawnMovingResourceIcon(event.detail.building.Element, event.detail.resource, event.detail.amount - 15);
        }, 300);
    }
});


document.addEventListener('OnRewardsClaimed', function(event) {
    for (let index in event.detail.rewards) {
        const reward = event.detail.rewards[index];
        if (reward.type !== 'resource')
            continue;

        spawnMovingResourceIcon(null, reward.id, reward.amount);
        if (reward.amount > 5){
            setTimeout(() => {
                spawnMovingResourceIcon(null, reward.id, reward.amount - 5);
            }, 200);
        }
        if (reward.amount > 10){
            setTimeout(() => {
                spawnMovingResourceIcon(null, reward.id, reward.amount - 10);
            }, 100);
        }
        if (reward.amount > 15){
            setTimeout(() => {
                spawnMovingResourceIcon(null, reward.id, reward.amount - 15);
            }, 300);
        }
    }
});