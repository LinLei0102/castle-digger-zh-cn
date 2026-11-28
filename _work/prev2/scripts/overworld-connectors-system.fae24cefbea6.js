import {PrefabOverworldConnectors, PrefabOverworldStructures} from './_game-data.edf2159c5424.js';
import {getOrderedStructures, getStage} from './overworld-structures-system.9917b8ca5b05.js';
import {createImage} from './ui-html.deb034b8b25e.js';

const CONTAINER_ID = 'overworld-connectors';

const invalidConnectorIds = new Set();
let lastRenderedSignature = null;

function escapeAttribute(value) {
    return String(value).replace(/[&<>"]/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'}[c]));
}

export function validateOverworldConnectors() {
    invalidConnectorIds.clear();

    const ordered = getOrderedStructures();
    const indexByStructureId = new Map(ordered.map((structure, index) => [structure.id, index]));

    for (const [key, connector] of Object.entries(PrefabOverworldConnectors || {})) {
        let valid = true;
        const problem = (message) => {
            valid = false;
            console.warn(`Overworld connector "${key}": ${message}`);
        };

        if (!connector || typeof connector !== 'object' || Array.isArray(connector)) {
            console.warn(`Overworld connector "${key}": entry is not an object; skipping.`);
            invalidConnectorIds.add(key);
            continue;
        }

        if (typeof connector.id !== 'string' || connector.id !== key)
            problem('id must be a string equal to its key.');
        if (typeof connector.image !== 'string' || connector.image === '')
            problem('image must be a non-empty string.');
        if (typeof connector.width !== 'number' || !Number.isFinite(connector.width) || connector.width <= 0)
            problem('width must be a positive number.');
        if (!Number.isInteger(connector.fromStage) || connector.fromStage < 0)
            problem('fromStage must be a non-negative integer.');
        if (!Number.isInteger(connector.toStage) || connector.toStage < 0)
            problem('toStage must be a non-negative integer.');

        const fromIndex = indexByStructureId.get(connector.from);
        const toIndex = indexByStructureId.get(connector.to);
        if (!PrefabOverworldStructures?.[connector.from])
            problem(`from must reference an overworld structure, got "${connector.from}".`);
        else if (!PrefabOverworldStructures?.[connector.to])
            problem(`to must reference an overworld structure, got "${connector.to}".`);
        else if (connector.from === connector.to)
            problem('from and to must be different structures.');
        else if (fromIndex === undefined || toIndex !== fromIndex + 1)
            problem('from and to must be neighbouring structures in slot order.');

        if (!valid)
            invalidConnectorIds.add(key);
    }
}

function getConnectorsByPair() {
    const pairs = new Map();

    for (const [id, connector] of Object.entries(PrefabOverworldConnectors || {})) {
        if (invalidConnectorIds.has(id) || !connector)
            continue;

        const pairKey = `${connector.from}|${connector.to}`;
        if (!pairs.has(pairKey))
            pairs.set(pairKey, []);
        pairs.get(pairKey).push(connector);
    }

    for (const connectors of pairs.values())
        connectors.sort((a, b) => (a.fromStage + a.toStage) - (b.fromStage + b.toStage));

    return pairs;
}

function getVisibleConnectors() {
    const ordered = getOrderedStructures();
    const indexByStructureId = new Map(ordered.map((structure, index) => [structure.id, index]));

    const leftByIndex = [];
    let left = 0;
    for (const structure of ordered) {
        leftByIndex.push(left);
        left += structure.slotWidth;
    }

    const visible = [];
    for (const connectors of getConnectorsByPair().values()) {
        const {from, to} = connectors[0];
        const fromIndex = indexByStructureId.get(from);
        const toIndex = indexByStructureId.get(to);
        if (fromIndex === undefined || toIndex !== fromIndex + 1)
            continue;

        /* A connector may only appear once the left and the right structure each
           reached their own minimum stage, so both requirements are checked. */
        const fromStage = getStage(from);
        const toStage = getStage(to);
        let chosen = null;
        for (const connector of connectors) {
            if (fromStage >= connector.fromStage && toStage >= connector.toStage)
                chosen = connector;
        }
        if (!chosen)
            continue;

        const boundary = leftByIndex[fromIndex] + ordered[fromIndex].slotWidth;
        visible.push({connector: chosen, left: boundary - chosen.width / 2});
    }

    return visible;
}

function createConnectorMarkup(connector, left) {
    const image = createImage(connector.image, 'overworld-connector', 'alt=""');
    return `<span class="overworld-connector-slot" data-connector-id="${escapeAttribute(connector.id)}" ` +
        `style="left:${left}px;width:${Number(connector.width)}px">${image}</span>`;
}

export function renderOverworldConnectors() {
    const container = document.getElementById(CONTAINER_ID);
    if (!container)
        return;

    const visible = getVisibleConnectors();
    const signature = visible
        .map(({connector, left}) => `${connector.id}@${left}`)
        .join('|');
    if (signature === lastRenderedSignature)
        return;

    lastRenderedSignature = signature;
    container.innerHTML = visible
        .map(({connector, left}) => createConnectorMarkup(connector, left))
        .join('');
}

document.addEventListener('OnBaseDataLoaded', validateOverworldConnectors, {once: true});
document.addEventListener('OnGameLoaded', renderOverworldConnectors);
document.addEventListener('OnGameStart', renderOverworldConnectors);
document.addEventListener('OnOverworldStructureStateChanged', renderOverworldConnectors);
