import {AdventureConditions, AdventurePlayCount, Adventures, CurrentPowerLevel, CurrentPowerLevelTopFiveAverage, CurrentRerollCount, MaxConcurrentAdventures, MinorAdventuresPerRegion, Persons, RememberSuccessfulAdventures, RememberUniqueAdventures, setState, UnlockedAdventures, UnlockedFeatures, UnlockedRegions} from './state.db96310d5d48.js';
import {interpolateAndRoundToNearestPositiveInt} from './utils.147fef576016.js';
import {isThereEnoughMoney, removeResource} from './resource-system.877ce7ae0dc5.js';
import {unassignAllPersonsFromAdventure} from './person-assignment-adventure.c66dc375027c.js';
import {PrefabAdventures} from './_game-data.edf2159c5424.js';
import {requestAdventureOutcome} from './adventure-outcome-state.bb84c31c1cb2.js';
import {openAdventureOutcomeUi} from './ui-element-adventure-outcome.6acc234c55f6.js';


// Re-Roll feature
document.addEventListener('OnAdventureRequestReroll', function() {
    if (isThereEnoughMoney(0,0,CurrentRerollCount)) {
        removeResource('money-denar', CurrentRerollCount);
        if (CurrentRerollCount < 3) {
            setState('CurrentRerollCount', CurrentRerollCount + 1);
        }
        regenerateUnstagedAdventures();
    }
});
document.addEventListener('OnAdventureClaimed', function() {
    setState('CurrentRerollCount', 0);
    regenerateUnstagedAdventures(true);
});



export function regenerateUnstagedAdventures(isAutomaticReroll = false) {
    if (!isAutomaticReroll) {
        for (const key in Adventures) {
            if (Adventures[key]?.state === "unstaged" || Adventures[key]?.state === "staged") {
                if (Adventures[key].type !== 'quest')
                    continue;
                if (Adventures[key].assignedPersonIds)
                    unassignAllPersonsFromAdventure(Adventures[key]);
                delete Adventures[key];
            }
        }
    }

    const adventureQuests = Object.values(Adventures).filter(a => a.type === 'quest');
    const neededAdventures = MaxConcurrentAdventures - adventureQuests.length;

    if (neededAdventures > 0) {
        const adventureBatch = setupFairBatchOfAdventures(neededAdventures);
        for (const [adventureId, adventure] of adventureBatch) {
            Adventures[adventureId] = adventure;
        }
    }

    document.dispatchEvent(new CustomEvent('OnAdventuresRegenerated'));
}



// Function to handle selecting an adventure
function stageAdventure(adventureId) {
    if (!Adventures[adventureId]) {
        console.error('Tried to stage an adventure that is not available:', adventureId);
        return;
    }
    if (Adventures[adventureId].state !== 'unstaged') {
        console.error('Tried to stage an adventure that is not unstaged:', adventureId);
        return;
    }

    const adventure = Adventures[adventureId];
    adventure.timeProgress = 0;
    adventure.assignedPersonIds = [];
    adventure.state = "staged";
    adventure.optionExtraLong = false;
    adventure.optionExtraRations = UnlockedFeatures.includes('adventure-extra-rations');
    adventure.optionExtraAlbus = false;
    adventure.optionExtraFlorin = false;

    if (adventure.onlyOnce)
        RememberUniqueAdventures.push(adventureId);

    const event = new CustomEvent('OnAdventureStaged', { detail: {adventureId: adventureId}});
    document.dispatchEvent(event);
}

document.addEventListener('OnAdventureModalOpened', (event) => {
    const adventure = Adventures[event.detail.adventureId];
    if (!adventure)
        return;
    if (adventure.state === 'unstaged')
        stageAdventure(event.detail.adventureId);
});

document.addEventListener('OnAdventureModalClosed', (event) => {
    const adventure = Adventures[event.detail.adventureId];
    if (!adventure)
        return;
    if (adventure.state === 'staged' && adventure.assignedPersonIds.length === 0)
        unstageAdventure(event.detail.adventureId);
});

