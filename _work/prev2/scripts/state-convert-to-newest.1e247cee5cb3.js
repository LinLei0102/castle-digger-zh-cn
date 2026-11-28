import {ModUrls, setState} from './state.db96310d5d48.js';
import {
    Resources,
    Buffs,
    PrefabBuildings,
    PrefabPersons,
    PrefabAdventures,
    PrefabOverworldStructures,
    Innovations,
    Traits,
    sanitizeModUrlList,
    loadModData
} from './_game-data.edf2159c5424.js';


/*
 * Converts a loaded save game into the format that this build of the game expects.
 *
 * Every save that this build writes carries the number of the format it is in, in "SaveVersion".
 * A save without a usable version number predates versioned saves and is a legacy save; it is
 * brought up to date here. A save that already carries the current version number is left
 * completely untouched.
 *
 * When the format changes again, raise CURRENT_SAVE_VERSION and append a step with that number to
 * the end of STEPS instead of changing an existing one. A step runs when the save is older than the
 * version of that step, so the steps always run from the oldest version to the newest and a save
 * only gets the steps it actually still needs.
 *
 */

// The version number of the save format this build writes and expects. Every save this build
// produces carries it in "SaveVersion"; a save without a version number is a legacy save.
export const CURRENT_SAVE_VERSION = 14;

// The class the old adventure report message carried. Only this migration may ever mention it
// again; no runtime code may produce or look for it.
const LEGACY_OUTCOME_MESSAGE_CLASS = 'mission-outcome';

// Without these collections there is nothing to load, and treating the leftovers as an empty
// game would destroy the save during the next autosave. The resource values are checked
// separately, because a save from before format version 7 carries them in "Resources" and a
// newer one in "CurrentResources".
const CORE_COLLECTIONS = ['Persons', 'Buildings', 'Adventures'];

// The save fields that hold a map. json_encode() writes an empty map as an empty list, so these
// can arrive as [] even though the game expects an object. The list fields of a save
// (InventoryItems, PinnedUIElements, MessageQueueMessages, UnlockedRegions, ...) are left alone,
// because an empty list is a correct and meaningful value for them.
const MAP_FIELDS = [
    ...CORE_COLLECTIONS,
    'Resources',
    'CurrentResources',
    'AdventurePlayCount',
    'VisitorMemory',
    'GameOptions',
    'OverworldStructures',
    'OverworldStructureUpgrades',
    'GlobalTrackers'
];

const VALID_ADVENTURE_STATES = ['unstaged', 'staged', 'started', 'completed'];

export class SaveConversionError extends Error {
    constructor(message, detail) {
        super(message);
        this.name = 'SaveConversionError';
        this.detail = detail ?? null;
    }
}


/**
 * Brings a loaded save game into the format that this build of the game expects.
 * The passed object is modified in place and returned.
 *
 * @param {object} data the parsed save game
 * @returns {Promise<object>} the conversion report
 * @throws {SaveConversionError} if the data is not a save game or a conversion step failed
 */
export async function convertSaveToNewest(data) {
    const report = {
        saveVersion: null,
        legacy: false,
        stepsRun: [],
        repairs: [],
        errors: []
    };

    assertConvertibleSave(data);
    normalizeEmptyCollections(data, report);

    const saveVersion = readSaveVersion(data);
    report.saveVersion = saveVersion;
    report.legacy = (saveVersion === null);

    if (report.legacy) {
        console.log('This save game has no version number and predates version ' + CURRENT_SAVE_VERSION + '. It is being converted.');
    } else if (saveVersion > CURRENT_SAVE_VERSION) {
        // A save from a newer build. It is reported but not refused, because refusing would lock
        // such a player out of their save, and it is not converted either - this build cannot know
        // what its own version number means, let alone which steps it already went through.
        console.warn('The save game has format version ' + saveVersion + ', but this build of the game only knows version ' + CURRENT_SAVE_VERSION + '. It comes from a newer version of the game and is loaded, but not converted, anyway.');
    }

    // Mods have to be merged into the game data collections before anything reads a prefab from them,
    // which is why this is not part of the list of plain window assignments in state-load.js.
    // A hand-edited save may contain unusable URLs, so the list is sanitized before it is used.
    setState('ModUrls', sanitizeModUrlList(data.ModUrls));
    await loadModData(ModUrls);
    repairOverworldStructureStages(data, report);
    restoreOverworldUpgradeBonuses(data, report);

    for (const step of STEPS) {
        if (saveVersion !== null && saveVersion >= step.version)
            continue;
        try {
            step.migrate(data, report);
        } catch (error) {
            const message = (error && error.message) ? error.message : String(error);
            report.errors.push({step: step.name, message: message});
            throw new SaveConversionError('The save game could not be converted (' + step.name + '): ' + message, {step: step.name, error: error});
        }
        report.stepsRun.push(step.name);
    }

    // Only a converted save is stamped with the current version so that its next save does not run
    // the whole ladder again. A save that is already current keeps the version number it came with,
    // and a save from a newer build is never downgraded to a version this build would then convert.
    if (report.stepsRun.length > 0)
        data.SaveVersion = CURRENT_SAVE_VERSION;

    window.SaveConversionReport = report;
    printConversionReport(report);
    return report;
}


/**
 * Turns a loaded save game into the format that this build of the game expects.
 * Every sub migration is idempotent, so running them on a save that is already current changes
 * nothing. Add new format changes as new steps, never by editing an existing one.
 *
 * Every step carries the version number it upgrades a save to, and it runs for every save that is
 * older than that number. Several steps can share a version, which means they belong to the same
 * format change and run in the order they are listed in.
 */
