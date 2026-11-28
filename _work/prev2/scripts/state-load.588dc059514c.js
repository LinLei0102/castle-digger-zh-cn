import {applyLoadedState} from './state-transactions.1de8174e78a8.js';
import {save} from './state-save.7e4ccc8e1045.js';
import {Adventures, baseURL, Buildings, CastleIdentifier, CurrentVisitor, CurrentVisitorId, CurrentVisitorProgress, GameOptions, GridColumns, GridRows, Persons, RememberLastVisitors, SavingActive, setState, Ticking, UnlockedVisitors, VisitorMemory} from './state.db96310d5d48.js';
import {ensureCurrentResources, setResource} from './resource-system.877ce7ae0dc5.js';
import {unassignPerson} from './person-assignment.7eb258fc9a93.js';
import {Resources, PrefabBuildings, PrefabPersons, PrefabAdventures, Visitors} from './_game-data.edf2159c5424.js';
import {convertSaveToNewest} from './state-convert-to-newest.1e247cee5cb3.js';
import {isAdventureOutcomeMessage} from './adventure-outcome-state.bb84c31c1cb2.js';
import {applyLocaleFromState} from './i18n.a04ffa4ca42e.js';
import {t} from './i18n.a04ffa4ca42e.js';


async function loadGameStateFromData(data) {
    // Everything that has to do with the format of the save itself - all legacy migrations, the
    // repair of broken entries and loading the mods of the save - happens in this one module.
    // The rest of this function only turns an already correct save into the live game state.
    try {
        await convertSaveToNewest(data);
    } catch (error) {
        // The game state would be incomplete.
        // Saving is disabled so that the existing save is not overwritten with whatever was loaded before the problem occurred.
        console.error('The save game could not be loaded:', error);
        setState('SavingActive', false);
        MessageQueue.addMessage(t('message.alert.saveNotLoaded.title'),
            t('message.alert.saveNotLoaded.body'),
            '', {closeButtonText: t('ui.general.understood'), additionalClass: 'blink-until-read'});
        return false;
    }

    applyLoadedState(data);
    // Mods have been merged by convertSaveToNewest(). The saved Language is now live, so the
    // locale (UI strings and data overlay) can be applied before anything renders.
    applyLocaleFromState();
    ensureCurrentResources();

    // Visitors: No fallback needed, just remove unknown visitors
    const isKnownVisitor = visitorId => Object.prototype.hasOwnProperty.call(Visitors, visitorId);
    setState('UnlockedVisitors', UnlockedVisitors.filter(isKnownVisitor));
    setState('RememberLastVisitors', RememberLastVisitors.filter(isKnownVisitor));
    for (const visitorId of Object.keys(VisitorMemory)) {
        if (!isKnownVisitor(visitorId))
            delete VisitorMemory[visitorId];
    }
    if ((CurrentVisitor || CurrentVisitorId != null) && !(CurrentVisitorId != null && isKnownVisitor(CurrentVisitorId))) {
        setState('CurrentVisitor', null);
        setState('CurrentVisitorId', null);
        setState('CurrentVisitorProgress', 0);
        if (Array.isArray(data.MessageQueueMessages))
            data.MessageQueueMessages = data.MessageQueueMessages.filter(message => message?.callbackIdentifier !== 'OpenVisitorPopup');
    }

    document.dispatchEvent(new CustomEvent('OnBaseDataLoaded'));

    // Game area can be increased if the defaults were changed compared to the save, but not decreased in size
    if (data.GridColumns < GridColumns)
        window.OldGridColumns = data.GridColumns;
    else
        setState('GridColumns', data.GridColumns);

    if (data.GridRows < GridRows)
        window.OldGridRows = data.GridRows;
    else
        setState('GridRows', data.GridRows);

    // Persons
    Object.entries(Persons).forEach(([key, person]) => {
        const prefabPerson = PrefabPersons[key];
        if (!prefabPerson) {
            console.error(`Missing prefab for person ${key}`);
            return;
        }

        // Recreate properties that never change from the prefab
        person.profession = prefabPerson.profession;

        // Recreate properties that were not saved
        if (!person.buffs)
            person.buffs = [];
        if (!person.specialTraits)
            person.specialTraits = prefabPerson.specialTraits;
        if (!person.name)
            person.name = prefabPerson.name;
        if (!person.imageName)
            person.imageName = prefabPerson.imageName;
        if (!person.reportStyle)
            person.reportStyle = prefabPerson.reportStyle;
        if (!person.hunger)
            person.hunger = prefabPerson.hunger;
        if (!person.flavorText)
            person.flavorText = prefabPerson.flavorText;
        if (!person.joinDay)
            person.joinDay = 0;
        if (!person.bgColor)
            person.bgColor = prefabPerson.bgColor;
        if (!person.assignment)
            person.assignment = null; // null values are not saved; but this null value is used by some functions

        // Recreate skills from base values (in case they do not have any buffs that would lead to them being calculated)
        person.skillBuilder = person.skillBuilderBase;
        person.skillForager = person.skillForagerBase;
        person.skillWorker = person.skillWorkerBase;

        // Rescue lost characters from broken assignments
        if (person.assignment != null
            && person.assignment !== 'pending'
            && person.assignment !== 'removed'
            && !data.Adventures[person.assignment]
            && !person.assignment.includes(',')
        )
            unassignPerson(person.prefabId);
    });


    // Only load the amount of resources (because new resources might have been added since the save)
    const resourceKeys = Object.keys(data.CurrentResources ?? {});
    for (let index in resourceKeys) {
        const resourceKey = resourceKeys[index];
        if (!Resources[resourceKey]) {
            console.log("Couldn't find resource " + resourceKey);
            continue;
        }
        setResource(resourceKey, data.CurrentResources[resourceKey]);
    }

    // Adventures
    const adventureKeys = Object.keys(data.Adventures);
    for (let index in adventureKeys) {
        const adventureKey = adventureKeys[index];

        if (!PrefabAdventures[adventureKey]){
            console.log("Couldn't find adventure " + adventureKey);
            continue;
        }

        const prefabAdventure = PrefabAdventures[adventureKey];
        const savedAdventure = data.Adventures[adventureKey];
        const adventure = structuredClone(prefabAdventure);

        const savedFields = ['currentNameIndex', 'currentPreviewImage', 'timeProgress', 'duration', 'assignedPersonIds', 'state', 'skillRequirements', 'requiredPersons', 'possibleRewards', 'outcome', 'abortCost', 'difficulty', 'expectedLootAmount', 'optionExtraLong', 'optionExtraRations', 'optionExtraAlbus', 'optionExtraFlorin', 'investedRations', 'type'];
        for (const field of savedFields) {
            if (savedAdventure[field] !== undefined)
                adventure[field] = savedAdventure[field];
        }

        // The name itself is localized, so it is never loaded from the save. Older saves still
        // carry it; its position in the prefab's names is used as a fallback for the index.
        const names = prefabAdventure.names ?? [];
        const savedNameIndex = Number.isInteger(savedAdventure.currentNameIndex) ? savedAdventure.currentNameIndex : -1;
        const legacyNameIndex = typeof savedAdventure.currentName === 'string' ? names.indexOf(savedAdventure.currentName) : -1;
        adventure.currentName = names[savedNameIndex] ?? names[legacyNameIndex] ?? names[0] ?? '';
        delete adventure.currentNameIndex;

        adventure.duration ??= prefabAdventure.duration;
        adventure.currentPreviewImage ??= prefabAdventure.imageNamePreview?.[0] ?? '';
        adventure.currentCoordinate ??= prefabAdventure.coordinates?.[0];
        adventure.assignedPersonIds ??= [];
        adventure.timeProgress ??= 0;
        adventure.requiredPersons ??= prefabAdventure.requiredPersonsMin ?? 1;
        adventure.skillRequirements ??= structuredClone(prefabAdventure.skillRequirementsBase ?? {skillBuilder: 0, skillForager: 0, skillWorker: 0});
        adventure.possibleRewards ??= structuredClone(prefabAdventure.possibleRewardsBase ?? []);
        adventure.outcome ??= null;
        adventure.abortCost ??= 0;
        adventure.difficulty ??= 'regular';
        adventure.expectedLootAmount ??= 0;
        adventure.optionExtraLong ??= false;
        adventure.optionExtraRations ??= false;
        adventure.optionExtraAlbus ??= false;
        adventure.optionExtraFlorin ??= false;
        adventure.investedRations ??= 0;

        Adventures[adventureKey] = adventure;
    }


    // Buildings
    const buildingKeys = Object.keys(data.Buildings);
    for (let index in buildingKeys) {

        const buildingKey = buildingKeys[index];
        const savedBuilding = data.Buildings[buildingKey];
        const [x, y] = buildingKey.split(',').map(Number);
        data.Buildings[buildingKey].x = x;
        data.Buildings[buildingKey].y = y;

        // The converter has already made sure that a legacy save only names buildings that the game knows.
        // A current save can still name a building that was removed from the game data.
        const prefabBuilding = PrefabBuildings[savedBuilding.prefabId];
        if (!prefabBuilding) {
            console.log("Couldn't find building " + savedBuilding.prefabId + ' at ' + buildingKey);
            continue;
        }

        // default values for building parts
        savedBuilding.priceInDenar = prefabBuilding.priceInDenar;
        savedBuilding.assignedWorkers = [];

        if (savedBuilding.partOfLargerBuilding) {
            savedBuilding.special = prefabBuilding.special;
        } else {
            // A building is always its own origin. Only the parts of a building store where that
            // building sits, so it is filled in here for every save. Which part belongs to which
            // building is repaired by the converter, because that needs the prefab size.
            savedBuilding.buildingOriginX = x;
            savedBuilding.buildingOriginY = y;
        }

        if (!savedBuilding.priceInDenar)
            savedBuilding.priceInDenar = 0;

        // Assign prefab values as base
        Buildings[buildingKey] = {
            ...prefabBuilding,
            ...savedBuilding,
            special: structuredClone(prefabBuilding.special)
        };


        if (Buildings[buildingKey].special?.production) {
            const production = Buildings[buildingKey].special.production;
            const savedProduction = savedBuilding.special?.production;

            // Only load known recipes = Forget unknown recipes. The converter has already made sure
            // that a legacy save only contains recipes that the building still has.
            for (let i = 0; i < production.length; i++) {
                const productionRecipe = production[i];
                const saveDataProductionRecipe = savedProduction?.[i];
                if (saveDataProductionRecipe) {
                    productionRecipe.progress = saveDataProductionRecipe.progress;
                    productionRecipe.currentStorage = saveDataProductionRecipe.currentStorage;
                }
            }
        }


        if (Buildings[buildingKey].special?.school) {
            const saveDataSchool = savedBuilding.special?.school;
            if (saveDataSchool) {
                Buildings[buildingKey].special.school.progress = saveDataSchool.progress;
                Buildings[buildingKey].special.school.started = saveDataSchool.started;
            }
        }

        if (Buildings[buildingKey].special?.selfReplacement) {
            const saveDataSelfReplacement = savedBuilding.special?.selfReplacement;
            if (saveDataSelfReplacement) {
                Buildings[buildingKey].special.selfReplacement.progress = saveDataSelfReplacement.progress;
            }
        }
    }

    // Recreate assignedWorkers array from Persons data.
    // There was no need to save this twice, but it is handy to have it on both sides ingame.
    Object.values(Persons).forEach(person => {
        if (person.assignment?.includes(',')) {
            if (Buildings[person.assignment])
                Buildings[person.assignment].assignedWorkers.push(person.prefabId);
        }
    });

    // UI State
    if (data.UIStateTopscreenMenuMinimized)
        document.getElementById('topscreen-bar').classList.add('minimized');
    if (data.UIStateBuildMenuMinimized)
        document.getElementById('bottomscreen-bar').classList.add('minimized');
    else
        document.getElementById('bottomscreen-bar').classList.remove('minimized');
    if (data.UIStateResourcesShown)
        document.getElementById('topscreen-bar').classList.add('menu-resources');
    if (data.UIStatePersonsShown)
        document.getElementById('topscreen-bar').classList.add('menu-people');


    // Messages
    if (data.MessageQueueMessages) {
        for (let i = 0; i < data.MessageQueueMessages.length; i++ ){
            // Adventure outcome notifications are not restored from the save.
            // The queue is rebuilt from the adventure's own outcome, which is authoritative.
            if (isAdventureOutcomeMessage(data.MessageQueueMessages[i]))
                continue;
            window.MessageQueue.addMessage(
                data.MessageQueueMessages[i].heading,
                data.MessageQueueMessages[i].content,
                data.MessageQueueMessages[i].callbackIdentifier,
                {
                    closeButtonText: data.MessageQueueMessages[i].closeButtonText,
                    rewards: data.MessageQueueMessages[i].rewards,
                    manualRemovalId: data.MessageQueueMessages[i].manualRemovalId,
                    additionalClass: data.MessageQueueMessages[i].additionalClass,
                    additionalButton: data.MessageQueueMessages[i].additionalButton,
                }
            );
        }
    }


    document.dispatchEvent(new CustomEvent('OnGameLoaded'));
    return true;
}