function unstageAdventure(adventureId) {
    const adventure = Adventures[adventureId];
    if (!adventure)
        return;
    unassignAllPersonsFromAdventure(adventure);
    adventure.state = 'unstaged';
    if (RememberUniqueAdventures.includes(adventureId)) {
        setState('RememberUniqueAdventures', RememberUniqueAdventures.filter(item => item !== adventureId))
    }
    document.dispatchEvent(new CustomEvent('OnAdventureUnstaged', { detail: {adventureId: adventureId}}));
}

function unstartAdventure(adventureId) {
    const adventure = Adventures[adventureId];
    if (!adventure)
        return;
    adventure.timeProgress = 0;
    adventure.state = "staged";
    document.dispatchEvent(new CustomEvent('OnAdventureStaged', { detail: {adventureId: adventureId}}));
}


document.addEventListener('OnAdventureRequestStart', (event) => {
    const adventureId = event.detail.prefabId;
    const adventure = Adventures[adventureId];
    if (!adventure)
        return;

    switch (adventure.state) {
        case 'unstaged':
            console.error('This should never happen. Please report it: Adventure starting was requested for an unstaged adventure.')
            break;
        case 'staged':
            adventure.state = 'started';
            document.dispatchEvent(new CustomEvent('OnAdventureStarted', { detail: {adventureId: adventureId}}));
            break;
        case 'started':
            console.error('This should never happen. Please report it: Adventure start was requested for an already started adventure.')
            break;
        case 'completed':
            console.error('This should never happen. Please report it: Adventure start was requested for an already completed adventure');
            break;
        default:
            console.error('Unknown adventure state');
            break;
    }
});

document.addEventListener('OnAdventureRequestAbort', (event) => {
    const adventureId = event.detail.prefabId;
    const adventure = Adventures[adventureId];
    if (!adventure)
        return;

    switch (adventure.state) {
        case 'unstaged':
            console.error('This should never happen. Please report it: Adventure was aborted while still unstaged.')
            break;
        case 'staged':
            unstageAdventure(adventureId);
            break;
        case 'started':
            unstartAdventure(adventureId);
            break;
        case 'completed':
            console.error('This should never happen. Please report it: Tried to abort adventure that was already completed.')
            break;
        default:
            console.error('Unknown adventure state');
            break;
    }
});


document.addEventListener('OnGameStartLatest', function() {
    for (let index in Adventures) {
        const adventure = Adventures[index];
        if (!adventure)
            continue;
        if (adventure.state === 'completed')
            completeAdventure(index);
    }

    // Add all minor adventures
    if (UnlockedFeatures.includes('minor-adventures'))
        setupMinorAdventures();

    // Add a selection of quest adventures
    const questAdventures = Object.values(Adventures).filter(a => a.type === 'quest');
    const emptyAdventureCapacity = MaxConcurrentAdventures - questAdventures.length;
    if (emptyAdventureCapacity > 0) {
        const adventureBatch = setupFairBatchOfAdventures(emptyAdventureCapacity)
        for (const [adventureId, adventure] of adventureBatch) {
            Adventures[adventureId] = adventure;
        }
    }
}, { once: true });

document.addEventListener('OnNewUnlockedFeature', (event) => {
    if (event.detail.featureId === 'minor-adventures') {
        setupMinorAdventures();
        regenerateUnstagedAdventures();
    }
});

document.addEventListener('OnAdventureRegionReveal', (event) => {
    const regionId = event.detail?.regionId;
    if (regionId) {
        setupMinorAdventures(regionId);
    } else {
        setupMinorAdventures();
    }
});

function grantGuildExpeditions() {
    addMinorAdventures(12);
    document.dispatchEvent(new CustomEvent('OnAdventuresRegenerated'));
}

document.addEventListener('OnUniqueBuildingUnlocked', (event) => {
    if (event.detail?.prefabId === 'building-adventurers-guild')
        grantGuildExpeditions();
});

document.addEventListener('OnInnovationAdded', (event) => {
    if (event.detail?.id === 'ultimate-building-adventurers-guild')
        grantGuildExpeditions();
});