const STEPS = [
    {
        version: 1,
        name: 'normalize-legacy-save',
        migrate: normalizeLegacySave
    },
    {
        // A legacy save still carries the old adventure report format: the decided outcome lives in
        // "outcomeObj" / "rewards" directly on the adventure, and a report that is still in the
        // message queue is a pre-rendered HTML blob marked with the "mission-outcome" class.
        version: 1,
        name: 'legacy-adventure-outcomes',
        migrate: migrateLegacyAdventureOutcomes
    },
    {
        // Every image the game data names is named by the file it loads: webp/<name>_100.webp,
        // relative to the family's own folder. A save written before that carried the shipped
        // .png or .gif name, which the atlas index is no longer keyed by, so a name that is not a
        // deployed one yet is rewritten here instead of being left to resolve to a file the
        // runtime would have to guess.
        version: 2,
        name: 'webp-image-names',
        migrate: migrateToWebpImageNames
    },
    {
        // The family folder is part of the image name now, because a name says where its file
        // lives and nothing prepends a folder any more: portraits/webp/male-1_100.webp rather
        // than webp/male-1_100.webp. The version 2 step produced the names without the folder,
        // and a save older than that the shipped names, so both are brought to the full path
        // here. Which folder a field's images live in is known, and is the one thing the two
        // older forms leave to be said.
        version: 3,
        name: 'webp-image-paths',
        migrate: migrateToWebpImagePaths
    },
    {
        // The game used to call the three character values "stats" and the special ones
        // "abilities". Both are now "skills" and "traits", and the names are part of the save
        // format: person fields, adventure fields, reward types and ids, innovation ids and the
        // current visitor's trade offers all carry the old spelling. A save written before this
        // step is translated here; a save written after it already uses the new names.
        version: 4,
        name: 'skill-trait-renames',
        migrate: migrateSkillTraitRenames
    },
    {
        // Very old saves kept the ruler's portrait only on the ruler itself, so the separate
        // SelectedRulerPortrait stayed null even after the portrait had been changed. A reset
        // copies that field into sessionStorage, and sessionStorage turns null into the string
        // "null", which then became the ruler's image. The fallback is filled in here, after the
        // image names have been brought to their deployed paths.
        version: 5,
        name: 'ruler-portrait-fallback',
        migrate: migrateRulerPortraitFallback
    },
    {
        // The ultimate building conditions count lifetime facts, and the counters
        // only exist since this build. A save that already owns buildings and
        // subjects is seeded from them so that an established save does not start
        // at zero. A new save starts empty, as the counters are meant to count
        // from now on.
        version: 6,
        name: 'global-tracker-backfill',
        migrate: migrateGlobalTrackers
    },
    {
        // Resource definitions are game data now, and only their mutable values belong to the
        // save. A save written before this step carries the whole Resources collection, with the
        // amount in a "value" field; from this version on the amounts live in CurrentResources.
        version: 7,
        name: 'current-resources',
        migrate: migrateResourcesToCurrentResources
    },
    {
        // Ruins messages used to be built with the id and the recipient of their buff and
        // report-style rewards swapped: the reward named the person where the effect belongs and
        // the effect where the person belongs. Claiming such a message crashes on the unknown
        // person, so those rewards are dropped from the queued message here. The rest of the
        // message, including its other rewards, stays claimable.
        version: 8,
        name: 'ruins-claimed-reward-swap',
        migrate: migrateSwappedRuinsRewards
    },
    {
        // The adventure images used to sit together in adventures/webp/. They now live in one
        // folder per game-data file, adventures/<quest-folder>/webp/, and the prefab names the
        // full path. A save carries the preview image of every staged adventure, so the old path
        // is rewritten to the one its prefab now names.
        version: 10,
        name: 'adventure-image-subfolders',
        migrate: migrateAdventureImageSubfolders
    },
    {
        // The WebP files no longer carry a size suffix: there is one full-size file per image and
        // one "-static" file, and the older saves still name the "_100" forms the earlier steps
        // produced. Every field that holds an image name is rewritten here, so a save that already
        // went through versions 2 and 3 lands on the current names too.
        version: 11,
        name: 'webp-drop-size-suffix',
        migrate: migrateToSuffixlessWebpNames
    },
    {
        // The version 11 step dropped the size suffix from every image name except the one a
        // finished adventure keeps in its report, so such a save can still name a "_100" file
        // that no longer exists. That one field is rewritten here.
        version: 12,
        name: 'adventure-report-image-suffix',
        migrate: migrateAdventureReportImageSuffix
    },
    {
        // A person used to store the slot separately for a building and for an adventure.
        // Both are one optional `personSlot` now. The old field is resolved from the person's
        // current assignment when both are present.
        version: 13,
        name: 'person-slot-field-rename',
        migrate: migratePersonSlotFields
    },
    {
        // Traits used to be stored and compared as English display names.
        // They are stable IDs now, so a save written before this step has to be translated.
        // Unknown values (for example from a mod that has not been updated) stay unchanged.
        // Profession values are flavor text and stay as display strings, so they are not converted.
        version: 14,
        name: 'trait-ids',
        migrate: migrateTraitIds
    }
];


function normalizeLegacySave(data, report) {
    // Phase A - translations that need neither the game data nor the window object.
    migrateVisitorId(data, report);
    migrateInventoryItemsToArray(data, report);
    migrateAdventures(data, report);
    migratePersonProperties(data, report);
    migrateUnlockedRegions(data, report);

    // Phase B - repairs that need the game data (including the data of the loaded mods).
    migrateResources(data, report);
    migrateInventoryItems(data, report);
    migratePersons(data, report);
    migrateBuildings(data, report);
    migrateAdventuresToGameData(data, report);
}


// ===== Phase A - no prefabs required =====

// The current visitor has no id of its own since the id was removed from the visitor prefabs.
function migrateVisitorId(data, report) {
    if (!data.CurrentVisitor || typeof data.CurrentVisitor !== 'object' || !data.CurrentVisitor.id)
        return;
    if (data.CurrentVisitorId == null)
        data.CurrentVisitorId = data.CurrentVisitor.id;
    delete data.CurrentVisitor.id;
    repair(report, 'CurrentVisitor.id', 'Moved the id of the current visitor into CurrentVisitorId.');
}


// An inventory was accidentally saved as an object instead of an array (2025-04-18).
function migrateInventoryItemsToArray(data, report) {
    if (Array.isArray(data.InventoryItems))
        return;
    if (data.InventoryItems && typeof data.InventoryItems === 'object') {
        data.InventoryItems = Object.values(data.InventoryItems);
        repair(report, 'InventoryItems', 'Converted an inventory that was saved as an object back into an array.');
    } else {
        data.InventoryItems = [];
    }
}


function migrateAdventures(data, report) {
    for (const [adventureId, adventure] of Object.entries(data.Adventures)) {
        if (!adventure || typeof adventure !== 'object')
            continue;

        // The map key is the adventure id. Saves from before that id moved out of the prefab
        // still carry an "id" field; it is dropped, and only a disagreement is worth reporting.
        if (adventure.id) {
            if (adventure.id !== adventureId)
                console.warn("Adventure '" + adventureId + "' was saved under a different id ('" + adventure.id + "'). Using the map key.");
            delete adventure.id;
        }

        // Old saves kept the state in two boolean fields instead of the state field.
        if (adventure.started)
            adventure.state = 'started';
        if (adventure.completed)
            adventure.state = 'completed';
        delete adventure.started;
        delete adventure.completed;
        if (typeof adventure.state === 'undefined' || !VALID_ADVENTURE_STATES.includes(adventure.state)) {
            if (typeof adventure.state !== 'undefined')
                repair(report, 'Adventures.' + adventureId + '.state', 'Replaced the unknown adventure state "' + adventure.state + '" with "staged".');
            adventure.state = 'staged';
        }

        if (!adventure.type) {
            console.log("Adventure had no type. Setting the type to quest.");
            adventure.type = "quest";
        }

        // Old adventures included HTML in their currentName behind a "|".
        if (adventure.currentName)
            adventure.currentName = adventure.currentName.split('|')[0];

        // empty arrays are not saved; restore:
        if (!Array.isArray(adventure.assignedPersonIds))
            adventure.assignedPersonIds = [];
    }
}


function migratePersonProperties(data, report) {
    // The portraits of the ruler are saved separately from the portrait of the person itself.
    if (typeof data.SelectedRulerPortrait === 'string' && data.SelectedRulerPortrait.includes('.jpeg')) {
        data.SelectedRulerPortrait = data.SelectedRulerPortrait.replace('.jpeg', '.png');
        repair(report, 'SelectedRulerPortrait', 'Converted the legacy .jpeg portrait of the ruler to .png.');
    }

    for (const [personId, person] of Object.entries(data.Persons)) {
        if (!person || typeof person !== 'object')
            continue;

        if (person.reportStyle === 'king')
            person.reportStyle = 'first-person';
        if (person.reportStyle === 'taciturn')
            person.reportStyle = 'default';

        if (typeof person.imageName === 'string' && person.imageName.includes('.jpeg'))
            person.imageName = person.imageName.replace('.jpeg', '.png');

        // Some portraits were saved with the undead image twice.
        if (typeof person.imageName === 'string' && person.imageName.includes('undead-undead'))
            person.imageName = person.imageName.replace('undead-undead', 'undead');

        // A person that was not assigned anywhere was saved with an empty string instead of null.
        if (person.assignment === '')
            person.assignment = null;
    }
}


function migrateUnlockedRegions(data, report) {
    // The region of the castle itself is always unlocked.
    if (!Array.isArray(data.UnlockedRegions) || data.UnlockedRegions.includes('region-castle'))
        return;
    data.UnlockedRegions.push('region-castle');
    repair(report, 'UnlockedRegions', 'Unlocked the castle region, which has to be unlocked in every save.');
}