export function load(castlekey, errorCallback) {
    fetch(baseURL + `load-from-database.php?castle=${castlekey}`)
        .then(response => {
            // Always parse JSON first, regardless of response status
            return response.json().then(data => {
                // Attach the response status to the data for error handling
                data._httpStatus = response.status;
                return data;
            });
        })
        .then(async (data) => {
            // Check if there's an error in the response
            if (data.error || data._httpStatus >= 400) {
                // Prevent the "loading" castleIdentifier to mistakingly show up as "creation" castleIdentifier
                if (data.type === 'rate_limit')
                    setState('CastleIdentifier', '');

                if (errorCallback) {
                    errorCallback(data);
                }
            } else {
                setState('CastleIdentifier', castlekey);
                bc.postMessage(`Am I the first?`);
                // A refused save is left alone completely, including the fast-forward below.
                if (!await loadGameStateFromData(data.save_data_json))
                    return;
                fastForwardTime(data.seconds_since_last_visit);
                const url = new URL(window.location);
                if (GameOptions?.optionShowCastleKeyInUrl !== false)
                    url.searchParams.set('castle', CastleIdentifier);
                ErrorReporter.setCastleId(CastleIdentifier);
                history.pushState(null, '', url);

                // Dispatch success event
                document.dispatchEvent(new CustomEvent('OnGameLoaded', { detail: data }));
            }
        })
        .catch(error => {
            // Handle network errors or JSON parsing failures
            if (errorCallback) {
                errorCallback({
                    error: t('ui.alert.connectionFailedTitle'),
                    message: t('ui.alert.connectionFailedMessage'),
                    type: 'network_error'
                });
            }
        });
}