// Adds minor adventures immediately, ignoring the per-region limit that
// setupMinorAdventures() enforces.
function addMinorAdventures(amount) {
    const candidates = Object.entries(PrefabAdventures).filter(([adventureId, adventure]) =>
        adventure && adventure.type === 'minor' && checkAdventureValidity(adventureId)
    );

    let added = 0;
    while (added < amount && candidates.length > 0) {
        const randomIndex = Math.floor(Math.random() * candidates.length);
        const [adventureId, adventure] = candidates.splice(randomIndex, 1)[0];
        Adventures[adventureId] = setupNewAdventure(adventure, adventureId);
        added++;
    }
}

function setupMinorAdventures(regionId) {
    const regionCounts = {};
    for (const existing of Object.values(Adventures)) {
        if (existing?.type !== 'minor') continue;
        const coord = existing.coordinates?.find(c => UnlockedRegions.includes(c.region));
        if (!coord) continue;
        const existingRegion = coord.region;
        if (!regionCounts[existingRegion]) regionCounts[existingRegion] = 0;
        regionCounts[existingRegion]++;
    }

    const minorAdventures = Object.entries(PrefabAdventures).filter(([, adventure]) => adventure && adventure.type === 'minor');
    const validAdventures = minorAdventures.filter(([adventureId]) => checkAdventureValidity(adventureId));

    let filteredAdventures;
    if (regionId) {
        filteredAdventures = validAdventures.filter(([, adventure]) =>
            adventure.coordinates.some(c => c.region === regionId)
        );
    } else {
        filteredAdventures = validAdventures;
    }

    const count = filteredAdventures.length;
    for (let i = 0; i < count; i++) {
        const [adventureId, adventure] = getNextRandomElement(filteredAdventures);

        const coord = adventure.coordinates.find(c => UnlockedRegions.includes(c.region));
        if (!coord) continue;

        const region = coord.region;
        if (!regionCounts[region]) {
            regionCounts[region] = 0;
        }

        if (regionCounts[region] < MinorAdventuresPerRegion) {
            Adventures[adventureId] = setupNewAdventure(adventure, adventureId);
            regionCounts[region]++;
        }
    }
}

function setupFairBatchOfAdventures(numberOfQuestChoices) {
    // Some free re-rolls if the choices are too easy or too hard
    let adventureBatch = setupNextBatchOfAdventures(numberOfQuestChoices);
    const freeReRolls = 3;
    let freeReRollCounter = 0;
    let goodCandidatesFound = false;
    while (freeReRollCounter <= freeReRolls && goodCandidatesFound === false) {
        freeReRollCounter++;
        let tooEasyCounter = 0;
        let tooHardCounter = 0;
        let regularCounter = 0;
        adventureBatch.forEach(([, item]) => {
            if (item.difficultyNumerical > 1.4)
                tooHardCounter++;
            if (item.difficultyNumerical < 0.6)
                tooEasyCounter++
            if (item.difficultyNumerical > 0.65 && item.difficultyNumerical < 0.8)
                regularCounter++
        });
        if (tooHardCounter > 1 || tooEasyCounter > 1 || regularCounter === 0)
            adventureBatch = setupNextBatchOfAdventures(numberOfQuestChoices);
        else
            goodCandidatesFound = true;
    }
    return adventureBatch;
}

function setupNextBatchOfAdventures(num) {
    let adventureBatch = getRandomAdventures(num);
    let progressiveScalingWithIteration = 0; // Every quest suggestion is harder than the next, so the player always has a meaningful choice
    for (let index in adventureBatch) {
        const [adventureId, adventure] = adventureBatch[index];
        setupNewAdventure(adventure, adventureId, progressiveScalingWithIteration);
        progressiveScalingWithIteration++;
    }
    adventureBatch.sort((a, b) => a[1].difficultyNumerical - b[1].difficultyNumerical);
    return adventureBatch;
}

