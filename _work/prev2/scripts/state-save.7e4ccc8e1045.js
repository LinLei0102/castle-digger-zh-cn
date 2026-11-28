import {AdventureConditions, AdventurePlayCount, Adventures, Buildings, CastleColor, CastleIdentifier, CastleName, CurrentDay, CurrentDeepestLevel, CurrentPowerLevel, CurrentPowerLevelTopFiveAverage, CurrentRerollCount, CurrentResources, CurrentTime, CurrentTutorialStage, CurrentVisitor, CurrentVisitorId, CurrentVisitorProgress, GameOptions, GameResetCount, GridColumns, GridRows, InventoryItems, Language, LookAheadCells, ModUrls, NextVisitorProgress, OverworldStructures, OverworldStructureUpgrades, GlobalTrackers, PartyPresets, Persons, PersonsEncounteredThisRun, PinnedUIElements, RememberLastVisitors, RememberSuccessfulAdventures, RememberUniqueAdventures, SavingActive, SelectedRulerPortrait, TileSizeCurrent, TipsShown, UnlockedAdventures, UnlockedFeatures, UnlockedInnovations, UnlockedRegions, UnlockedUniqueBuildings, UnlockedVisitors, VisitorMemory, baseURL} from './state.db96310d5d48.js';
import {PrefabPersons} from './_game-data.edf2159c5424.js';
import {isAdventureOutcomeMessage} from './adventure-outcome-state.bb84c31c1cb2.js';
import {CURRENT_SAVE_VERSION} from './state-convert-to-newest.1e247cee5cb3.js';
import {healPersonSlotFields} from './person-slots.85d2026f0bfb.js';
import {t} from './i18n.a04ffa4ca42e.js';


