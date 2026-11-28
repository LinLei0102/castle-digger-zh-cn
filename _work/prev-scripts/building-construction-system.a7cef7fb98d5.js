import {Buildings, Persons} from './state.db96310d5d48.js';
import {getBuildingDimensionsFromOrigin, testIfBuildingCanBeDestroyed, testIfBuildingPlacementIsValid} from './building-rules-grid.490482464cef.js';
import {timeFormatDisplay} from './utils.147fef576016.js';
import {unassignAllWorkersFromBuilding} from './person-assignment-work.929776332880.js';
import {setBuildingNameText, setTile, updateConstructionNamePlate} from './grid-building.40d397c20c78.js';
import {updateCountdownDisplay} from './countdown.0e600fba6daf.js';
import {PrefabBuildings, decodeGameDataText} from './_game-data.edf2159c5424.js';
import {t} from './i18n.8124385e0815.js';


function tryPlaceBuilding(id, x, y) {
    const dimensionsRelativeToMousePos = PrefabBuildings[id].width + "x" + PrefabBuildings[id].height;
    let coords = [];
    let origin = [];
    switch (dimensionsRelativeToMousePos) {
        case "1x1":
            if (testIfBuildingPlacementIsValid(x, y, id)) {
                coords.push([x,y]);
                origin = [x,y];
            }
            break;
        case "2x1":
            if (testIfBuildingPlacementIsValid(x, y, id)) {
                coords.push([x,y],[x+1,y]);
                origin = [x,y];
            }
            break;
        case "3x1":
            if (testIfBuildingPlacementIsValid(x, y, id)) {
                coords.push([x-1,y],[x,y],[x+1,y]);
                origin = [x-1,y];
            }
            break;
        case "1x2":
            if (testIfBuildingPlacementIsValid(x, y, id)) {
                coords.push([x,y],[x,y+1]);
                origin = [x,y];
            }
            break;
        case "2x2":
            if (testIfBuildingPlacementIsValid(x, y, id)) {
                coords.push([x,y],[x+1,y],[x,y+1],[x+1,y+1]);
                origin = [x,y];
            }
            break;
        case "3x2":
            if (testIfBuildingPlacementIsValid(x, y, id)) {
                coords.push([x-1,y],[x,y],[x+1,y],[x-1,y+1],[x,y+1],[x+1,y+1]);
                origin = [x-1,y];
            }
            break;
        case "1x3":
            if (testIfBuildingPlacementIsValid(x, y, id)) {
                coords.push([x,y-1],[x,y],[x,y+1]);
                origin = [x,y-1];
            }
            break;
        case "2x3":
            if (testIfBuildingPlacementIsValid(x, y, id)) {
                coords.push([x,y-1],[x,y],[x,y+1],[x+1,y-1],[x+1,y],[x+1,y+1]);
                origin = [x,y-1];
            }
            break;
        case "3x3":
            if (testIfBuildingPlacementIsValid(x, y, id)) {
                coords.push([x-1,y-1],[x-1,y],[x-1,y+1],[x,y-1],[x,y],[x,y+1],[x+1,y-1],[x+1,y],[x+1,y+1]);
                origin = [x-1,y-1];
            }
            break;
        default:
            console.error("trying to place a building with unknown width/height.");
    }

    let returnValue = true;
    for (let i = 0; i < coords.length; i++) {
        let partOfLargerBuilding = (coords[i][0] !== origin[0] || coords[i][1] !== origin[1]);
        if (!setTile(id, coords[i][0], coords[i][1], partOfLargerBuilding, origin[0], origin[1], partOfLargerBuilding))
            returnValue = false;
    }
    return returnValue;
}

document.addEventListener('OnDroppedBuildingIntoFittingTile', function(event) {
    tryPlaceBuilding(event.detail.prefabId, event.detail.x, event.detail.y);
});