function setupNewAdventure(adventure, adventureId, optionalScaling = 0) {
    adventure.duration = PrefabAdventures[adventureId].duration;
    adventure.state = "unstaged";
    adventure.currentPreviewImage = getNextRandomElement(adventure.imageNamePreview ?? [""]);
    adventure.currentName = getNextRandomElement(adventure.names);
    if (!adventure.skillRequirementsBase)
        adventure.skillRequirementsBase = {
            skillBuilder: 0,
            skillForager: 0,
            skillWorker: 0
        }
    if (!adventure.helpfulTraits)
        adventure.helpfulTraits = [];
    // empty string instead of null to prevent errors further down the line
    if (!adventure.bad)
        adventure.bad = [""];
    if (!adventure.regular && !adventure.good) {
        adventure.regular = [""];
        adventure.good = [""];
    }
    // it suffices to have regular or good outcome; there is no need to specify both as a duplicate
    if (!adventure.regular)
        adventure.regular = adventure.good;
    if (!adventure.good)
        adventure.good = adventure.regular;
    if (!adventure.found_person)
        adventure.found_person = [""];
    if (!adventure.found_person_multiple)
        adventure.found_person_multiple = adventure.found_person;


    const filteredRegions = adventure.coordinates.filter(coordinate => UnlockedRegions.includes(coordinate.region))
    if (filteredRegions.length > 0)
        adventure.currentCoordinate = getNextRandomElement(filteredRegions);
    else
        return adventure;

    // Each adventure can be automatically scaled from 50% to 250% difficulty relative to its regular 100% difficulty
    const minQuestScaleMultiplierBase = 0.5;
    const maxQuestScaleMultiplierBase = 1.5;
    const minQuestScaleMultiplier = minQuestScaleMultiplierBase + (optionalScaling / 2);
    let maxQuestScaleMultiplier = maxQuestScaleMultiplierBase * (1 + optionalScaling / 2);

    // In the beginning we don't need too hard quests
    if (CurrentPowerLevel < 100)
        maxQuestScaleMultiplier = maxQuestScaleMultiplierBase + (maxQuestScaleMultiplier - maxQuestScaleMultiplierBase) * (CurrentPowerLevel / 100);
    const questScalingMultiplier = Math.random() * (maxQuestScaleMultiplier - minQuestScaleMultiplier) + minQuestScaleMultiplier;
    adventure.requiredPersons = getRandomInRange(adventure.requiredPersonsMin, adventure.requiredPersonsMax);
    const personCount = Object.keys(Persons).filter(id =>
        Persons[id].assignment !== 'pending'
        && Persons[id].assignment !== 'removed'
    ).length;

    // Don't ask a player to send more characters away than he has
    if (adventure.requiredPersons > personCount)
        adventure.requiredPersons = personCount;

    // Quests with many required persons will not only be done by the best of the best; adjust the required skills accordingly
    const requiredPersonFactor = adventure.requiredPersons < 4 ? adventure.requiredPersons : 3 + (adventure.requiredPersons - 3 * 0.5);
    adventure.skillRequirements = {};
    adventure.skillRequirements.skillBuilder = Math.round(adventure.skillRequirementsBase.skillBuilder * requiredPersonFactor * questScalingMultiplier);
    adventure.skillRequirements.skillForager = Math.round(adventure.skillRequirementsBase.skillForager * requiredPersonFactor * questScalingMultiplier);
    adventure.skillRequirements.skillWorker = Math.round(adventure.skillRequirementsBase.skillWorker * requiredPersonFactor * questScalingMultiplier);
    adventure.outcome = null;

    // How difficult an adventure really is for the player is decided by its relation to their power level
    // Quest scaling multiplier makes the quest easier or harder, difficulty multiplier is relative to the player and responsible for the rewards.
    let difficulties = getDifficultyNames(CurrentPowerLevel);
    const averageSkillsRequiredSum = (adventure.skillRequirements.skillBuilder + adventure.skillRequirements.skillForager + adventure.skillRequirements.skillWorker) / adventure.requiredPersons;
    let difficultyMultiplier = averageSkillsRequiredSum / (CurrentPowerLevelTopFiveAverage * 0.5 + CurrentPowerLevel / personCount * 0.5);
    if (difficultyMultiplier < minQuestScaleMultiplierBase) difficultyMultiplier = minQuestScaleMultiplierBase;
    if (difficultyMultiplier > maxQuestScaleMultiplierBase) difficultyMultiplier = maxQuestScaleMultiplierBase;
    const scaledIndex = Math.min(difficulties.length - 1,Math.max(0,Math.round(((difficultyMultiplier - minQuestScaleMultiplierBase) / (maxQuestScaleMultiplierBase - minQuestScaleMultiplierBase)) * (difficulties.length - 1))));
    adventure.difficultyNumerical = difficultyMultiplier;
    adventure.difficulty = difficulties[scaledIndex];

    // Committing more persons as well as harder difficulties should provide greater rewards
    const personRequirementMultiplier = 1 + (adventure.requiredPersons / adventure.requiredPersonsMin) * 0.2;
    adventure.possibleRewards = adventure.possibleRewardsBase.map(reward => {
        return {
            ...reward,
            baseAmount: (reward.fixedAmount) ? reward.baseAmount : Math.round(reward.baseAmount * personRequirementMultiplier * (1 + difficultyMultiplier / 2)),
            maxAmount: (reward.fixedAmount) ? reward.maxAmount : Math.round(reward.maxAmount * personRequirementMultiplier * (1 + difficultyMultiplier / 2))
        };
    });
    adventure.expectedLootAmount = interpolateAndRoundToNearestPositiveInt(0, 7, personRequirementMultiplier * (Math.min(difficultyMultiplier, 1.4) - 0.4));
    // At higher levels all adventures flat-out give bigger rewards. Indicate that.
    if (CurrentPowerLevel > 1000)
        adventure.expectedLootAmount++;
    else if (adventure.expectedLootAmount > 7)
        adventure.expectedLootAmount = 7;
    if (CurrentPowerLevel > 2000)
        adventure.expectedLootAmount++;
    else if (adventure.expectedLootAmount > 8)
        adventure.expectedLootAmount = 8;

    return adventure;
}

