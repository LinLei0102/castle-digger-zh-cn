import {Buildings} from './state.db96310d5d48.js';
import {trySetPersonAssignmentAsWorker} from './person-assignment-work.872ac5885504.js';
import {setTile} from './grid-building.ff62c4be426c.js';
import {PrefabBuildings} from './_game-data.edf2159c5424.js';
import {t} from './i18n.a04ffa4ca42e.js';


// This script ticks forward by 1 per assigned person.
// Once the defined time is reached, all replacements are carried out.
// Assignments are retained as far as possible.
// If something other than the building itself is in the way, the script does not continue ticking.
// This script is used to create a building that splits itself into an alternative building and rock that can be mined.

function progressTick(building, ticks) {
    if (!checkIfReplacementIsPossible(building)) {
        building.Element.dataset.tooltipSelfReplacementStatus = t('game.building.selfReplacement.blocked');
        return;
    }

    building.special.selfReplacement.progress += ticks;

    building.Element.dataset.tooltipSelfReplacementStatus = t('game.building.selfReplacement.working');

    // Workers are not a hard requirement, so only display the status but do not return
    if (ticks === 0)
        building.Element.dataset.tooltipSelfReplacementStatus = t('ui.general.noWorker');

    if (building.special.selfReplacement.progress < building.special.selfReplacement.time)
        return;

    executeReplacement(building);
}

// Replacement is possible if all replacements are part of the same building
function checkIfReplacementIsPossible(building) {
    for (let i = 0; i < building.special.selfReplacement.replacements.length; i++) {
        const replacementItem = building.special.selfReplacement.replacements[i];
        // Cannot use TestIfBuildingPlacementIsValid here, because the original building should be ignored
        for (let replacementWidthCounter = 1; replacementWidthCounter <= PrefabBuildings[replacementItem.replacement[0]].width; replacementWidthCounter++) {
            for (let replacementHeightCounter = 1; replacementHeightCounter <= PrefabBuildings[replacementItem.replacement[0]].height; replacementHeightCounter++) {
                const coords = (building.buildingOriginX + replacementItem.offsetX + (replacementWidthCounter - 1)) + ',' + (building.buildingOriginY + replacementItem.offsetY + (replacementHeightCounter - 1));
                if ((!Buildings[coords].isEmpty || Buildings[coords].inConstruction)
                    && (Buildings[coords].buildingOriginX !== building.buildingOriginX
                    || Buildings[coords].buildingOriginY !== building.buildingOriginY))
                    return false;
            }
        }
    }

    return true;
}


function executeReplacement(building) {
    const rememberAssignments = building.assignedWorkers.slice(0);

    building.special.selfReplacement.replacements.forEach((replacementItem) => {
        const prefabId = getRandomElement(replacementItem.replacement);
        const x = building.buildingOriginX + replacementItem.offsetX;
        const y = building.buildingOriginY + replacementItem.offsetY;

        for (let widthCounter = 1; widthCounter <= PrefabBuildings[prefabId].width; widthCounter++) {
            for (let heightCounter = 1; heightCounter <= PrefabBuildings[prefabId].height; heightCounter++) {
                let partOfLargerBuilding = (widthCounter !== 1 || heightCounter !== 1);
                setTile(prefabId, x + (widthCounter - 1), y + (heightCounter - 1), partOfLargerBuilding, x, y, true, false);
            }
        }
    });

    const newMainBuilding = Buildings[building.buildingOriginX + ',' + building.buildingOriginY];
    document.dispatchEvent(new CustomEvent('OnBuildingReplaced', { detail: { newBuilding: newMainBuilding}}));

    rememberAssignments.forEach(personId => {
        trySetPersonAssignmentAsWorker(personId, newMainBuilding);
    });
}

function getRandomElement(array) {
    return array[Math.floor(Math.random() * array.length)];
}



document.addEventListener('OnTick', function () {
    for (const building of Object.values(Buildings)) {
        if (!building.special.selfReplacement)
            continue;
        if (building.inConstruction || building.partOfLargerBuilding)
            continue;
        progressTick(building, building.assignedWorkers.length);
    }
});

document.addEventListener('OnTickFastForward', function(e) {
    Object.values(Buildings).forEach(buildingTile => {
        if (!buildingTile.special.selfReplacement)
            return;
        if (buildingTile.partOfLargerBuilding || buildingTile.inConstruction)
            return;
        progressTick(buildingTile, e.detail.seconds);
    })
});