function collectGameState() {
    healPersonSlotFields();
    const saveData = {
        SaveTimestamp: new Date().toISOString(),
        // The format version of this save.
        // The converter uses it to decide which migrations a save still needs.
        SaveVersion: CURRENT_SAVE_VERSION,
        GridColumns: GridColumns,
        GridRows: (CurrentDeepestLevel+ LookAheadCells        < GridRows) ? CurrentDeepestLevel+ LookAheadCells: GridRows,
        Buildings: Object.fromEntries(
            Object.entries(Buildings)
                .filter(([key, value]) => value.buildingOriginY < CurrentDeepestLevel+ LookAheadCells)
                .map(([key, value]) => {
                // Save only very basic properties if partOfLargerBuilding is true
                if (value.partOfLargerBuilding) {
                    return [
                        key,
                        {
                            prefabId: value.prefabId,
                            partOfLargerBuilding: true,
                            buildingOriginX: value.buildingOriginX,
                            buildingOriginY: value.buildingOriginY
                        }
                    ];
                } else {
                    // Filter out properties from the special object
                    let filteredSpecial = {};
                    if (value.special.production) {
                        filteredSpecial.production = value.special.production.map(item => ({
                            currentStorage: item.currentStorage,
                            progress: item.progress
                        }));
                    }
                    if (value.special.school) {
                        filteredSpecial.school = {
                            progress: value.special.school.progress,
                            started: value.special.school.started
                        };
                    }
                    if (value.special.selfReplacement) {
                        filteredSpecial.selfReplacement = {
                            progress: value.special.selfReplacement.progress
                        };
                    }

                    const filteredBuilding = {
                        ...filterProperties(value, 'Element', 'name', 'isEmpty', 'isRock', 'isUnique', 'width', 'height',
                            'description', 'imageName', 'image', 'allowRandomUnlock', 'partOfLargerBuilding', 'additionalClass', 'slots',
                            'special', 'selectedRecipe', 'priceInDenar', 'time', 'buildingOriginX', 'buildingOriginY', 'x', 'y', 'assignedWorkers',
                            'tunnelTileNumber', 'tunnelBorderTileNumber'),
                        ...(Object.keys(filteredSpecial).length === 0 ? {} : {special: filteredSpecial}),
                        ...(value.special.production ? { selectedRecipe: value.selectedRecipe } : {})
                    };

                    return [key, filteredBuilding];
                }
            })
        ),
        Adventures: Object.fromEntries(
            Object.entries(Adventures).map(([key, value]) => {
                // 'id' is not stored: the map key is the adventure id.
                // Saves from before that change still carry the field, and loading ignores it.
                const savedAdventure = filterProperties(value, 'Element', 'id', 'names', 'currentName', 'imagePathPreview', 'imagePathGood', 'imagePathBad', 'preview', 'good',
                    'regular', 'bad', 'found_person', 'found_person_multiple',
                    'possibleRewardsBase', 'skillRequirementsBase', 'requiredPersonsMin', 'requiredPersonsMax', 'powerLevelMin', 'powerLevelMax', 'onlyOnce');
                // The chosen name is localized, so only its index in the prefab's names is stored.
                const nameIndex = Array.isArray(value.names) ? value.names.indexOf(value.currentName) : -1;
                if (nameIndex >= 0)
                    savedAdventure.currentNameIndex = nameIndex;
                return [key, savedAdventure];
            })
        ),
        AdventurePlayCount: AdventurePlayCount,
        Persons: Object.fromEntries(
            Object.entries(Persons).map(([key, value]) => {
                const filteredValue = filterProperties(value, 'Element', 'skillBuilder', 'skillForager', 'skillWorker', 'profession', 'wage', 'clickCooldown',
                    'buffs', 'name', 'imageName', 'reportStyle', 'hunger', 'specialTraits', 'flavorText');

                // Do not save buffs that are cast by buildings, since those are recreated upon initialization
                if (value.buffs) {
                    const filteredValueBuffs = value.buffs.filter(buff => !buff.startsWith('building-buff-'));
                    if (filteredValueBuffs.length > 0)
                        filteredValue.buffs = filteredValueBuffs;
                }

                // Only save specialTraits array if it is not empty
                if (value.specialTraits?.length > 0)
                    filteredValue.specialTraits = value.specialTraits;

                // Do not save values that are equal to the prefab values
                const prefabPerson = PrefabPersons[value.prefabId];
                if (value.name !== prefabPerson?.name || value.prefabId === 'ruler-0')
                    filteredValue.name = value.name;
                if (value.imageName !== prefabPerson?.imageName || value.prefabId === 'ruler-0')
                    filteredValue.imageName = value.imageName;
                if (value.reportStyle !== prefabPerson?.reportStyle)
                    filteredValue.reportStyle = value.reportStyle;
                if (value.hunger !== prefabPerson?.hunger)
                    filteredValue.hunger = value.hunger;

                return [key, filteredValue];
            })
        ),
        PersonsEncounteredThisRun: PersonsEncounteredThisRun,
        CurrentResources: CurrentResources,
        InventoryItems: Object.entries(InventoryItems).map(([key, value]) => {
            return {
                prefabId: value.prefabId,
                ...filterProperties(value, 'affordable')
            }
        }),
        CurrentTutorialStage: CurrentTutorialStage,
        CurrentTime: CurrentTime,
        CurrentDay: CurrentDay,
        GameResetCount: GameResetCount,
        CurrentDeepestLevel: CurrentDeepestLevel,
        CurrentPowerLevel: CurrentPowerLevel,
        RememberUniqueAdventures: RememberUniqueAdventures,
        RememberSuccessfulAdventures: RememberSuccessfulAdventures,
        UnlockedRegions: UnlockedRegions,
        UnlockedAdventures: UnlockedAdventures,
        UnlockedUniqueBuildings: UnlockedUniqueBuildings,
        UnlockedVisitors: UnlockedVisitors,
        AdventureConditions: AdventureConditions,
        UIStateBuildMenuMinimized: document.getElementById('bottomscreen-bar').classList.contains('minimized'),
        UIStateTopscreenMenuMinimized: document.getElementById('topscreen-bar').classList.contains('minimized'),
        UIStateResourcesShown: document.getElementById('topscreen-bar').classList.contains('menu-resources'),
        UIStatePersonsShown: document.getElementById('topscreen-bar').classList.contains('menu-people'),
        // Adventure outcome notifications are rebuilt from the adventure's own outcome on load.
        MessageQueueMessages: MessageQueue.messages
.filter(msg => !isAdventureOutcomeMessage(msg))
.map(msg => ({
                heading: msg.heading,
                content: msg.content,
                callbackIdentifier: msg.callbackIdentifier,
                closeButtonText: msg.closeButtonText,
                rewards: msg.rewards,
                manualRemovalId: msg.manualRemovalId,
                additionalClass: msg.additionalClass,
                additionalButton: msg.additionalButton
            })),
        TipsShown: TipsShown,
        UnlockedInnovations: UnlockedInnovations,
        SelectedRulerPortrait: SelectedRulerPortrait,
        CurrentRerollCount: CurrentRerollCount,
        // The current visitor has no id of its own - it lives in CurrentVisitorId. A legacy id
        // (from an old save or from a mod prefab) is dropped rather than written back.
        CurrentVisitor: CurrentVisitor
            ? Object.fromEntries(Object.entries(CurrentVisitor).filter(([key]) => key !== 'id'))
            : CurrentVisitor,
        CurrentVisitorId: CurrentVisitorId,
        VisitorMemory: Object.fromEntries(
            Object.entries(VisitorMemory).map(([key, value]) => [
                key,
                filterProperties(value, '')
            ])
        ),
        NextVisitorProgress: NextVisitorProgress,
        CurrentVisitorProgress: CurrentVisitorProgress,
        RememberLastVisitors: RememberLastVisitors,
        UnlockedFeatures: UnlockedFeatures,
        PinnedUIElements: Object.entries(PinnedUIElements).map(([key, value]) => {
            return {
                prefabId: value.prefabId,
...filterProperties(value, '')
            }
        }),
        TileSizeCurrent: TileSizeCurrent,
        GameOptions: Object.fromEntries(
            Object.entries(GameOptions).map(([key, value]) => [key, value])
        ),
        ModUrls: ModUrls,
        Language: Language,
        OverworldStructures: OverworldStructures,
        OverworldStructureUpgrades: OverworldStructureUpgrades,
        GlobalTrackers: GlobalTrackers,
        PartyPresets: PartyPresets,
        CastleName: CastleName,
        CastleColor: CastleColor,
    };
    return saveData;
}