function getDifficultyNames(powerLevel) {
    let difficulties = ["easy", "regular",
        "moderate",
        "challenging"];
    if (powerLevel > 100) // The scale gets finer as the game progresses (maximum early difficulty is easier than maximum late game difficulty)
        difficulties = ["easy", "regular",
            "moderate",
            "challenging",
            "relentless"];
    if (powerLevel > 150)
        difficulties = ["easy", "regular",
            "moderate",
            "challenging",
            "relentless",
            "heroic"];
    if (powerLevel > 300)
        difficulties = ["easy", "regular",
            "moderate",
            "challenging",
            "relentless",
            "heroic",
            "insane"];
    if (powerLevel > 500)
        difficulties = ["easy", "regular",
            "moderate",
            "challenging",
            "relentless",
            "heroic",
            "insane",
            "impossible"];

    return difficulties;
}

function checkAdventureValidity(key) {
    if (Adventures[key])
        return false;
    if (PrefabAdventures[key].powerLevelMin > CurrentPowerLevel)
        return false;
    if (PrefabAdventures[key].powerLevelMax < CurrentPowerLevel)
        return false;
    if (PrefabAdventures[key].onlyOnce && RememberUniqueAdventures.includes(key))
        return false;
    if (PrefabAdventures[key].onlyUntilSuccess && RememberSuccessfulAdventures.includes(key))
        return false;
    if (PrefabAdventures[key].locked && !UnlockedAdventures.includes(key))
        return false;
    if (PrefabAdventures[key].requiresCondition !== "" &&
        !AdventureConditions.includes(PrefabAdventures[key].requiresCondition))
        return false;
    if (!PrefabAdventures[key].coordinates.some(coordinate => UnlockedRegions.includes(coordinate.region)))
        return false;

    return true;
}