// ===== Phase B - needs the game data, including the data of the loaded mods =====

function migrateResources(data, report) {
    if (!data.Resources || typeof data.Resources !== 'object')
        return;
    let removed = 0;
    for (const resourceId of Object.keys(data.Resources)) {
        if (!Resources[resourceId]) {
            delete data.Resources[resourceId];
            removed++;
        }
    }
    if (removed > 0)
        repair(report, 'Resources', 'Removed ' + removed + ' resource(s) that the game does not know any more.');
}


function migrateResourcesToCurrentResources(data, report) {
    const current = data.CurrentResources;
    if (current && typeof current === 'object' && !Array.isArray(current) && Object.keys(current).length > 0) {
        delete data.Resources;
        return;
    }

    const saved = data.Resources;
    if (!saved || typeof saved !== 'object')
        return;

    const currentResources = {};
    let removed = 0;
    for (const [resourceId, savedResource] of Object.entries(saved)) {
        if (!Resources[resourceId]) {
            removed++;
            continue;
        }
        const value = Number(savedResource?.value);
        currentResources[resourceId] = Number.isFinite(value) ? value : 0;
    }

    data.CurrentResources = currentResources;
    delete data.Resources;
    if (removed > 0)
        repair(report, 'CurrentResources', 'Removed ' + removed + ' resource(s) that the game does not know any more.');
}


function migrateInventoryItems(data, report) {
    const items = Array.isArray(data.InventoryItems) ? data.InventoryItems : [];
    const known = items.filter(item => item && typeof item === 'object' && item.prefabId);
    if (known.length !== items.length)
        repair(report, 'InventoryItems', 'Removed ' + (items.length - known.length) + ' unknown item(s) from the inventory.');
    data.InventoryItems = known;
}


function migratePersons(data, report) {
    for (const [personId, person] of Object.entries(data.Persons)) {
        if (!person || typeof person !== 'object')
            continue;

        const prefabPerson = PrefabPersons[personId];
        if (!prefabPerson) {
            console.error('Missing prefab for person ' + personId);
            continue;
        }

        // A person can have a key but no prefabId and no base skills. Reset it to the default.
        // A legacy save still carries the old "stat*Base" names until the version 4 step renames
        // them, so both spellings count as present here.
        if (person.prefabId == null ||
            (person.skillBuilderBase ?? person.statBuilderBase) == null ||
            (person.skillForagerBase ?? person.statForagerBase) == null ||
            (person.skillWorkerBase ?? person.statWorkerBase) == null) {
            console.warn('Detected an error with the person ' + personId + '. The person will now be reset to default. Please report this issue with as much detail as possible in the discord if you are reading this message.');
            person.prefabId = personId;
            // The prefabs only carry "skillBuilder", the base values are created from them.
            person.skillBuilderBase = prefabPerson.skillBuilderBase ?? prefabPerson.skillBuilder;
            person.skillForagerBase = prefabPerson.skillForagerBase ?? prefabPerson.skillForager;
            person.skillWorkerBase = prefabPerson.skillWorkerBase ?? prefabPerson.skillWorker;
            person.hunger = prefabPerson.hunger;
            person.wageMultiplier = prefabPerson.wageMultiplier;
            repair(report, 'Persons.' + personId, 'Reset a broken person back to the values of its prefab.');
        }

        // Temporary bugfix: Ruler pays no wages
        if (personId === 'ruler-0')
            person.wageMultiplier = 0;

        // Forget buffs that the game does not know anymore.
        if (Array.isArray(person.buffs)) {
            const knownBuffs = person.buffs.filter(buff => buff in Buffs);
            if (knownBuffs.length !== person.buffs.length)
                repair(report, 'Persons.' + personId + '.buffs', 'Removed ' + (person.buffs.length - knownBuffs.length) + ' unknown buff(s).');
            person.buffs = knownBuffs;
        }
    }
}


function migrateBuildings(data, report) {
    const buildings = data.Buildings;

    for (const [buildingKey, savedBuilding] of Object.entries(buildings)) {
        if (!savedBuilding || typeof savedBuilding !== 'object') {
            delete buildings[buildingKey];
            repair(report, 'Buildings.' + buildingKey, 'Removed a building entry without any data.');
            continue;
        }

        // A building without a prefabId, or with one that the game does not know
        // (a removed mod for example), becomes a tunnel instead of breaking the whole save.
        if (!PrefabBuildings[savedBuilding.prefabId]) {
            const [x, y] = buildingKey.split(',').map(Number);
            console.error(`Missing buildingPrefabId at ${x},${y}. Replacing with tunnel. If you are reading this, please report it via discord with as much detail as you can.`);
            savedBuilding.prefabId = 'tunnel';
            repair(report, 'Buildings.' + buildingKey, 'Replaced a building without a known prefab with a tunnel.');
        }
        const prefabBuilding = PrefabBuildings[savedBuilding.prefabId];

        if (!savedBuilding.partOfLargerBuilding)
            savedBuilding.partOfLargerBuilding = false;

        if (!savedBuilding.partOfLargerBuilding) {
            if (!savedBuilding.constructionTimeProgress)
                savedBuilding.constructionTimeProgress = 0;
            if (!savedBuilding.selectedRecipe)
                savedBuilding.selectedRecipe = 0;

            // Older saves leave the special object out completely or store it as an empty list.
            // The game expects an object there as soon as the building has anything special.
            if (savedBuilding.special === null || Array.isArray(savedBuilding.special))
                savedBuilding.special = {};
            else if (hasSpecial(prefabBuilding) && typeof savedBuilding.special !== 'object')
                savedBuilding.special = {};
        }
    }

    migrateBuildingOrigins(buildings, report);
    migrateBuildingsProduction(buildings, report);
}


// An image name as a save written before the images were renamed carries it: the shipped file,
// <name>.png, <name>.gif or <name>.jpeg. The game data names the deployed WebP file instead, and
// the atlas index is keyed by that name, so every field that holds an image name is rewritten to
// it. A name that is already a deployed one, and one that is not a plain file name at all, is left
// as it is.
const SHIPPED_IMAGE_NAME = /^(.*)\.(png|gif|jpeg|jpg)$/i;

function toWebpImageName(name) {
    if (typeof name !== 'string' || name.startsWith('webp/') || name.includes('://'))
        return name;
    const match = name.match(SHIPPED_IMAGE_NAME);
    return match ? `webp/${match[1]}_100.webp` : name;
}

function migrateToWebpImageNames(data, report) {
    const convert = (field, value) => {
        const converted = toWebpImageName(value);
        if (converted !== value)
            repair(report, field, 'Renamed the image "' + value + '" to the deployed WebP file "' + converted + '".');
        return converted;
    };
    const convertPortraitRewards = (rewards, field) => {
        if (!Array.isArray(rewards))
            return;
        for (const reward of rewards) {
            if (reward && reward.type === 'portrait-change' && typeof reward.id === 'string')
                reward.id = convert(field, reward.id);
        }
    };

    if (typeof data.SelectedRulerPortrait === 'string')
        data.SelectedRulerPortrait = convert('SelectedRulerPortrait', data.SelectedRulerPortrait);

    for (const [personId, person] of Object.entries(data.Persons ?? {})) {
        if (person && typeof person === 'object' && typeof person.imageName === 'string')
            person.imageName = convert('Persons.' + personId + '.imageName', person.imageName);
    }

    for (const [adventureId, adventure] of Object.entries(data.Adventures ?? {})) {
        if (!adventure || typeof adventure !== 'object')
            continue;
        if (typeof adventure.currentPreviewImage === 'string')
            adventure.currentPreviewImage = convert('Adventures.' + adventureId + '.currentPreviewImage', adventure.currentPreviewImage);
        convertPortraitRewards(adventure.outcome?.rewards, 'Adventures.' + adventureId + '.outcome.rewards');
    }

    const visitor = data.CurrentVisitor;
    if (visitor && typeof visitor === 'object' && Array.isArray(visitor.imageName))
        visitor.imageName = visitor.imageName.map(name => convert('CurrentVisitor.imageName', name));

    for (const message of Array.isArray(data.MessageQueueMessages) ? data.MessageQueueMessages : [])
        convertPortraitRewards(message?.rewards, 'MessageQueueMessages.rewards');
}


