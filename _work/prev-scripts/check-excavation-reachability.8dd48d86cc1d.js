import {Buildings} from './state.db96310d5d48.js';
import {checkIfAnyNeighbourHasAnyPrefab, testIfBuildingCanBeDestroyed} from './building-rules-grid.490482464cef.js';
import {resourceIcon} from './ui-html.deb034b8b25e.js';
import {setTile} from './grid-building.40d397c20c78.js';
import {Resources} from './_game-data.edf2159c5424.js';
import {t} from './i18n.8124385e0815.js';


document.addEventListener('OnBuildingConstructionFinish', function() {
    // If a rock was excavated, recalculate all possible excavation locations
    // If a building was built, also recalculate all possible excavation locations (because it could've been blocked by a construction site)
    checkIfCavesConnected();
    markAllReachableExcavationLocations();
});

document.addEventListener('OnBuildingConstruction', function() {
    // If a new construction is started, it might obstruct a rock that was previously reachable
    markAllReachableExcavationLocations();
});

document.addEventListener('OnBuildingReplaced', function() {
    markAllReachableExcavationLocations();
});

document.addEventListener('OnGameAreaSizeChange', function() {markAllReachableExcavationLocations();});



export function markAllReachableExcavationLocations() {
    for (let key in Buildings) {
        const building = Buildings[key];
        if (!building.Element)
            continue;

        if (building.Element.querySelector('.reachable-reclaim-value'))
            building.Element.querySelector('.reachable-reclaim-value').remove();

        building.Element.classList.remove("reachable-for-excavation");
        if (!building.isRock)
            continue;

        if (building.prefabId === "rock")
            building.Element.dataset.tooltip = t('game.excavation.notReachable');

        if (testIfBuildingCanBeDestroyed(building.x, building.y)) {
            if (building.prefabId === "rock")
                building.Element.dataset.tooltip = '';
            building.Element.classList.add("reachable-for-excavation");
            displayReclaimValueToHTML(building);
        }
    }
}

function displayReclaimValueToHTML(building) {
    const reclaimValue = document.createElement('div');
    reclaimValue.className = 'reachable-reclaim-value';
    reclaimValue.innerHTML = '<div class="reclaim-value-wrapper">'
        + building.cost.map(c => `${resourceIcon(Resources[c.resource], c.value, false)}`).join(' ')
        + '</div>';
    building.Element.append(reclaimValue);
}


// If caves get connected they become tunnels. Tunnels are empty and buildings can be build in them.
const STRAIGHT_NEIGHBOURS_TILE_PATTERN = [[0, -1],[-1, 0],[1, 0],[0, 1]];
function checkIfCavesConnected() {
    let caveWasConnected = false;
    for (let key in Buildings) {
        const building = Buildings[key];
        if (building.prefabId !== "cave")
            continue;

        const x = building.x;
        const y = building.y;


        if (checkIfAnyNeighbourHasAnyPrefab(x,y,STRAIGHT_NEIGHBOURS_TILE_PATTERN, ["tunnel", "tunnel-2x2"])) {
            setTile("tunnel", x, y, false, x, y, true);
            caveWasConnected = true;
        }
    }

    if (caveWasConnected)
        checkIfCavesConnected();
}