let previousQuests = [];
function getRandomAdventures(num) {
    const adventureKeys = Object.keys(PrefabAdventures);
    let filtered = adventureKeys.filter(key => checkAdventureValidity(key) && PrefabAdventures[key].type !== 'minor');

    // Overwrite logic (used by some adventures that seem similar, but feature a different unique outcome to surprise the player)
    const groupMap = new Map(); // Map<groupId, Set of keys>
    for (const key of adventureKeys) {
        const overwriteKey = PrefabAdventures[key].overwritesQuest;
        const groupId = overwriteKey || key;
        if (!groupMap.has(groupId)) groupMap.set(groupId, new Set());
        groupMap.get(groupId).add(key);
        if (overwriteKey) groupMap.get(groupId).add(overwriteKey);
    }

    // Determine allowed quests
    const allowedKeys = new Set(filtered); // Start from all filtered
    for (const group of groupMap.values()) {
        const groupArray = [...group];
        const hasActive = groupArray.some(k => Adventures[k]);

        if (hasActive) {
            // Remove all members of this group from the allowed keys
            for (const k of groupArray) allowedKeys.delete(k);
        } else {
            // Keep one random member from the group
            const presentInFiltered = groupArray.filter(k => allowedKeys.has(k));
            if (presentInFiltered.length > 1) {
                const keep = presentInFiltered[Math.floor(Math.random() * presentInFiltered.length)];
                for (const k of presentInFiltered) {
                    if (k !== keep) allowedKeys.delete(k);
                }
            }
        }
    }

    filtered = filtered.filter(key => allowedKeys.has(key));

    // Separate previous quests from new quests
    const newQuests = filtered.filter(key => !previousQuests.includes(key));
    const previousQuestKeys = filtered.filter(key => previousQuests.includes(key));
    const shuffledNewQuests = newQuests.sort(() => 0.5 - Math.random());
    const combinedQuests = shuffledNewQuests.concat(previousQuestKeys);
    const selectedQuests = combinedQuests.slice(0, num);

    // Update the previous quests array
    const rememberQuestCount = combinedQuests.length / 2 + 1;
    previousQuests = previousQuests.concat(selectedQuests).slice(-rememberQuestCount);

    return selectedQuests.map(key => [key, structuredClone(PrefabAdventures[key])]);
}


function progressAllAdventures(steps) {
    for (let key in Adventures) {
        const adventure = Adventures[key];
        if (!adventure)
            continue;

        if (adventure.state !== "started")
            continue;

        adventure.timeProgress += steps;

        if (adventure.timeProgress >= adventure.duration) {
            completeAdventure(key);
            const event = new CustomEvent('OnAdventureFinished', { detail: {id: key}});
            document.dispatchEvent(event);
        }
    }
}


document.addEventListener('OnTick', function() {
    progressAllAdventures(1);
});

document.addEventListener('OnTickFastForward', function(e) {
    progressAllAdventures(e.detail.seconds);
});



function completeAdventure(adventureId) {
    const adventure = Adventures[adventureId];
    if (!adventure)
        return;
    if (adventure.state === 'completed')
        return;

    adventure.state = "completed";

    if (!AdventurePlayCount[adventureId])
        AdventurePlayCount[adventureId] = 0;
    AdventurePlayCount[adventureId]++;
}


document.addEventListener('OnAdventureRequestClaim', function (event) {
    const adventureId = event.detail.prefabId;
    try {
        requestAdventureOutcome(adventureId);
    } catch (error) {
        console.error('Preparing the adventure report failed.', error);
    }
    // Open the window either way, even if the above request failed.
    // ...else, this could lock the party forever.
    openAdventureOutcomeUi(adventureId);
});


function getRandomInRange(min, max) {
    return Math.floor(Math.random() * (max - min + 1)) + min;
}

const maxArrays = 10;
const arrayUnusedIndicesMap = new Map();
function getNextRandomElement(array) {
    if (array.length === 0) {
        throw new Error("Array cannot be empty");
    }

    let unusedIndices = arrayUnusedIndicesMap.get(array);

    // Initialize unusedIndices if not already initialized
    if (!unusedIndices || unusedIndices.length === 0) {
        unusedIndices = Array.from(array.keys()); // Create a list of indices [0, 1, 2, ..., array.length-1]
        arrayUnusedIndicesMap.set(array, unusedIndices);
    }

    // Get a random index from unusedIndices
    const randomIndex = Math.floor(Math.random() * unusedIndices.length);
    const selectedIndex = unusedIndices[randomIndex];

    // Remove the used index from unusedIndices
    unusedIndices.splice(randomIndex, 1);

    // Update the map with the new unusedIndices array
    arrayUnusedIndicesMap.set(array, unusedIndices);

    // Clean up the map if its size exceeds the maximum allowed arrays
    if (arrayUnusedIndicesMap.size > maxArrays) {
        const firstKey = arrayUnusedIndicesMap.keys().next().value;
        arrayUnusedIndicesMap.delete(firstKey);
    }

    // Return the selected element
    return array[selectedIndex];
}