// The two older forms of an image name, neither of which says where the file lives: the WebP file
// without its folder, which is what version 2 produced, and the shipped file, which is what a save
// older than that carries. A name in either form is brought to <folder>/webp/<name>_100.webp; a
// name that already is one, a URL and anything that is not an image name at all are left alone.
const SHORT_WEBP_NAME = /^webp\/(.+)_100\.webp$/;

function toDeployedImagePath(name, folder) {
    if (typeof name !== 'string' || name.includes('://') || name.startsWith(folder + '/webp/'))
        return name;
    const shortMatch = name.match(SHORT_WEBP_NAME);
    if (shortMatch)
        return `${folder}/webp/${shortMatch[1]}_100.webp`;
    const shippedMatch = name.match(SHIPPED_IMAGE_NAME);
    return shippedMatch ? `${folder}/webp/${shippedMatch[1]}_100.webp` : name;
}

function migrateToWebpImagePaths(data, report) {
    const convert = (field, folder, value) => {
        const converted = toDeployedImagePath(value, folder);
        if (converted !== value)
            repair(report, field, 'The image "' + value + '" now carries its folder, so it is "' + converted + '".');
        return converted;
    };
    const convertPortraitRewards = (rewards, field) => {
        if (!Array.isArray(rewards))
            return;
        for (const reward of rewards) {
            if (reward && reward.type === 'portrait-change' && typeof reward.id === 'string')
                reward.id = convert(field, 'portraits', reward.id);
        }
    };

    /* The folder is the one the images of that field live in: a subject's portrait, the ruler's
     * and every variant of it - undead, animal, a mod's - are in portraits/, the preview of an
     * adventure in adventures/, and a visitor's in visitors/. */
    if (typeof data.SelectedRulerPortrait === 'string')
        data.SelectedRulerPortrait = convert('SelectedRulerPortrait', 'portraits', data.SelectedRulerPortrait);

    for (const [personId, person] of Object.entries(data.Persons ?? {})) {
        if (person && typeof person === 'object' && typeof person.imageName === 'string')
            person.imageName = convert('Persons.' + personId + '.imageName', 'portraits', person.imageName);
    }

    for (const [adventureId, adventure] of Object.entries(data.Adventures ?? {})) {
        if (!adventure || typeof adventure !== 'object')
            continue;
        if (typeof adventure.currentPreviewImage === 'string')
            adventure.currentPreviewImage = convert('Adventures.' + adventureId + '.currentPreviewImage', 'adventures', adventure.currentPreviewImage);
        if (typeof adventure.outcome?.report?.imageName === 'string')
            adventure.outcome.report.imageName = convert('Adventures.' + adventureId + '.outcome.report.imageName', 'adventures', adventure.outcome.report.imageName);
        convertPortraitRewards(adventure.outcome?.rewards, 'Adventures.' + adventureId + '.outcome.rewards');
    }

    const visitor = data.CurrentVisitor;
    if (visitor && typeof visitor === 'object' && Array.isArray(visitor.imageName))
        visitor.imageName = visitor.imageName.map(name => convert('CurrentVisitor.imageName', 'visitors', name));

    for (const message of Array.isArray(data.MessageQueueMessages) ? data.MessageQueueMessages : [])
        convertPortraitRewards(message?.rewards, 'MessageQueueMessages.rewards');
}


// The size suffixes the old WebP pipeline appended: the full-size file was "_100.webp" and its
// still frame "_100-static.webp", and the smaller variants carried 20/40/60/80. There is one file
// per image now, so the suffix is dropped from any image name that carries it. The number has to
// sit directly before the extension, so a base name such as "male-100" is left alone.
const SIZE_SUFFIX = /_(?:20|40|60|80|100)(-static)?\.webp$/;

function toSuffixlessWebpName(name) {
    if (typeof name !== 'string' || name.includes('://'))
        return name;
    return name.replace(SIZE_SUFFIX, '$1.webp');
}

function migrateToSuffixlessWebpNames(data, report) {
    const convert = (field, value) => {
        const converted = toSuffixlessWebpName(value);
        if (converted !== value)
            repair(report, field, 'Dropped the size suffix from the image "' + value + '": "' + converted + '".');
        return converted;
    };
    const convertPortraitRewards = (rewards, field) => {
        if (!Array.isArray(rewards))
            return;
        for (const reward of rewards) {
            if (reward && reward.type === 'portrait-change' && typeof reward.id === 'string')
                reward.id = convert(field, reward.id);
        }
    };

    if (typeof data.SelectedRulerPortrait === 'string')
        data.SelectedRulerPortrait = convert('SelectedRulerPortrait', data.SelectedRulerPortrait);

    for (const [personId, person] of Object.entries(data.Persons ?? {})) {
        if (person && typeof person === 'object' && typeof person.imageName === 'string')
            person.imageName = convert('Persons.' + personId + '.imageName', person.imageName);
    }

    for (const [adventureId, adventure] of Object.entries(data.Adventures ?? {})) {
        if (!adventure || typeof adventure !== 'object')
            continue;
        if (typeof adventure.currentPreviewImage === 'string')
            adventure.currentPreviewImage = convert('Adventures.' + adventureId + '.currentPreviewImage', adventure.currentPreviewImage);
        convertPortraitRewards(adventure.outcome?.rewards, 'Adventures.' + adventureId + '.outcome.rewards');
    }

    const visitor = data.CurrentVisitor;
    if (visitor && typeof visitor === 'object' && Array.isArray(visitor.imageName))
        visitor.imageName = visitor.imageName.map(name => convert('CurrentVisitor.imageName', name));

    for (const message of Array.isArray(data.MessageQueueMessages) ? data.MessageQueueMessages : []) {
        if (typeof message?.report?.imageName === 'string')
            message.report.imageName = convert('MessageQueueMessages.report.imageName', message.report.imageName);
        convertPortraitRewards(message?.rewards, 'MessageQueueMessages.rewards');
    }
}


// The report image of a finished adventure is the one image name the version 11 step left alone.
function migrateAdventureReportImageSuffix(data, report) {
    for (const [adventureId, adventure] of Object.entries(data.Adventures ?? {})) {
        const imageName = adventure?.outcome?.report?.imageName;
        if (typeof imageName !== 'string')
            continue;
        const converted = toSuffixlessWebpName(imageName);
        if (converted === imageName)
            continue;
        adventure.outcome.report.imageName = converted;
        repair(report, 'Adventures.' + adventureId + '.outcome.report.imageName', 'Dropped the size suffix from the image "' + imageName + '": "' + converted + '".');
    }
}


// ===== Version 13 - person slot fields =====

