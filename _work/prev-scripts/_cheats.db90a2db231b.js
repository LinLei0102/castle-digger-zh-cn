import {Buildings, CurrentDeepestLevel, GridArea, GridColumns, GridRows, InventoryItems, Persons, SavingActive, setState, getState, UnlockedInnovations, GlobalTrackers} from './state.db96310d5d48.js';
import {setResource} from './resource-system.877ce7ae0dc5.js';
import {setTile} from './grid-building.40d397c20c78.js';
import {Resources, Innovations, PrefabAdventures, PrefabBuildings, PrefabPersons, UltimateBuilding} from './_game-data.edf2159c5424.js';
import {addNewPerson} from './person-system.3261498d89b6.js';
import {addToInventory} from './inventory.212a7cd966f3.js';
import {addInnovation} from './innovations-system.b2a8c197b46e.js';
import {setTrackerValue} from './tracking-system.242d0eeff262.js';
import {setBonusOverride} from './bonus-system.da67e477d9d1.js';


// Cheats and Debugging
let fastSavingInterval;
window.CheatFaster = function() {
    setState('SavingActive', false);
    console.log('Saving is disabled while time is sped up. Turn it back on with the command %cCheatFasterDisable();', 'color:red');
    fastSavingInterval = setInterval(() => {document.dispatchEvent(new CustomEvent('OnTickRequested'));}, 100);
};

window.CheatFasterDisable = function() {
    clearInterval(fastSavingInterval);
    setState('SavingActive', true);
    console.log('Saving enabled');
}

window.CheatEmptyArea = function(depth = GridColumns) {
    for (let index in Buildings) {
        const building = Buildings[index];
        if (building.x === 0 && building.y === 0)
            continue;
        if (building.y > depth)
            continue;
        setTile("tunnel", building.x, building.y, false, building.x, building.y, true);
    }
};

window.CheatSetState = setState;
window.CheatGetState = getState;

window.CheatDisableFogOfWar = function() {
    setState('CurrentDeepestLevel', GridRows);
    GridArea.dataset.deepestLevel = CurrentDeepestLevel.toString();
    for (const building of Object.values(Buildings)) {
        if (building.y < CurrentDeepestLevel + 5)
            building.Element.classList.add('visible');
    }
}

window.CheatToggleSaving = function() {
    setState('SavingActive', !SavingActive);
    console.log('Saving is now %c' + SavingActive + '%c.', 'color:' + (SavingActive ? 'green' : 'red'), 'color:');
}

window.CheatGodMode = function() {
    CheatDisableFogOfWar();
    for (let key in Resources) {
        if (key !== 'bedsUsage')
            setResource(key, 99999);
    }
    setBonusOverride('bedsCapacity', 99999);
}

window.CheatRemoveAllResources = function() {
    for (let key in Resources) {
        if (key !== 'bedsUsage')
            setResource(key, 0);
    }
    setBonusOverride('bedsCapacity', 0);
}

window.CheatForward = function(seconds) {
    const event = new CustomEvent('OnTickFastForward', {detail: {seconds: Number(seconds)}});
    document.dispatchEvent(event);
}

window.CheatAddPersons = function(count = 1) {
    if (Array.isArray(count)) {
        for (const entry of count) {
            window.CheatAddPersons(entry);
        }
        return;
    }
    if (typeof count === 'string') {
        addNewPerson(count);
        console.log('Added %c' + count + '%c.', 'color:green', 'color:');
        return;
    }
    const availableIds = Object.keys(PrefabPersons).filter(key => {
        return PrefabPersons[key].allowRandomUnlock && !Persons.hasOwnProperty(key);
    });
    if (availableIds.length === 0) {
        console.warn('No more unlockable persons available to add.');
        return;
    }
    const shuffled = availableIds.sort(() => Math.random() - 0.5);
    const toAdd = shuffled.slice(0, Math.min(count, shuffled.length));
    for (const prefabId of toAdd) {
        addNewPerson(prefabId);
    }
    console.log('Added %c' + toAdd.length + '%c new person(s).', 'color:green', 'color:');
}