function tryDestroyBuilding(x, y) {
    if (!testIfBuildingCanBeDestroyed(x,y))
        return false;

    const wasRock = Buildings[x + "," + y].isRock;

    if (Buildings[x + "," + y].width === 1 && Buildings[x + "," + y].height === 1) {
        if (wasRock)
            setTile("tunnel", x, y, false, x, y, false);
        else
            setTile("empty", x, y, false, x, y, false);

        return true;
    }

    // There are only 1x1 (see code above) and 2x2 (here) tunnels or rock obstacles, so we're getting away with this:
    if (wasRock && Buildings[x + "," + y].width === 2 && Buildings[x + "," + y].height === 2) {
        setTile("tunnel-2x2", x, y, false, x, y, false);
        setTile("tunnel-2x2", x+1, y, true, x, y, true);
        setTile("tunnel-2x2", x, y+1, true, x, y, true);
        setTile("tunnel-2x2", x+1, y+1, true, x, y, true);
        return true;
    }


    const origin = [x,y];
    const coords = getBuildingDimensionsFromOrigin(x,y,Buildings[x + "," + y].width, Buildings[x + "," + y].height);
    const dimensionString = Buildings[x + "," + y].width + "x" + Buildings[x + "," + y].height;

    for (let i = 0; i < coords.length; i++) {
        let partOfLargerBuilding = (coords[i][0] !== origin[0] || coords[i][1] !== origin[1]);
        setTile("empty-" + dimensionString, coords[i][0], coords[i][1], partOfLargerBuilding, origin[0], origin[1], partOfLargerBuilding);
    }

    return true;
}
document.addEventListener('OnTileBtnDelete', function(event) {
    tryDestroyBuilding(event.detail.x, event.detail.y);
});
document.addEventListener('OnDroppedPersonIntoDiggableRock', function(event) {
    tryDestroyBuilding(event.detail.x, event.detail.y);
});


// Construction = deleting/demolishing/reclaiming/excavating/whatever as well as building new tiles
function progressAllConstructions(steps) {
    for (let key in Buildings) {
        const building = Buildings[key];
        if (!building.inConstruction)
            continue;

        if (!building.Element)
            continue;

        const timer = building.Element.getElementsByClassName("timer-wrap")[0].getElementsByClassName("time-left")[0];
        const counter = timer.getElementsByClassName("counter")[0];
        const workingSpeedDisplay = building.Element.getElementsByClassName("working-speed")[0];

        /* A construction that is already at 100% needs no worker to finish. */
        if (building.assignedWorkers.length === 0
            && building.constructionTimeProgress < building.constructionTimeTotal) {
            timer.classList.add('no-worker');
            workingSpeedDisplay.textContent = t('ui.general.noWorker');
            continue;
        }
        timer.classList.remove('no-worker');

    if (building.constructionTimeProgress < building.constructionTimeTotal) {

            let assignedWorkerSkill = Persons[building.assignedWorkers[0]].skillBuilder;

            building.constructionTimeProgress += assignedWorkerSkill * steps;
            updateConstructionNamePlate(building);
            workingSpeedDisplay.textContent = t('game.construction.speed', {percent: Math.round(assignedWorkerSkill * 100)});

            let RemainingTime = (building.constructionTimeTotal - building.constructionTimeProgress) / ((assignedWorkerSkill > 0) ? assignedWorkerSkill : 1);
            RemainingTime = (RemainingTime > 0) ? RemainingTime : 0;
            counter.textContent = timeFormatDisplay(RemainingTime, counter, 120).toString();
        }
        else {
            const previousWorkers = structuredClone(building.assignedWorkers);
            unassignAllWorkersFromBuilding(building);
            building.slots = PrefabBuildings[building.prefabId].slots; // All constructions have exactly 1 worker slot until the construction is finished. Now it's finished, so reset it to its prefab amount of slots.
            building.inConstruction = false;
            building.Element.classList.remove("in-construction");
            building.name = PrefabBuildings[building.prefabId].name;
            const namePlate = building.Element.querySelector(".building-name");
            if (namePlate) {
                if (building.isEmpty || building.isRock)
                    namePlate.remove();
                else
                    setBuildingNameText(building, decodeGameDataText(building.name));
            }
            timer.innerHTML = `<span class="counter"></span>`;
            workingSpeedDisplay.textContent = "";
            if (!building.partOfLargerBuilding) {
                const event = new CustomEvent('OnBuildingConstructionFinish', { detail: { building: building, isNew: true, previousWorkers:  previousWorkers} });
                document.dispatchEvent(event);
            }
        }

        updateCountdownDisplay(timer, building.constructionTimeProgress, building.constructionTimeTotal);
    }
}
document.addEventListener('OnTick', function() {
    progressAllConstructions(1);
});