function migratePersonSlotFields(data, report) {
    const persons = data.Persons;
    if (!persons || typeof persons !== 'object' || Array.isArray(persons))
        return;

    for (const [personId, person] of Object.entries(persons)) {
        if (!person || typeof person !== 'object' || Array.isArray(person))
            continue;

        const hasWorkerSlot = 'workerSlot' in person;
        const hasAdventureSlot = 'adventureSlot' in person;
        if (!hasWorkerSlot && !hasAdventureSlot)
            continue;

        if (!('personSlot' in person)) {
            let personSlot;
            const assignment = person.assignment;
            if (assignment && data.Adventures?.[assignment])
                personSlot = hasAdventureSlot ? person.adventureSlot : person.workerSlot;
            else if (assignment && data.Buildings?.[assignment])
                personSlot = hasWorkerSlot ? person.workerSlot : person.adventureSlot;
            else
                personSlot = hasWorkerSlot ? person.workerSlot : person.adventureSlot;
            person.personSlot = personSlot;
        }

        delete person.workerSlot;
        delete person.adventureSlot;
        repair(report, 'Persons.' + personId + '.personSlot', 'Moved the legacy slot fields to personSlot.');
    }
}


// ===== Version 4 - stats/abilities are skills/traits =====

const SKILL_FIELD_RENAMES = {
    statBuilder: 'skillBuilder',
    statForager: 'skillForager',
    statWorker: 'skillWorker',
    statBuilderBase: 'skillBuilderBase',
    statForagerBase: 'skillForagerBase',
    statWorkerBase: 'skillWorkerBase'
};

const SKILL_ID_RENAMES = {
    statBuilder: 'skillBuilder',
    statForager: 'skillForager',
    statWorker: 'skillWorker'
};

const REWARD_TYPE_RENAMES = {
    stat: 'skill',
    ability: 'trait',
    'ability-loss': 'trait-loss'
};

const OUTCOME_FIELD_RENAMES = {
    totalStats: 'totalSkills',
    requiredStats: 'requiredSkills',
    helpfulAbilities: 'helpfulTraits',
    helpfulAbilitiesInTheTeam: 'helpfulTraitsInTheTeam'
};

const INNOVATION_ID_RENAMES = {
    'person-stat-max-1': 'person-skill-max-1',
    'person-stat-max-2': 'person-skill-max-2',
    'person-abilities-max-1': 'person-traits-max-1'
};

const TRADE_TYPE_RENAMES = {
    'person-stat': 'person-skill'
};


/**
 * The names of the three character values and of the special ones used to be "stats" and
 * "abilities". They are "skills" and "traits" now, and that spelling is part of the save format.
 * This step translates every place the save stores the old name.
 */
function migrateSkillTraitRenames(data) {
    migratePersonSkillTraitFields(data);
    migrateAdventureSkillTraitFields(data);
    migrateAdventureRewardTypes(data);
    migrateMessageRewardTypes(data);
    migrateInnovationIds(data);
    migrateVisitorTradeTypes(data);
}


function migratePersonSkillTraitFields(data) {
    for (const person of Object.values(data.Persons ?? {})) {
        if (!person || typeof person !== 'object')
            continue;
        for (const [oldKey, newKey] of Object.entries(SKILL_FIELD_RENAMES))
            renameSaveField(person, oldKey, newKey);
        renameSaveField(person, 'specialAbilities', 'specialTraits');
    }
}


function migrateAdventureSkillTraitFields(data) {
    for (const adventure of Object.values(data.Adventures ?? {})) {
        if (!adventure || typeof adventure !== 'object')
            continue;
        renameSaveField(adventure, 'helpfulAbilities', 'helpfulTraits');
        renameSkillMap(adventure.skillRequirements);
        renameSkillMap(adventure.skillRequirementsBase);

        const outcomeObj = adventure.outcome?.outcomeObj;
        if (!outcomeObj || typeof outcomeObj !== 'object')
            continue;
        for (const [oldKey, newKey] of Object.entries(OUTCOME_FIELD_RENAMES))
            renameSaveField(outcomeObj, oldKey, newKey);
        renameSkillMap(outcomeObj.totalSkills);
    }
}


function renameSkillMap(skillMap) {
    if (!skillMap || typeof skillMap !== 'object' || Array.isArray(skillMap))
        return;
    for (const [oldKey, newKey] of Object.entries(SKILL_ID_RENAMES))
        renameSaveField(skillMap, oldKey, newKey);
}


function migrateAdventureRewardTypes(data) {
    for (const adventure of Object.values(data.Adventures ?? {})) {
        if (!adventure || typeof adventure !== 'object')
            continue;
        renameRewardTypes(adventure.outcome?.rewards);
    }
}


function migrateMessageRewardTypes(data) {
    if (!Array.isArray(data.MessageQueueMessages))
        return;
    for (const message of data.MessageQueueMessages) {
        if (!message || typeof message !== 'object')
            continue;
        renameRewardTypes(message.rewards);
    }
}


function renameRewardTypes(rewards) {
    if (!Array.isArray(rewards))
        return;
    for (let index = 0; index < rewards.length; index++) {
        const reward = rewards[index];
        if (!reward || typeof reward !== 'object')
            continue;
        const newType = REWARD_TYPE_RENAMES[reward.type];
        if (newType)
            reward.type = newType;
        const newId = reward.type === 'skill' ? SKILL_ID_RENAMES[reward.id] : undefined;
        if (newId)
            reward.id = newId;
    }
}


function migrateSwappedRuinsRewards(data, report) {
    if (!Array.isArray(data.MessageQueueMessages))
        return;
    for (let index = 0; index < data.MessageQueueMessages.length; index++) {
        const message = data.MessageQueueMessages[index];
        if (!message || typeof message !== 'object' || !Array.isArray(message.rewards))
            continue;
        const keptRewards = message.rewards.filter(reward => !isSwappedRuinsReward(reward));
        if (keptRewards.length === message.rewards.length)
            continue;
        message.rewards = keptRewards;
        repair(report, 'MessageQueueMessages[' + index + '].rewards',
            'Removed rewards whose person and effect had been swapped, because claiming them crashed.');
    }
}


// An adventure image path from before the per-adventure folders: adventures/webp/<file>.
const OLD_ADVENTURE_IMAGE_PATH = /^adventures\/webp\/(.+)$/;

// The prefab is the authority on which folder its images now live in. The saved preview is one of
// the prefab's own names, so the same file name is looked up there; if the prefab no longer lists
// that name, its first preview is the safe fallback.
function currentAdventureImagePath(prefab, fileName) {
    /* The save may name the old size-suffixed file while the prefab names the current one, so
     * both sides are compared without the suffix. */
    const wanted = toSuffixlessWebpName(fileName);
    for (const field of ['imageNamePreview', 'imageNameGood', 'imageNameBad']) {
        const names = prefab?.[field];
        if (!Array.isArray(names))
            continue;
        for (const name of names) {
            if (typeof name === 'string' && toSuffixlessWebpName(name).endsWith('/' + wanted))
                return name;
        }
    }
    return prefab?.imageNamePreview?.[0];
}


function adventureImageSubfolderPath(value, prefab) {
    if (typeof value !== 'string')
        return value;
    const deployed = toDeployedImagePath(value, 'adventures');
    const match = deployed.match(OLD_ADVENTURE_IMAGE_PATH);
    if (!match)
        return deployed;
    const replacement = currentAdventureImagePath(prefab, match[1]);
    if (typeof replacement !== 'string' || !replacement.startsWith('adventures/') || replacement.startsWith('adventures/webp/'))
        return deployed;
    return replacement;
}


function migrateAdventureImageSubfolders(data, report) {
    for (const [adventureId, adventure] of Object.entries(data.Adventures ?? {})) {
        if (!adventure || typeof adventure !== 'object')
            continue;
        const prefab = PrefabAdventures[adventureId];

        const rewrite = (field, value) => {
            const replacement = adventureImageSubfolderPath(value, prefab);
            if (replacement === value)
                return value;
            repair(report, field, 'The adventure images moved into per-adventure folders, so "' + value + '" is "' + replacement + '".');
            return replacement;
        };

        adventure.currentPreviewImage = rewrite('Adventures.' + adventureId + '.currentPreviewImage', adventure.currentPreviewImage);

        // A finished adventure keeps the image it picked in its report, so that path is saved too.
        const outcomeReport = adventure.outcome?.report;
        if (outcomeReport && typeof outcomeReport === 'object')
            outcomeReport.imageName = rewrite('Adventures.' + adventureId + '.outcome.report.imageName', outcomeReport.imageName);
    }
}