window.CheatAddInnovation = function(innovationOrCount) {
    if (typeof innovationOrCount === 'string') {
        addInnovation(innovationOrCount);
        console.log('Added innovation %c' + innovationOrCount + '%c.', 'color:green', 'color:');
        return;
    }
    if (typeof innovationOrCount === 'number') {
        const available = Object.keys(Innovations).filter(key => !UnlockedInnovations.includes(key));
        const shuffled = available.sort(() => Math.random() - 0.5);
        const toAdd = shuffled.slice(0, Math.min(innovationOrCount, available.length));
        for (const id of toAdd) {
            addInnovation(id);
        }
        console.log('Added %c' + toAdd.length + '%c random innovation(s).', 'color:green', 'color:');
        return;
    }
    console.warn('CheatAddInnovation requires a string (innovation id) or a number (count).');
}

window.CheatRemoveAllInnovations = function() {
    setState('UnlockedInnovations', []);
    console.log('Removed all innovations.');
}

window.CheatAddBuilding = function(buildingId) {
    addToInventory(buildingId);
    console.log('Added %c' + buildingId + '%c to inventory.', 'color:green', 'color:');
}

window.CheatGodTrackers = function() {
    // Trackers are only created lazily when an event fires, so GlobalTrackers can be
    // empty. Seed every key the ultimate building conditions ask for, plus the "any"
    // aggregates the trackers maintain for those event types.
    const aggregateTrackers = ['building-built', 'resource-earned', 'resource-spent', 'adventure-completed', 'person-arrived'];
    const keys = new Set(Object.keys(GlobalTrackers));
    for (const entry of Object.values(UltimateBuilding)) {
        const {tracker, target} = entry.condition;
        keys.add(`${tracker}:${target}`);
        if (aggregateTrackers.includes(tracker))
            keys.add(`${tracker}:any`);
    }

    for (const key of keys) {
        const colonIndex = key.indexOf(':');
        const tracker = key.slice(0, colonIndex);
        const target = key.slice(colonIndex + 1);
        setTrackerValue(tracker, target, 99999);
    }
    console.log('Set all trackers to 99999.');
}

window.CheatRemoveAllTrackers = function() {
    const keys = new Set(Object.keys(GlobalTrackers));

    for (const key of keys) {
        const colonIndex = key.indexOf(':');
        const tracker = key.slice(0, colonIndex);
        const target = key.slice(colonIndex + 1);
        setTrackerValue(tracker, target, 0);
    }
}

let isDebugKeyPressed = false;
document.addEventListener('keydown', (event) => {
    if (event.key === 'u' || event.key === 'U') {
        isDebugKeyPressed = true;
    }
});
document.addEventListener('keyup', (event) => {
    if (event.key === 'u' || event.key === 'U') {
        isDebugKeyPressed = false;
    }
});
document.addEventListener('OnTileClick', function(event) {
    if (isDebugKeyPressed)
        console.log(Buildings[event.detail.x + "," + event.detail.y]);
});


window.ToggleFPS = (function() {
    let fpsCounter = null;

    return function() {
        // If it exists, remove it
        if (fpsCounter) {
            fpsCounter.remove();
            fpsCounter = null;
            return;
        }

        // Otherwise, create and start it
        const times = [];
        fpsCounter = document.createElement("div");
        fpsCounter.classList.add("fps-counter");
        document.body.appendChild(fpsCounter);

        function refreshLoop() {
            window.requestAnimationFrame(() => {
                const now = performance.now();
                while (times.length > 0 && times[0] <= now - 1000) {
                    times.shift();
                }
                times.push(now);
                if (fpsCounter) {
                    fpsCounter.textContent = times.length;
                    refreshLoop();
                }
            });
        }
        refreshLoop();
    };
})();



// quick helper to find adventures without coordinates
window.HelperCheckAdventureVariantsForCoordinates = () => {
    const missing = [];
    Object.entries(PrefabAdventures).forEach(([adventureId, adventure]) => {
        adventure.names.forEach((name, index) => {
            const hasCoord = adventure.coordinates?.[index]
                && typeof adventure.coordinates[index].x === 'number'
                && typeof adventure.coordinates[index].y === 'number';

            if (!hasCoord) {
                missing.push({id: adventureId, name, index});
            }
        });
    });

    if (missing.length) {
        console.warn(`[Adventures] ${missing.length} name variant(s) missing coordinates:`);
        console.table(missing);
    } else {
        console.log('[Adventures] All quest name variants have coordinates.');
    }
}