document.addEventListener('OnTickFastForward', function(e) {
    progressAllConstructions(e.detail.seconds);
});

function tryAbortConstruction(x, y) {
    const buildingBeingConstructed = Buildings[x + "," + y];
    if (!buildingBeingConstructed.inConstruction)
        return;
    if (buildingBeingConstructed.partOfLargerBuilding)
        return;

    const previousBuildingKey = buildingBeingConstructed.previousBuildingId;
    const buildingBeingReplaced = PrefabBuildings[previousBuildingKey];
    const willBeSplitInto1x1 = buildingBeingReplaced.isEmpty;

    const origin = [x,y];
    const coords = getBuildingDimensionsFromOrigin(x,y,Buildings[x + "," + y].width, Buildings[x + "," + y].height);

    for (let i = 0; i < coords.length; i++) {
        let partOfLargerBuilding = false;
        if (coords[i][0] !== origin[0] || coords[i][1] !== origin[1])
            partOfLargerBuilding = !buildingBeingReplaced.isEmpty;
        setTile(previousBuildingKey, coords[i][0], coords[i][1], partOfLargerBuilding, (willBeSplitInto1x1) ? coords[i][0] : origin[0], (willBeSplitInto1x1) ? coords[i][1] : origin[1], true);
    }


    const restoredBuilding = Buildings[x + "," + y];
    unassignAllWorkersFromBuilding(restoredBuilding);

    const timer = restoredBuilding.Element.querySelector('.timer-wrap .time-left');
    const workingSpeedDisplay = restoredBuilding.Element.getElementsByClassName("working-speed")[0];
    restoredBuilding.slots = PrefabBuildings[restoredBuilding.prefabId].slots; // All constructions have exactly 1 worker slot until the construction is finished. Now it's finished, so reset it to its prefab amount of slots.
    restoredBuilding.inConstruction = false;
    restoredBuilding.Element.classList.remove("in-construction");
    if (timer)
        timer.innerHTML = `<span class="counter"></span>`;
    if (workingSpeedDisplay)
        workingSpeedDisplay.textContent = "";

    const event = new CustomEvent('OnBuildingConstructionFinish', { detail: { building: restoredBuilding, isNew: false } });
    document.dispatchEvent(event);
}
document.addEventListener('OnTileBtnAbort', function(event) {
    tryAbortConstruction(event.detail.x, event.detail.y);
});



/* When destroying larger buildings an intermediate is created to have a single construction site.
This intermediate must be split into 1x1 tiles when the construction is finished. */
function splitEmptyInto1x1(building) {
    if (!building.isEmpty)
        return;
    if (!(building.width > 1 || building.height > 1))
        return;
    const previousId = building.previousBuildingId;

    const x = building.buildingOriginX;
    const y = building.buildingOriginY;
    const coords = getBuildingDimensionsFromOrigin(x,y,building.width, building.height);

    for (let i = 0; i < coords.length; i++) {
        if (building.prefabId.includes('empty'))
            setTile("empty", coords[i][0], coords[i][1], false, coords[i][0], coords[i][1], true);
        else if (building.prefabId.includes('tunnel'))
            setTile("tunnel", coords[i][0], coords[i][1], false, coords[i][0], coords[i][1], true);

        Buildings[coords[i][0] + "," + coords[i][1]].previousBuildingId = previousId;
    }
    const splitEvent = new CustomEvent('OnEmptyDummieSplit', { detail: { coords: coords}});
    document.dispatchEvent(splitEvent);
}


document.addEventListener('OnBuildingConstructionFinish', function(event) {
    splitEmptyInto1x1(event.detail.building);
});