// The broken shape is recognisable by which side of the reward the person is on: the id names a
// person prefab, while the recipient names the buff or the report style instead of a person.
function isSwappedRuinsReward(reward) {
    if (!reward || typeof reward !== 'object')
        return false;
    if (typeof reward.id !== 'string' || typeof reward.recipient !== 'string')
        return false;
    if (!PrefabPersons[reward.id] || PrefabPersons[reward.recipient])
        return false;
    if (reward.type === 'buff')
        return Buffs[reward.recipient] !== undefined;
    if (reward.type === 'report-style-change')
        return true;
    return false;
}


function migrateInnovationIds(data) {
    if (!Array.isArray(data.UnlockedInnovations))
        return;
    data.UnlockedInnovations = data.UnlockedInnovations.map(innovationId => INNOVATION_ID_RENAMES[innovationId] ?? innovationId);
}


function migrateVisitorTradeTypes(data) {
    const trade = data.CurrentVisitor?.trade;
    if (!Array.isArray(trade))
        return;
    for (const item of trade) {
        if (!item || typeof item !== 'object')
            continue;
        const newType = TRADE_TYPE_RENAMES[item.type];
        if (newType)
            item.type = newType;
        const newId = item.type === 'person-skill' ? SKILL_ID_RENAMES[item.id] : undefined;
        if (newId)
            item.id = newId;
    }
}


function renameSaveField(object, oldKey, newKey) {
    if (!(oldKey in object))
        return;
    if (!(newKey in object))
        object[newKey] = object[oldKey];
    delete object[oldKey];
}


// ===== Version 5 - the ruler portrait is always a real image =====

/**
 * A portrait name that can be rendered. A save from before the ruler portrait was kept next to
 * the ruler has none, and an interrupted save may have written the literal "null" or "undefined"
 * that sessionStorage produces from a missing value.
 */
function isUsablePortraitName(name) {
    return typeof name === 'string'
        && name.trim() !== ''
        && name !== 'null'
        && name !== 'undefined';
}


/**
 * The ruler's portrait lives in two places: SelectedRulerPortrait is the customized default that
 * survives a reset, Persons['ruler-0'].imageName is the portrait currently shown. Very old saves
 * only wrote the second one, so a reset used a null default and turned it into the image "null".
 * Both fields are filled from the other one, and from the prefab as the last resort, so that
 * neither a reset nor a load can produce a portrait that does not exist.
 */
function migrateRulerPortraitFallback(data, report) {
    const ruler = data.Persons?.['ruler-0'];
    const prefabImageName = PrefabPersons['ruler-0']?.imageName;

    if (ruler && typeof ruler === 'object' && !isUsablePortraitName(ruler.imageName)) {
        const fallback = isUsablePortraitName(data.SelectedRulerPortrait)
            ? data.SelectedRulerPortrait
            : prefabImageName;
        if (isUsablePortraitName(fallback)) {
            ruler.imageName = fallback;
            repair(report, 'Persons.ruler-0.imageName', 'Replaced the unusable portrait of the ruler with "' + fallback + '".');
        }
    }

    if (isUsablePortraitName(data.SelectedRulerPortrait))
        return;

    const fallback = isUsablePortraitName(ruler?.imageName) ? ruler.imageName : prefabImageName;
    if (!isUsablePortraitName(fallback))
        return;
    data.SelectedRulerPortrait = fallback;
    repair(report, 'SelectedRulerPortrait', 'Restored the portrait of the ruler from its current image, so a reset keeps "' + fallback + '".');
}


// Every cell of a building except its own belongs to it, and the parts of a building have to know
// where that building sits. Older saves do not have that field on the parts, so it is rebuilt from
// the position and the prefab size of the building. The building itself is always its own origin
// and gets that filled in by state-load.js, for every save.
function migrateBuildingOrigins(buildings, report) {
    const originsByCell = new Map();

    for (const [buildingKey, savedBuilding] of Object.entries(buildings)) {
        if (savedBuilding.partOfLargerBuilding)
            continue;
        const [x, y] = buildingKey.split(',').map(Number);
        const prefabBuilding = PrefabBuildings[savedBuilding.prefabId];
        for (let xOffset = 1; xOffset < prefabBuilding.width; xOffset++) {
            for (let yOffset = 0; yOffset < prefabBuilding.height; yOffset++) {
                originsByCell.set((x + xOffset) + ',' + (y + yOffset), {x: x, y: y});
            }
        }
    }

    let changed = 0;
    for (const [partKey, origin] of originsByCell) {
        const buildingPart = buildings[partKey];
        if (!buildingPart) {
            console.warn('Building part not found. Skipping.');
            continue;
        }
        if (buildingPart.buildingOriginX === origin.x && buildingPart.buildingOriginY === origin.y)
            continue;
        buildingPart.buildingOriginX = origin.x;
        buildingPart.buildingOriginY = origin.y;
        changed++;
    }

    if (changed > 0)
        repair(report, 'Buildings', 'Rebuilt the position of ' + changed + ' building part(s).');
}


function migrateBuildingsProduction(buildings, report) {
    for (const [buildingKey, savedBuilding] of Object.entries(buildings)) {
        if (savedBuilding.partOfLargerBuilding)
            continue;
        if (!savedBuilding.special || typeof savedBuilding.special !== 'object')
            continue;
        const prefabProduction = PrefabBuildings[savedBuilding.prefabId].special?.production;
        if (!prefabProduction)
            continue;

        // Edge case: a production recipe was added to this building after the save was written.
        if (!Array.isArray(savedBuilding.special.production)) {
            savedBuilding.special.production = structuredClone(prefabProduction);
            repair(report, 'Buildings.' + buildingKey + '.special.production', 'Added production recipes that the building gained after the save was written.');
            continue;
        }

        // Only load known recipes = forget recipes that no longer exist.
        if (savedBuilding.special.production.length > prefabProduction.length) {
            savedBuilding.special.production.length = prefabProduction.length;
            repair(report, 'Buildings.' + buildingKey + '.special.production', 'Removed production recipes that the building does not have any more.');
        }
    }
}


function migrateAdventuresToGameData(data, report) {
    for (const [adventureId, adventure] of Object.entries(data.Adventures)) {
        if (!adventure || typeof adventure !== 'object' || !PrefabAdventures[adventureId]) {
            if (!adventure)
                console.log("Ignoring defective null adventure " + adventureId);
            else
                console.log("Couldn't find adventure " + adventureId);
            delete data.Adventures[adventureId];
            repair(report, 'Adventures.' + adventureId, 'Removed an adventure that the game does not know any more.');
            continue;
        }

        // An adventure that is on its way but has nobody on it can never finish.
        const isUnderway = (adventure.state === 'started' || adventure.state === 'completed');
        if (isUnderway && adventure.assignedPersonIds.length === 0) {
            console.log("Removing defective adventure without assigned persons " + adventureId);
            delete data.Adventures[adventureId];
            repair(report, 'Adventures.' + adventureId, 'Removed an adventure that was underway without a party.');
        }
    }
}


// ===== Legacy adventure reports =====