function filterProperties(obj, ...props) {
    const copy = { ...obj };
    props.forEach(prop => delete copy[prop]);
    return copy;
}

let hasValidPreviousSave = false;
let saveInProgress = false;
let previousSaveData = {};
let isReloading = false;

// Keep this conservative; Chromium keepalive limit is ~64KB
const MAX_KEEPALIVE_BYTES = 60000;

export function save (createFullSave = false) {
    if (!SavingActive)
        return Promise.resolve();

    if (isReloading)
        return Promise.resolve();

    if (saveInProgress)
        return Promise.resolve();

    saveInProgress = true;

    ticksSinceLastSave = 0;
    const data = collectGameState();
    const castle = CastleIdentifier;
    const powerLevel = CurrentPowerLevel;
    const powerLevelTopFiveAvg = CurrentPowerLevelTopFiveAverage;
    const gameResetCount = GameResetCount;

    // The save timestamp is different on every call, so it must not take part in the comparison.
    // Otherwise, every autosave would look like a change and nothing would ever be skipped.
    const comparable = {...data};
    delete comparable.SaveTimestamp;

    // Usually, only send the difference between the current and the last save
    if (!hasValidPreviousSave) {
        createFullSave = true;
        hasValidPreviousSave = true;
    }
    let dataToSend = (createFullSave) ? comparable : getDiff(previousSaveData, comparable);

    if (typeof dataToSend === 'undefined') {
        console.log('Nothing changed. Not saving anything.');
        lastSuccessfulSaveTimestamp = Date.now();
        saveInProgress = false;
        return Promise.resolve();
    }

    previousSaveData = structuredClone(comparable);

    // A difference that is not an object cannot carry the timestamp, so everything is sent instead.
    if (!dataToSend || typeof dataToSend !== 'object')
        dataToSend = comparable;

    // The timestamp is added to the payload that is actually sent, and never compared.
    dataToSend.SaveTimestamp = new Date().toISOString();

    // Combine saveData and castle into one object
    const postData = {
        save_data: dataToSend,
        full_save: createFullSave,
        castle: castle,
        powerLevel: powerLevel,
        powerLevelTopFiveAvg: powerLevelTopFiveAvg,
        gameResetCount: gameResetCount
    };

    const pageHidden = (document.visibilityState === 'hidden');
    const canUseKeepalive = pageHidden && JSON.stringify(postData).length <= MAX_KEEPALIVE_BYTES;

    return fetch(baseURL+ 'save-to-database.php', {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
        },
        keepalive: canUseKeepalive,
        body: JSON.stringify(postData),
    })
        .then(response => {
            if (!response.ok) {
                throw new Error('Save failed with status ' + response.status);
            }
            // 204 = success, no JSON response content
            lastSuccessfulSaveTimestamp = Date.now();
            console.log('Saved successfully.', new Date().toLocaleString());
            MessageQueue.removeMessageManually('saving-failed-reload');
        })
        .catch(error => {
            // Suppress expected errors during reload/abort
            const msg = (error && error.message) ? error.message : String(error);
            const isAbort = (error && error.name === 'AbortError');
            const isNetworkErrorMsg = /NetworkError when attempting to fetch resource/i.test(msg);
            const isGenericFailedToFetch = /Failed to fetch/i.test(msg);
            const isOffline = (typeof navigator !== 'undefined' && navigator && navigator.onLine === false);

            if (isReloading || isAbort || isNetworkErrorMsg) {
                console.debug('Save aborted due to reload.');
                return;
            }

            if (isGenericFailedToFetch && (canUseKeepalive || isOffline || pageHidden)) {
                console.debug('Non-fatal save error (likely keepalive size limit or offline).', { canUseKeepalive, isOffline });
                return;
            }

            console.error('Error:', error);
            throw error; // Re-throw so the importFromFile function knows it failed
        })
        .finally(() => {
            saveInProgress = false;
        });
}

