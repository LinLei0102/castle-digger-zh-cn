import {Buildings} from './state.db96310d5d48.js';
import {testIfBuildingCanBeDestroyed} from './building-rules-grid.490482464cef.js';
import {resourceIcon} from './ui-html.deb034b8b25e.js';
import {Resources} from './_game-data.edf2159c5424.js';


/* The active build tool is deliberately not part of the save game. It is a
 * short-lived UI mode and resets whenever a game starts or is replaced. */

const body = document.body;
const BUILD_TOOL_IDS = ['demolish', 'move'];
let activeBuildTool = null;

export function getActiveBuildTool() {
    return activeBuildTool;
}

export function setActiveBuildTool(toolId) {
    const nextTool = BUILD_TOOL_IDS.includes(toolId) ? toolId : null;
    if (nextTool === activeBuildTool)
        return;

    activeBuildTool = nextTool;
    body.classList.toggle('build-tool-demolish', activeBuildTool === 'demolish');
    body.classList.toggle('build-tool-move', activeBuildTool === 'move');

    if (activeBuildTool === 'demolish')
        markDemolitionTargets();
    else
        clearDemolitionTargets();

    updateToolButtons();

    document.dispatchEvent(new CustomEvent('OnBuildToolChanged', {detail: {toolId: activeBuildTool}}));
}

function updateToolButtons() {
    document.querySelectorAll('[data-build-tool]').forEach(button => {
        const isActive = button.dataset.buildTool === activeBuildTool;
        button.classList.toggle('active', isActive);
        button.setAttribute('aria-pressed', String(isActive));
    });
}

function markDemolitionTargets() {
    clearDemolitionTargets();
    if (activeBuildTool !== 'demolish')
        return;

    for (const building of Object.values(Buildings)) {
        if (!building?.Element)
            continue;
        if (!testIfBuildingCanBeDestroyed(building.x, building.y))
            continue;

        building.Element.classList.add('demolish-target');
        ensureReclaimOverlay(building);
    }
}

function clearDemolitionTargets() {
    document.querySelectorAll('.building.demolish-target').forEach(element => {
        element.classList.remove('demolish-target');
    });
    document.querySelectorAll('.demolish-reclaim-value').forEach(element => {
        element.remove();
    });
}

function ensureReclaimOverlay(building) {
    /* Rocks already carry the reclaim overlay built by
     * scripts/check-excavation-reachability.js, so only non-rock buildings
     * need one created here. */
    if (building.Element.querySelector('.reachable-reclaim-value'))
        return;

    const reclaimValue = document.createElement('div');
    reclaimValue.className = 'reachable-reclaim-value demolish-reclaim-value';
    reclaimValue.innerHTML = '<div class="reclaim-value-wrapper">'
        + (building.cost || [])
            .map(cost => resourceIcon(Resources[cost.resource], cost.value, false))
            .join(' ')
        + '</div>';
    building.Element.append(reclaimValue);
}

document.addEventListener('click', function (event) {
    const button = event.target.closest('[data-build-tool]');
    if (!button || button.getAttribute('aria-disabled') === 'true')
        return;

    const toolId = button.dataset.buildTool;
    setActiveBuildTool(activeBuildTool === toolId ? null : toolId);
});

document.addEventListener('OnTileBtnDemolish', function (event) {
    if (activeBuildTool !== 'demolish')
        return;

    const {x, y} = event.detail;
    if (!testIfBuildingCanBeDestroyed(x, y))
        return;

    /* Collect stored production before removing the building. The claim handler
     * is synchronous, so the demolition that follows sees the emptied storage
     * and no resources are lost. */
    document.dispatchEvent(new CustomEvent('OnTileBtnClaimResources', {detail: {x, y, bonusAmount: 0}}));
    document.dispatchEvent(new CustomEvent('OnTileBtnDelete', {detail: {x, y}}));

    if (!event.detail.shiftKey)
        setActiveBuildTool(null);
});

document.addEventListener('keydown', function (event) {
    if (activeBuildTool && event.key === 'Shift') {
        /* Shift keeps the demolish tool active after a demolition, so it must not reach the tooltip undock shortcut. */
        event.stopImmediatePropagation();
        return;
    }

    if (activeBuildTool && event.key === 'Escape')
        setActiveBuildTool(null);
});

document.addEventListener('contextmenu', function (event) {
    if (!activeBuildTool)
        return;
    event.preventDefault();
    setActiveBuildTool(null);
});

document.addEventListener('OnBuildingChange', function () {
    if (activeBuildTool)
        markDemolitionTargets();
});

document.addEventListener('OnBuildingConstructionFinish', function () {
    if (activeBuildTool)
        markDemolitionTargets();
});

document.addEventListener('OnGameStart', function () {
    setActiveBuildTool(null);
});

document.addEventListener('OnInventoryMinimizationStateChange', function (event) {
    if (event.detail?.minimized)
        setActiveBuildTool(null);
});

document.addEventListener('OnNewGameRequested', function () {
    setActiveBuildTool(null);
});