/*
 * Brings the two legacy populations of the old mission report into the shape the outcome state machine expects.
 * Both branches are guarded by a presence check, so a second pass repairs nothing.
 *
 * This step writes "Adventures[id].outcome" and deletes "outcomeObj" / "rewards".
 * A build that has this step but not the runtime would read the deleted keys, find nothing and re-roll the dice,
 * so the step and the runtime have to ship in the same build.
 */
function migrateLegacyAdventureOutcomes(data, report) {
    // Job 1 - recover an outcome that was interrupted before its report could be shown.
    //
    // The old code cached the dice first and only deleted the adventure at the very end of the same
    // synchronous block, so a throw in between (for example on a party member that is not in
    // Persons) left a 'completed' adventure that carries a decided outcome. That outcome is real and
    // must not be rolled again.
    for (const [adventureId, adventure] of Object.entries(data.Adventures ?? {})) {
        if (!adventure || typeof adventure !== 'object' || adventure.state !== 'completed')
            continue;
        if (!adventure.outcomeObj)
            continue;

        adventure.outcome = {
            outcomeObj: adventure.outcomeObj,
            // Deliberately not `?? []`: the old code cached the dice first and the rewards about
            // fifteen lines later, so a throw in between is just as plausible as one in the prose.
            // Coercing a missing rewards array to an empty one would silently turn an unclaimed
            // reward into nothing. `null` means "not computed yet", and the runtime computes it on
            // the first open, where a failure can be retried instead of being lost forever.
            rewards: adventure.rewards ?? null,
            // The report text was never written for this save. It is generated deterministically
            // from the saved dice and rewards the first time the report is opened. Drawing it here
            // would make the converter random and therefore not idempotent.
            report: null,
            claimed: false
        };
        delete adventure.outcomeObj;
        delete adventure.rewards;
        repair(report, 'Adventures.' + adventureId,
            'Recovered an adventure report that was interrupted before it could be shown.');
    }

    // Job 2 - turn a report that is still sitting in the message queue into a normal reward message.
    //
    // The player pressed "Claim rewards", the report was rendered and queued, and the adventure was
    // deleted in the same click - so the queue entry is the only record, and it has no adventure id anywhere.
    // Removing the class token is what makes it claimable again:
    // the two bulk-claim filters used to skip anything containing it, and new reports are simply never queued.
    if (!Array.isArray(data.MessageQueueMessages))
        return;
    for (let index = 0; index < data.MessageQueueMessages.length; index++) {
        const message = data.MessageQueueMessages[index];
        if (!message || typeof message !== 'object' || typeof message.additionalClass !== 'string')
            continue;
        if (!message.additionalClass.includes(LEGACY_OUTCOME_MESSAGE_CLASS))
            continue;

        message.additionalClass = message.additionalClass
            .split(' ')
            .filter(token => token !== '' && token !== LEGACY_OUTCOME_MESSAGE_CLASS)
            .join(' ');
        // No manualRemovalId is added on purpose: addMessage replaces a message that already
        // carries an id, so giving every converted report the same one would make the second
        // converted report delete the first and destroy rewards the player had already earned.
        repair(report, 'MessageQueueMessages[' + index + '].additionalClass',
            'Converted an old in-flight adventure report into a regular reward message.');
    }
}


// ===== Helpers =====

function hasSpecial(prefabBuilding) {
    const special = prefabBuilding.special;
    return !!(special && typeof special === 'object'
        && (special.production || special.school || special.selfReplacement));
}


/**
 * Reads the format version out of the save. Anything that is not a whole number of at least 1 -
 * a missing field, a string, a zero, a hand edited fraction - is reported as "no version", which
 * makes the save legacy. That is deliberate: a version number this build cannot read must never be
 * able to skip a migration, and every migration is idempotent.
 *
 * @param {object} data the parsed save game
 * @returns {number|null} the version of the save, or null when it carries no usable one
 */
function readSaveVersion(data) {
    const version = data.SaveVersion;
    if (typeof version !== 'number' || !Number.isInteger(version) || version < 1)
        return null;
    return version;
}


function assertConvertibleSave(data) {
    if (!data || typeof data !== 'object' || Array.isArray(data))
        throw new SaveConversionError('The loaded data is not a save game.');
    for (const collection of CORE_COLLECTIONS) {
        const value = data[collection];
        if (!value || typeof value !== 'object')
            throw new SaveConversionError('The save game has no usable "' + collection + '" collection.');
        // An empty array is an empty map: this is how an empty collection travels through the
        // database. A filled one would have lost its ids and cannot be repaired.
        if (Array.isArray(value) && value.length > 0)
            throw new SaveConversionError('The "' + collection + '" collection of the save game is a filled list instead of a map.');
    }

    const resources = data.CurrentResources ?? data.Resources;
    if (!resources || typeof resources !== 'object')
        throw new SaveConversionError('The save game has no usable resource values.');
    if (Array.isArray(resources) && resources.length > 0)
        throw new SaveConversionError('The resource values of the save game are a filled list instead of a map.');
}


/**
 * An empty map is stored as an empty list, because that is what json_encode() writes for it. The
 * game expects an object, so every empty list that should have been a map is turned back into one.
 */
function normalizeEmptyCollections(data, report) {
    for (const field of MAP_FIELDS) {
        if (!Array.isArray(data[field]) || data[field].length > 0)
            continue;
        data[field] = {};
        repair(report, field, 'Turned the empty "' + field + '" list back into a map.');
    }
}


/**
 * The stage map holds one integer per structure, and only an id the game data still knows can be
 * rendered. The field is left absent when it is absent, because SAVE_DEFAULTS already supplies the
 * empty map; every value that is present, however, has to be usable by the runtime as it stands.
 */
function repairOverworldStructureStages(data, report) {
    const raw = data.OverworldStructures;
    if (raw === undefined)
        return;
    if (raw === null || typeof raw !== 'object' || Array.isArray(raw)) {
        data.OverworldStructures = {};
        repair(report, 'OverworldStructures', 'Replaced a value that is not a map with an empty map.');
        return;
    }

    for (const structureId of Object.keys(raw)) {
        const prefab = PrefabOverworldStructures[structureId];
        if (!prefab) {
            delete raw[structureId];
            repair(report, 'OverworldStructures.' + structureId, 'Removed an entry for an unknown structure.');
            continue;
        }

        const stage = raw[structureId];
        if (!Number.isInteger(stage)) {
            delete raw[structureId];
            repair(report, 'OverworldStructures.' + structureId, 'Removed a stage that is not an integer.');
            continue;
        }

        const stageMax = Number.isInteger(prefab.stageMax) ? prefab.stageMax : 0;
        const clamped = Math.min(Math.max(stage, 0), stageMax);
        if (clamped !== stage) {
            raw[structureId] = clamped;
            repair(report, 'OverworldStructures.' + structureId, 'Clamped the stage from ' + stage + ' to ' + clamped + '.');
        }
    }
}