function getDiff(oldData, newData) {
    if (typeof oldData !== typeof newData) {
        return newData;
    }

    if (typeof newData !== 'object' || newData === null) {
        return oldData !== newData ? newData : undefined;
    }

    if (Array.isArray(newData)) {
        if (!Array.isArray(oldData) || oldData.length !== newData.length || newData.some((v, i) => getDiff(oldData[i], v) !== undefined)) {
            return newData;
        }
        return undefined;
    }

    const diff = {};

    const keys = new Set([...Object.keys(oldData || {}), ...Object.keys(newData || {})]);

    for (const key of keys) {
        const oldVal = oldData?.[key];
        const newVal = newData?.[key];

        if (!(key in newData)) {
            diff[key] = null; // Property was removed
        } else {
            const subDiff = getDiff(oldVal, newVal);
            if (subDiff !== undefined) {
                diff[key] = subDiff;
            }
        }
    }

    return Object.keys(diff).length ? diff : undefined;
}

// Automatic saving

const autosaveInterval = 30;
let saveNextTick = false;
let ticksSinceLastSave = 0;
let lastSuccessfulSaveTimestamp = Date.now();
let lastAttemptedSaveTimestamp;


document.addEventListener('OnTickAlways', function() {
    ticksSinceLastSave++;

    if (!SavingActive)
        return;

    // Reload the page if the last autosave is too old.
    // This can happen on mobile if the browser is suspended into the background and the tab is now resumed.
    // We don't want to override the save with an outdated game state by accident.
    // It might also happen when saving fails. That part can be disabled via an option.
    if ((Date.now() >= lastSuccessfulSaveTimestamp + 100000 && GameOptions.optionFailedSaveRestartingEnabled !== false) || Date.now() >= lastAttemptedSaveTimestamp + 70000) {
        console.log("reloading to prevent loss of save progress.");
        isReloading = true;
        location.reload();
        return;
    }
    if (Date.now() >= lastSuccessfulSaveTimestamp + 40000 && GameOptions.optionFailedSaveRestartingEnabled !== false) {
        MessageQueue.addMessage(t('message.alert.savingFailed.title'), t('message.alert.savingFailed.body'), '', {
            closeButtonText: t('message.alert.savingFailed.close'),
            manualRemovalId: 'saving-failed-reload',
            additionalClass: 'blink-until-read'
        });
    }

    if (ticksSinceLastSave >= autosaveInterval || saveNextTick) {
        lastAttemptedSaveTimestamp = Date.now();
        save();
        saveNextTick = false;
    }
});

