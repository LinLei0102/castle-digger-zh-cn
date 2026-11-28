import {Resources} from './_game-data.edf2159c5424.js';
import {createImage} from './ui-html.deb034b8b25e.js';


/* Floating "+X (icon)" feedback at the pointer when resources are actively claimed.
 *
 * Several claims at once are stacked into free lanes so their labels cannot overlap, even when the pointer stays in one place.
 * While the mouse is stationary, further claims of the same resource at the same pointer add to it instead of creating a second label.
 * A batch of different resources is ordered like the game data's resource list, top to bottom.
 */

const LIFETIME_MS = 1500;
const EXTRA_LIFETIME_PER_LINE_MS = 250;
const STACK_GAP_PX = 32;
const SPAWN_OFFSET_X_PX = 30;
const EDGE_MARGIN_PX = 8;

const resourceOrder = new Map(Object.keys(Resources).map((resourceId, index) => [resourceId, index]));
const activeLabels = [];
const pendingClaims = new Map();

let containerElement = null;
let flushScheduled = false;

function ensureContainer() {
    if (containerElement)
        return containerElement;

    const uiLayer = document.getElementById('ui-layer');
    if (!uiLayer)
        return null;

    containerElement = document.createElement('div');
    containerElement.id = 'resource-claim-cursor-feedback';
    containerElement.setAttribute('aria-hidden', 'true');
    uiLayer.appendChild(containerElement);
    return containerElement;
}

function pointerPosition() {
    const x = Number(window.currentMouseX);
    const y = Number(window.currentMouseY);
    return {
        x: Number.isFinite(x) ? x : window.innerWidth / 2,
        y: Number.isFinite(y) ? y : window.innerHeight / 2
    };
}

function allocateLanes(count, pointer) {
    const occupied = new Set(activeLabels
        .filter(label => label.pointerX === pointer.x && label.pointerY === pointer.y)
        .map(label => label.lane));
    const lanes = [];
    let lane = 0;
    while (lanes.length < count) {
        if (!occupied.has(lane)) {
            lanes.push(lane);
            occupied.add(lane);
        }
        lane++;
    }
    return lanes;
}

function removeLabel(label) {
    clearTimeout(label.timeoutId);
    label.element.remove();
    const index = activeLabels.indexOf(label);
    if (index !== -1)
        activeLabels.splice(index, 1);
}

function restartLabel(label) {
    label.element.style.animation = 'none';
    void label.element.offsetWidth;
    label.element.style.animation = '';

    clearTimeout(label.timeoutId);
    label.timeoutId = setTimeout(() => removeLabel(label), label.lifetimeMs);
}

function positionLabel(element, pointer, lane, direction) {
    const spawnX = pointer.x + SPAWN_OFFSET_X_PX;
    element.style.left = `${spawnX}px`;
    element.style.top = `${pointer.y + (lane * STACK_GAP_PX * direction)}px`;

    // Keep the label fully on screen without moving it onto another lane.
    const halfWidth = element.offsetWidth / 2;
    const halfHeight = element.offsetHeight / 2;
    const left = Math.min(
        Math.max(spawnX, EDGE_MARGIN_PX + halfWidth),
        window.innerWidth - EDGE_MARGIN_PX - halfWidth
    );
    const baseY = Math.min(
        Math.max(pointer.y, EDGE_MARGIN_PX + halfHeight),
        window.innerHeight - EDGE_MARGIN_PX - halfHeight
    );
    element.style.left = `${left}px`;
    element.style.top = `${baseY + (lane * STACK_GAP_PX * direction)}px`;
}

function mergeIntoLabel(label, amount) {
    label.amount += amount;
    label.amountElement.textContent = `+${label.amount}`;
    restartLabel(label);
}

function createLabel(container, pointer, resourceId, amount, lane, lifetimeMs, direction) {
    const resource = Resources[resourceId];
    if (!resource)
        return;

    const element = document.createElement('div');
    element.className = 'resource-claim-cursor-feedback';
    element.style.setProperty('--resource-claim-fade-delay', `${lifetimeMs - LIFETIME_MS}ms`);
    element.innerHTML = `<span class="resource-claim-cursor-amount">+${amount}</span>`
        + createImage(resource.imageName, 'resource-icon', '');
    const amountElement = element.querySelector('.resource-claim-cursor-amount');

    container.appendChild(element);
    positionLabel(element, pointer, lane, direction);

    const label = {element, amountElement, resourceId, amount, lane, lifetimeMs, pointerX: pointer.x, pointerY: pointer.y, timeoutId: 0};
    label.timeoutId = setTimeout(() => removeLabel(label), lifetimeMs);
    activeLabels.push(label);
}

function flushClaims() {
    flushScheduled = false;
    if (pendingClaims.size === 0)
        return;

    const claims = [...pendingClaims.entries()];
    pendingClaims.clear();

    const pointer = pointerPosition();
    const direction = pointer.y < 220 ? 1 : -1;

    const newClaims = [];
    for (const [resourceId, amount] of claims) {
        const existingLabel = activeLabels.find(label =>
            label.resourceId === resourceId
            && label.pointerX === pointer.x
            && label.pointerY === pointer.y
        );
        if (existingLabel)
            mergeIntoLabel(existingLabel, amount);
        else
            newClaims.push([resourceId, amount]);
    }

    if (newClaims.length === 0)
        return;

    newClaims.sort((a, b) => (resourceOrder.get(a[0]) ?? Infinity) - (resourceOrder.get(b[0]) ?? Infinity));

    const lanes = allocateLanes(newClaims.length, pointer);
    if (direction === -1)
        lanes.reverse();

    const container = ensureContainer();
    if (!container)
        return;

    for (let index = 0; index < newClaims.length; index++) {
        const [resourceId, amount] = newClaims[index];
        const lifetimeMs = LIFETIME_MS + (index * EXTRA_LIFETIME_PER_LINE_MS);
        createLabel(container, pointer, resourceId, amount, lanes[index], lifetimeMs, direction);
    }
}

function queueClaim(resourceId, amount) {
    if (!Resources[resourceId])
        return;

    const numericAmount = Number(amount);
    if (!Number.isFinite(numericAmount) || numericAmount <= 0)
        return;

    pendingClaims.set(resourceId, (pendingClaims.get(resourceId) ?? 0) + Math.round(numericAmount));

    if (!flushScheduled) {
        flushScheduled = true;
        queueMicrotask(flushClaims);
    }
}

document.addEventListener('OnProducerResourcesClaimed', event => {
    queueClaim(event.detail?.resource, event.detail?.amount);
});

document.addEventListener('OnRewardsClaimed', event => {
    const rewards = event.detail?.rewards;
    if (!Array.isArray(rewards))
        return;

    for (const reward of rewards) {
        if (reward?.type === 'resource')
            queueClaim(reward.id, reward.amount);
    }
});