/* The game data can change between builds (or with mods):
an upgrade may grant a feature or an innovation that did not exist when the save was written.
Re-grant every bonus of every completed upgrade, so a save keeps what its structure stages say it should have.
*/
function restoreOverworldUpgradeBonuses(data, report) {
    const structures = data.OverworldStructures;
    if (!structures || typeof structures !== 'object' || Array.isArray(structures))
        return;

    if (data.UnlockedFeatures == null)
        data.UnlockedFeatures = [];
    else if (!Array.isArray(data.UnlockedFeatures)) {
        data.UnlockedFeatures = [];
        repair(report, 'UnlockedFeatures', 'Replaced a value that is not a list with an empty list.');
    }
    if (data.UnlockedInnovations == null)
        data.UnlockedInnovations = [];
    else if (!Array.isArray(data.UnlockedInnovations)) {
        data.UnlockedInnovations = [];
        repair(report, 'UnlockedInnovations', 'Replaced a value that is not a list with an empty list.');
    }

    for (const [structureId, stage] of Object.entries(structures)) {
        const structure = PrefabOverworldStructures?.[structureId];
        if (!structure || !Number.isInteger(stage) || stage <= 0)
            continue;

        for (let fromStage = 0; fromStage < stage; fromStage++) {
            for (const featureId of stageBonusIds(structure.stageUnlockedFeatures?.[fromStage])) {
                if (data.UnlockedFeatures.includes(featureId))
                    continue;
                data.UnlockedFeatures.push(featureId);
                repair(report, 'UnlockedFeatures', 'Restored feature "' + featureId + '" from ' + structureId + '.');
            }
            for (const innovationId of stageBonusIds(structure.stageInnovations?.[fromStage])) {
                if (!Innovations[innovationId] || data.UnlockedInnovations.includes(innovationId))
                    continue;
                data.UnlockedInnovations.push(innovationId);
                repair(report, 'UnlockedInnovations', 'Restored innovation "' + innovationId + '" from ' + structureId + '.');
            }
        }
    }
}

function stageBonusIds(entry) {
    if (Array.isArray(entry))
        return entry.filter(value => typeof value === 'string' && value !== '');
    return typeof entry === 'string' && entry !== '' ? [entry] : [];
}


function traitNameToId(name) {
    if (typeof name !== 'string')
        return undefined;
    if (Object.prototype.hasOwnProperty.call(Traits ?? {}, name))
        return name;
    for (const [id, trait] of Object.entries(Traits ?? {})) {
        if (trait.name === name)
            return id;
    }
    const lower = name.toLowerCase();
    for (const [id, trait] of Object.entries(Traits ?? {})) {
        if (trait.name?.toLowerCase() === lower)
            return id;
    }
    return undefined;
}

function migrateTraitIds(data, report) {
    const traitIds = new Set(Object.keys(Traits ?? {}));
    const traitByName = new Map();
    for (const [id, trait] of Object.entries(Traits ?? {})) {
        if (trait && typeof trait.name === 'string')
            traitByName.set(trait.name, id);
    }

    const stats = {
        traitsConverted: 0,
        traitsAlreadyIds: 0,
        unknownTraits: 0
    };

    function convertTrait(value, path) {
        if (typeof value !== 'string')
            return value;
        if (value === '')
            return null;
        if (traitIds.has(value)) {
            stats.traitsAlreadyIds++;
            return value;
        }
        const exact = traitByName.get(value);
        if (exact) {
            stats.traitsConverted++;
            return exact;
        }
        const caseInsensitive = traitNameToId(value);
        if (caseInsensitive) {
            stats.traitsConverted++;
            repair(report, path, "Mapped trait '" + value + "' to '" + caseInsensitive + "' by case-insensitive match.");
            return caseInsensitive;
        }
        stats.unknownTraits++;
        repair(report, path, "Left unknown trait '" + value + "' unchanged.");
        return value;
    }

    function convertTraitList(owner, key, path) {
        if (!Array.isArray(owner[key]))
            return;
        const converted = [];
        for (let index = 0; index < owner[key].length; index++) {
            const value = convertTrait(owner[key][index], path + '.' + key + '[' + index + ']');
            if (value !== null)
                converted.push(value);
        }
        owner[key] = converted;
    }

    function convertPersonLike(person, path) {
        if (!person || typeof person !== 'object' || Array.isArray(person))
            return;
        if (Array.isArray(person.specialTraits))
            convertTraitList(person, 'specialTraits', path);
    }

    function convertReward(reward, path) {
        if (!reward || typeof reward !== 'object' || Array.isArray(reward))
            return;
        if ((reward.type === 'trait' || reward.type === 'trait-loss') && typeof reward.id === 'string')
            reward.id = convertTrait(reward.id, path + '.id');
    }

    function walkSavedTree(node, path) {
        if (!node || typeof node !== 'object')
            return;
        if (Array.isArray(node)) {
            for (let index = 0; index < node.length; index++)
                walkSavedTree(node[index], path + '[' + index + ']');
            return;
        }
        // A reward can sit in any saved container, not only in a field called "rewards".
        convertReward(node, path);
        for (const key of ['helpfulTraits', 'helpfulTraitsInTheTeam']) {
            if (Array.isArray(node[key]))
                convertTraitList(node, key, path);
        }
        for (const [key, value] of Object.entries(node)) {
            if (value && typeof value === 'object')
                walkSavedTree(value, path + '.' + key);
        }
    }

    for (const [personId, person] of Object.entries(data.Persons ?? {}))
        convertPersonLike(person, 'Persons.' + personId);

    convertPersonLike(data.CurrentVisitor, 'CurrentVisitor');

    for (const [adventureId, adventure] of Object.entries(data.Adventures ?? {}))
        walkSavedTree(adventure, 'Adventures.' + adventureId);

    if (Array.isArray(data.MessageQueueMessages)) {
        for (let index = 0; index < data.MessageQueueMessages.length; index++)
            walkSavedTree(data.MessageQueueMessages[index], 'MessageQueueMessages[' + index + ']');
    }

    const summary = 'Traits: ' + stats.traitsConverted + ' converted, ' + stats.traitsAlreadyIds + ' already IDs, ' + stats.unknownTraits + ' unknown.';
    repair(report, 'trait-ids', summary);
}


function migrateGlobalTrackers(data, report) {
    if (!data.GlobalTrackers || typeof data.GlobalTrackers !== 'object' || Array.isArray(data.GlobalTrackers))
        data.GlobalTrackers = {};

    // The trackers keep the highest value ever seen, so an existing higher value
    // from a partially migrated save is never lowered.
    const raise = (tracker, target, value) => {
        if (!Number.isFinite(value) || value <= 0)
            return false;
        const key = tracker + ':' + target;
        const current = Number(data.GlobalTrackers[key]);
        if (Number.isFinite(current) && current >= value)
            return false;
        data.GlobalTrackers[key] = value;
        return true;
    };

    let seeded = 0;

    const buildingCounts = new Map();
    let buildingsTotal = 0;
    for (const building of Object.values(data.Buildings || {})) {
        if (!building || building.partOfLargerBuilding || building.inConstruction || building.isRock || building.isEmpty)
            continue;
        if (!building.prefabId)
            continue;
        buildingCounts.set(building.prefabId, (buildingCounts.get(building.prefabId) || 0) + 1);
        buildingsTotal++;
    }
    for (const [prefabId, count] of buildingCounts) {
        if (raise('building-built', prefabId, count))
            seeded++;
    }
    if (raise('building-built', 'any', buildingsTotal))
        seeded++;

    const personCounts = new Map();
    let personsTotal = 0;
    for (const person of Object.values(data.Persons || {})) {
        if (!person || !person.prefabId)
            continue;
        personCounts.set(person.prefabId, (personCounts.get(person.prefabId) || 0) + 1);
        personsTotal++;
    }
    for (const [prefabId, count] of personCounts) {
        if (raise('person-arrived', prefabId, count))
            seeded++;
    }
    if (raise('person-arrived', 'any', personsTotal))
        seeded++;

    if (seeded > 0)
        repair(report, 'GlobalTrackers', 'Seeded ' + seeded + ' lifetime counter(s) from the buildings and subjects in the save.');
}


function repair(report, path, message) {
    report.repairs.push({path: path, message: message});
}


function printConversionReport(report) {
    if (report.errors.length > 0)
        console.error('Save conversion problems:', report.errors);
    if (report.repairs.length === 0)
        return;
    console.log('The save game was converted (' + report.repairs.length + ' repair(s)):');
    for (const entry of report.repairs)
        console.log('  - ' + entry.path + ': ' + entry.message);
}