function registerSavingInNextTick() {
    saveNextTick = true;
}

document.addEventListener('OnResourceChanged', (event) => {
    // Resource change is not a critical event if the user has plenty
    // (i.e. do not save on every food consumption tick)
    if (CurrentResources[event.detail.resourceId] < 1000) {
        registerSavingInNextTick();
    }
});

document.addEventListener('OnBuildingChange', registerSavingInNextTick);
document.addEventListener('OnBuildingConstruction', registerSavingInNextTick);
document.addEventListener('OnPersonAssignedAsWorker', registerSavingInNextTick);
document.addEventListener('OnPersonAssignedAsAdventurer', registerSavingInNextTick);
document.addEventListener('OnAdventureStaged', registerSavingInNextTick);
document.addEventListener('OnNewPersonAdded', registerSavingInNextTick);
document.addEventListener('OnAdventureFinished', registerSavingInNextTick);
document.addEventListener('OnAdventureOutcomeDecided', registerSavingInNextTick);
document.addEventListener('OnRewardsClaimed', registerSavingInNextTick);
document.addEventListener('OnRulerCustomization', registerSavingInNextTick);
document.addEventListener('OnStartedSchoolLesson', registerSavingInNextTick);
document.addEventListener('OnPartyPresetsChanged', registerSavingInNextTick);
document.addEventListener('OnConfirmVisitorDeal', registerSavingInNextTick);
document.addEventListener('OnVisitorArrived', registerSavingInNextTick);
document.addEventListener('OnVisitorLeft', registerSavingInNextTick);
document.addEventListener('OnUIElementPinned', registerSavingInNextTick);
document.addEventListener('OnGameOptionChanged', registerSavingInNextTick);
document.addEventListener('OnModUrlsChanged', registerSavingInNextTick);
document.addEventListener('OnCastleNameChange', registerSavingInNextTick);
document.addEventListener('OnCastleColorChange', registerSavingInNextTick);
document.addEventListener('OnPersonColorChange', registerSavingInNextTick);
document.addEventListener('OnAdventureRegionReveal', registerSavingInNextTick);
document.addEventListener('OnOverworldStructureStateChanged', registerSavingInNextTick);
document.addEventListener('OnPersonPendingChanged', registerSavingInNextTick);



export function exportGameToFile() {
    const gameData = collectGameState();

    const jsonString = JSON.stringify(gameData, null, 2);
    const blob = new Blob([jsonString], { type: 'application/json' });
    const url = URL.createObjectURL(blob);

    const timestamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, -5);
    const castleName = (CastleName || 'castle-digger')
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/[^a-zA-Z0-9]/g, '-')
        .replace(/-+/g, '-')
        .replace(/^-|-$/g, '')
        .toLowerCase();
    const filename = `${castleName}_${timestamp}.json`;

    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);

    console.log(`Game exported successfully as ${filename}`);
}
