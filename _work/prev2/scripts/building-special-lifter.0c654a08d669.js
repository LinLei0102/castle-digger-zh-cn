/*
*  A lifter automatically collects resources from neighbouring buildings twice a day.
*  It requires maximum assigned persons.
* */

import {Buildings, SecondsPerDay} from './state.db96310d5d48.js';
import {getVicinityBuildings} from './building-rules-grid.490482464cef.js';


const lifterSchedules = {
    1: new Set([0, 4]),
    2: new Set([0, 2, 4, 6]),
    3: new Set([0, 1, 2, 4, 5, 6]),
    4: null // always allowed
};

function collectResourceFromOneNeighbouringProducer(lifterBuilding, perDayCounter) {
    const workersAmount = lifterBuilding.assignedWorkers.length;
    if (workersAmount === 0)
        return;

    const schedule = lifterSchedules[workersAmount];
    if (schedule && !schedule.has(perDayCounter))
        return;

    let bestNeighbour = null;
    let largestRelativeStorage = 0;

    for (const nb of Object.values(getVicinityBuildings(lifterBuilding))) {
        if (!nb.special.production) continue;

        const prod = nb.special.production[nb.selectedRecipe];
        if (!prod) continue;
        const relStorage = prod.currentStorage / prod.maxStorage;

        if (prod.currentStorage >= prod.maxStorage) {
            bestNeighbour = nb;
            break; // perfect candidate, exit early
        } else if (relStorage > largestRelativeStorage) {
            largestRelativeStorage = relStorage;
            bestNeighbour = nb;
        }
    }

    if (bestNeighbour) {
        const collectRequest = {
            lifterBuilding: lifterBuilding,
            targetBuilding: bestNeighbour,
            bonusAmount: 0
        };
        document.dispatchEvent(new CustomEvent('OnLifterCollectRequested', { detail: collectRequest }));
        document.dispatchEvent(new CustomEvent('OnTileBtnClaimResources', { detail: {
                x: bestNeighbour.buildingOriginX,
                y: bestNeighbour.buildingOriginY,
                bonusAmount: collectRequest.bonusAmount
            }}));
    }
}


let counter = 0;
let perDayCounter = 0;
document.addEventListener('OnTick', function () {
    counter++;

    // twice per day per worker. The theoretical maximum is two workers, but let's make it four, just to be safe.
    // (1 by default, plus 1 for the innovation bonus, plus 1 for a planned vicinity bonus, plus 1 spare),
    // so it's enough if we check eight times per day
    const maxChecksPerDay = 8;
    if (counter < SecondsPerDay / maxChecksPerDay)
        return;
    counter = 0;
    for (const building of Object.values(Buildings)) {
        if (!building.special.lifter)
            continue;
        if (building.inConstruction || building.partOfLargerBuilding)
            continue;
        collectResourceFromOneNeighbouringProducer(building, perDayCounter);
    }
    perDayCounter++;
    if (perDayCounter >= maxChecksPerDay)
        perDayCounter = 0;
});

// When returning after a while for a new play session, we don't want needless tedium (small quality of life feature)
document.addEventListener('OnTickFastForward', function (event) {
    if (event.detail.seconds < 1200)
        return;

    setTimeout(() => {
        for (const building of Object.values(Buildings)) {
            if (!building.special.lifter)
                continue;
            if (building.inConstruction || building.partOfLargerBuilding)
                continue;
            collectResourceFromOneNeighbouringProducer(building, perDayCounter);
        }
    }, 5000);
});

export function getLifterSecondsUntilNextCollection(building) {
    if (!building?.special?.lifter || building.assignedWorkers.length === 0)
        return null;

    const time = SecondsPerDay / building.assignedWorkers.length - counter;
    return isFinite(time) ? Math.max(0, Math.ceil(time)) : null;
}