function fastForwardTime(seconds) {
    // Refreshing the browser tab should be ignored.
    if (seconds < 10)
        return;
    // console.log('The player returned after ' + Math.round(seconds / 60) + ' minutes.');
    const event = new CustomEvent('OnTickFastForward', {detail: {seconds: Number(seconds)}});
    document.dispatchEvent(event);
}


// Send a warning if the game is opened in more than one tab
const bc = new BroadcastChannel("castle-digger");
bc.onmessage = (event) => {
    if (event.data === `Am I the first?`) {
        bc.postMessage(`${CastleIdentifier}`);
    }
    if (event.data === CastleIdentifier) {
        alert(t('ui.alert.duplicateTab'));
    }
};


export async function importFromFile(file) {
    if (!file) {
        console.error('No file found', file);
        return;
    }

    if (!file.name.endsWith('.json')) {
        alert(t('ui.alert.importInvalidJson'));
        return;
    }

    const reader = new FileReader();

    reader.onload = async function(e) {
        try {
            setState('Ticking', false);
            setState('SavingActive', false);

            const jsonData = JSON.parse(e.target.result);
            // A refused import must not be uploaded either: the game state would still be the
            // default one, and saving it would throw away the save in the database.
            if (!await loadGameStateFromData(jsonData)) {
                alert(t('ui.alert.importFailed'));
                setState('Ticking', true); // SavingActive stays off, so that nothing can be overwritten
                setTimeout(() => {
                    location.reload();
                }, 1500);
                return;
            }

            alert(t('ui.alert.importSuccess'));

            setState('SavingActive', true);
            await save(true);

            alert(t('ui.alert.uploadComplete'));
            setTimeout(() => {
                location.reload();
            }, 1000);

        } catch (error) {
            console.error('Import error:', error);
            alert(t('ui.alert.importError', {message: error.message}));
            setState('SavingActive', true);
            setState('Ticking', true);
        }
    };

    reader.onerror = function() {
        alert(t('ui.alert.fileReadFailed'));
    };

    reader.readAsText(file);
}