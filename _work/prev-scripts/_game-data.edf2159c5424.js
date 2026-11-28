import traits from '../game-data/traits.json' with { type: 'json' };
import adventuresMinorPois from '../game-data/adventures-minor-pois.json' with { type: 'json' };
import adventuresQuestArtifacts from '../game-data/adventures-quest-artifacts.json' with { type: 'json' };
import adventuresQuestBloomingHulks from '../game-data/adventures-quest-blooming-hulks.json' with { type: 'json' };
import adventuresQuestFourthWall from '../game-data/adventures-quest-fourth-wall.json' with { type: 'json' };
import adventuresQuestGeneral from '../game-data/adventures-quest-general.json' with { type: 'json' };
import adventuresQuestMainStory from '../game-data/adventures-quest-main-story.json' with { type: 'json' };
import adventuresQuestRegions from '../game-data/adventures-quest-regions.json' with { type: 'json' };
import adventuresQuestStrangePhenomena from '../game-data/adventures-quest-strange-phenomena.json' with { type: 'json' };
import buildings from '../game-data/buildings.json' with { type: 'json' };
import buffs from '../game-data/buffs.json' with { type: 'json' };
import flavorBuildingSkill from '../game-data/flavor-building-skill.json' with { type: 'json' };
import flavorCastleNames from '../game-data/flavor-castle-names.json' with { type: 'json' };
import flavorForagingSkill from '../game-data/flavor-foraging-skill.json' with { type: 'json' };
import flavorPlaceholders from '../game-data/flavor-placeholders.json' with { type: 'json' };
import flavorReportConditions from '../game-data/flavor-report-conditions.json' with { type: 'json' };
import flavorReportStyles from '../game-data/flavor-report-styles.json' with { type: 'json' };
import flavorSkillNames from '../game-data/flavor-skill-names.json' with { type: 'json' };
import flavorTutorialGreeting from '../game-data/flavor-tutorial-greeting.json' with { type: 'json' };
import flavorWorkingSkill from '../game-data/flavor-working-skill.json' with { type: 'json' };
import flavorZombieNames from '../game-data/flavor-zombie-names.json' with { type: 'json' };
import innovationsBuilding from '../game-data/innovations-building.json' with { type: 'json' };
import innovationsGlobalVariable from '../game-data/innovations-global-variable.json' with { type: 'json' };
import innovationsUltimateBuilding from '../game-data/innovations-ultimate-building.json' with { type: 'json' };
import ultimateBuilding from '../game-data/ultimate-building.json' with { type: 'json' };
import overworldConnectors from '../game-data/overworld-connectors.json' with { type: 'json' };
import overworldStructures from '../game-data/overworld-structures.json' with { type: 'json' };
import personFemale from '../game-data/person-female.json' with { type: 'json' };
import personMale from '../game-data/person-male.json' with { type: 'json' };
import personSpecial from '../game-data/person-special.json' with { type: 'json' };
import personVisitor from '../game-data/person-visitor.json' with { type: 'json' };
import resource from '../game-data/resource.json' with { type: 'json' };
import tooltipEnrichments from '../game-data/tooltip-enrichments.json' with { type: 'json' };
import localesEnMessages from '../game-data/locales-en-messages.json' with { type: 'json' };
import localesEnHelp from '../game-data/locales-en-help.json' with { type: 'json' };
import localesEnUi from '../game-data/locales-en-ui.json' with { type: 'json' };
import localesEnTooltips from '../game-data/locales-en-tooltips.json' with { type: 'json' };
import localesEnGameplay from '../game-data/locales-en-gameplay.json' with { type: 'json' };
import localesDe from '../locales/de.json' with { type: 'json' };
import visitors from '../game-data/visitors.json' with { type: 'json' };


// Adding an imported file to this array is the only step needed to feed it into the game.
const gameDataFiles = [
    traits,
    adventuresMinorPois,
    adventuresQuestArtifacts,
    adventuresQuestBloomingHulks,
    adventuresQuestFourthWall,
    adventuresQuestGeneral,
    adventuresQuestMainStory,
    adventuresQuestRegions,
    adventuresQuestStrangePhenomena,
    buildings,
    buffs,
    flavorBuildingSkill,
    flavorCastleNames,
    flavorForagingSkill,
    flavorPlaceholders,
    flavorReportConditions,
    flavorReportStyles,
    flavorSkillNames,
    flavorTutorialGreeting,
    flavorWorkingSkill,
    flavorZombieNames,
    innovationsBuilding,
    innovationsGlobalVariable,
    innovationsUltimateBuilding,
    ultimateBuilding,
    overworldConnectors,
    overworldStructures,
    personFemale,
    personMale,
    personSpecial,
    personVisitor,
    resource,
    tooltipEnrichments,
    localesEnMessages,
    localesEnHelp,
    localesEnUi,
    localesEnTooltips,
    localesEnGameplay,
    localesDe,
    visitors
];

// type -> items, built purely from what the files declare.
// Files sharing a type are merged into one collection, so several files can contribute to an export.
// An item that is already known is merged into (see mergeIntoExistingItem) instead of being replaced.
// Lists are the exception: they have no ids, so their entries are appended to the existing list.
const collections = new Map();

// Validate that a file carries the expected wrapper.
function validate(collection) {
    if (!collection || typeof collection !== 'object') {
        throw new Error('Game data is not an object');
    }
    if (!collection.type || !collection.items) {
        throw new Error('Game data' + (collection.type ? ' of type "' + collection.type + '"' : '') +
            ' is missing the { type, items } wrapper.');
    }
}

// Keys that would change the prototype chain of a target instead of adding data to it.
// These keys are evil™
const evilKeysTM = new Set(['__proto__', 'constructor', 'prototype']);

function isPlainObject(value) {
    return value !== null && typeof value === 'object' && !Array.isArray(value);
}

// Game data is rendered as HTML, so its text may use the formatting tags the UI styles.
// Everything else - unknown tags, attributes, event handlers and stray angle brackets - is escaped.
// This is somewhat of a line of defense against malicious mods, but mostly saves me from my own JSON mistakes when using quotes.
const allowedGameDataTags = new Set(['b', 'br', 'em', 'li', 'p', 's', 'span', 'u', 'ul']);
const entities = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
const escapeText = text => text.replace(/[&<>"']/g, c => entities[c]);

function escapeHtml(text) {
    return text
        .replace(/&nbsp;/gi, '\u00A0')
        .replace(/<(\/?)([a-z][a-z0-9]*)[^<>]*>|[&<>"']/gi, (match, slash, rawName) => {
            const name = rawName?.toLowerCase();
            if (allowedGameDataTags.has(name))
                return name === 'br' ? '<br/>' : `<${slash}${name}>`;
            return escapeText(match);
        });
}

// The counterpart of escapeText, for values that are shown as plain text (textContent, input.value,
// canvas fillText) rather than as HTML. Those do not decode entities, so without this they would
// display "&#39;" instead of "'". A single left-to-right pass keeps "&amp;lt;" as the literal "&lt;".
const decodedEntities = { '&amp;': '&', '&lt;': '<', '&gt;': '>', '&quot;': '"', '&#39;': "'" };
function decodeGameDataText(text) {
    return typeof text === 'string'
        ? text.replace(/&(?:amp|lt|gt|quot|#39);/g, entity => decodedEntities[entity])
        : text;
}

// Rebuilds a value with every string escaped, so the imported module objects are never mutated.
// Keys stay untouched because they are ids, but forbidden keys are dropped at any depth.
function escapeGameData(value, escapeStrings = true) {
    if (typeof value === 'string')
        return escapeStrings ? escapeHtml(value) : value;
    if (Array.isArray(value))
        return value.map(item => escapeGameData(item, escapeStrings));
    if (isPlainObject(value)) {
        const escaped = {};
        for (const key of Object.keys(value)) {
            if (!evilKeysTM.has(key))
                escaped[key] = escapeGameData(value[key], escapeStrings);
        }
        return escaped;
    }
    return value;
}

// Merges an item that is already known into the existing one, so that a file (or a mod) can change
// parts of an item without having to restate all of it. Only plain objects are merged recursively;
// arrays and plain values are always replaced, because a list of flavor texts is replaced as a whole.
function mergeIntoExistingItem(existingItem, newItem) {
    if (!isPlainObject(existingItem) || !isPlainObject(newItem))
        return newItem;

    for (const key of Object.keys(newItem)) {
        if (evilKeysTM.has(key))
            continue;

        const existingValue = existingItem[key];
        existingItem[key] = isPlainObject(existingValue) && isPlainObject(newItem[key])
            ? mergeIntoExistingItem(existingValue, newItem[key])
            : newItem[key];
    }
    return existingItem;
}

function collect(collection) {
    validate(collection);
    const type = collection.type;
    // Locale strings are HTML by design; escaping them would turn their markup into text and let
    // the tooltip enrichment re-parse it as broken attributes. Locale data overlays are escaped
    // separately by applyLocaleData() when they are applied to game-data collections.
    const items = escapeGameData(collection.items, type !== 'LOCALES');
    const merged = collections.get(type);

    if (merged === undefined) {
        collections.set(type, Array.isArray(items) ? items.slice() : Object.assign({}, items));
        return;
    }

    // List shaped data (plain string lists) stays a list, everything else merges by id.
    // Mixed shapes for one type cannot be reconciled.
    if (Array.isArray(merged) !== Array.isArray(items)) {
        throw new Error('Game data of type "' + type + '" mixes list and record shapes');
    }
    if (Array.isArray(items)) {
        // Appended in place, so that the exports taken from claim() keep seeing the new entries.
        merged.push(...items);
        return;
    }

    for (const id of Object.keys(items)) {
        if (evilKeysTM.has(id)) {
            console.warn('Game data of type "' + type + '" ignored the forbidden key "' + id + '"');
            continue;
        }

        if (!Object.prototype.hasOwnProperty.call(merged, id)) {
            merged[id] = items[id];
            continue;
        }

        console.warn('Game data of type "' + type + '" merges into the existing "' + id + '". This might be intended, or not.');
        merged[id] = mergeIntoExistingItem(merged[id], items[id]);
    }
}

for (const file of gameDataFiles) {
    collect(file);
}

function claim(type) {
    if (!collections.has(type)) {
        throw new Error('No game data file provides the type "' + type + '"');
    }
    return collections.get(type);
}

const Resources = claim('Resources');
const Buffs = claim('Buffs');
const Traits = claim('Traits');
const PrefabBuildings = claim('PrefabBuildings');
const PrefabPersons = claim('PrefabPersons');
const Visitors = claim('Visitors');
const Innovations = claim('Innovations');
const UltimateBuilding = claim('UltimateBuilding');
const PrefabOverworldStructures = claim('PrefabOverworldStructures');
const PrefabOverworldConnectors = claim('PrefabOverworldConnectors');
const TooltipEnrichments = claim('TooltipEnrichments');
const PrefabAdventures = claim('PrefabAdventures');
const LOCALES = claim('LOCALES');

// Plain text lists, one game data type per file, so a mod can add to them on its own.
const RANDOM_CASTLE_NAMES = claim('RANDOM_CASTLE_NAMES');
const FORAGING_SKILL_LABELS = claim('FORAGING_SKILL_LABELS');
const BUILDING_SKILL_LABELS = claim('BUILDING_SKILL_LABELS');
const WORKING_SKILL_LABELS = claim('WORKING_SKILL_LABELS');

// List of {title, text} objects instead of plain strings, for the greeting message after every reset.
const TUTORIAL_GREETINGS = claim('TUTORIAL_GREETINGS');

// Flavor data used by scripts/text-manufactory.js.
const ZOMBIE_NAME_PARTS = claim('ZOMBIE_NAME_PARTS');
const PLACEHOLDER_SETS = claim('PLACEHOLDER_SETS');
const REPORT_STYLES = claim('REPORT_STYLES');
const REPORT_CONDITIONS = claim('REPORT_CONDITIONS');
const SKILL_NAMES = claim('SKILL_NAMES');


// Only these types are read by the game, so only these types may be extended by a mod.
const gameDataTypes = new Set(collections.keys());


// Mod data
// A mod is either a JSON file with the very same { type, items } wrapper as the built-in game data files,
// or a CSS file that is added to the page as a stylesheet. A URL whose path ends in ".css" is loaded as CSS.
// JSON mods are merged into the collections above, so they can add new items and change parts of existing ones without having to restate them completely.
// The list of mod URLs belongs to the save game (see state-save.js / state-load.js) and is managed in the modding UI (ui-element-options-mods.js), which is opened from the game options.

// The mod URLs are stored inside the save game, so their total size has to stay small.
const MAX_MOD_URL_LIST_BYTES = 10 * 1024;
const MOD_FETCH_TIMEOUT_MS = 10000;

// A mod pack is a JSON file with the same { type, items } wrapper as the game data files.
// Its type is "ModPack" and its items are the URLs of the mods it installs. A mod pack may not list other packs.
// {
//     "type": "ModPack",
//     "items": ["https://example.com/first-mod.json", "https://example.com/second-mod.json"],
//     "name": "Example Pack", "author": "Your Name", "description": "What this pack adds."
// }
const MOD_PACK_TYPE = 'ModPack';

// url -> { url, loaded, type, itemCount, message }
const modLoadStatus = new Map();

function getModUrlListSize(modUrls) {
    return new TextEncoder().encode(JSON.stringify(Array.isArray(modUrls) ? modUrls : [])).length;
}

// A URL is treated as a stylesheet when its path ends in ".css". Query strings and fragments do not matter.
function isCssModUrl(modUrl) {
    try {
        return new URL(modUrl).pathname.toLowerCase().endsWith('.css');
    } catch (error) {
        return false;
    }
}

// Only http(s) is fetched, everything else (javascript:, data:, file:, ...) is rejected.
function isValidModUrl(modUrl) {
    if (typeof modUrl !== 'string')
        return false;
    let parsedUrl;
    try {
        parsedUrl = new URL(modUrl.trim());
    } catch (error) {
        return false;
    }
    return parsedUrl.protocol === 'http:' || parsedUrl.protocol === 'https:';
}

/**
 * Checks a single mod URL against an existing list.
 * Pass the index of the entry to replace when editing, omit it when adding.
 * @returns {{ok: true, url: string}|{ok: false, reason: string}} The reason is meant to be shown to the player.
 */
function validateModUrl(modUrls, modUrl, indexToReplace = -1) {
    const currentUrls = Array.isArray(modUrls) ? modUrls : [];
    const trimmedUrl = (typeof modUrl === 'string') ? modUrl.trim() : '';

    if (trimmedUrl === '')
        return {ok: false, reason: 'Please enter the URL of a mod file (JSON or CSS).'};

    if (!isValidModUrl(trimmedUrl))
        return {ok: false, reason: 'This is not a valid URL. Mods must be loaded via http:// or https://.'};

    const isDuplicate = currentUrls.some((existingUrl, index) => index !== indexToReplace && existingUrl === trimmedUrl);
    if (isDuplicate)
        return {ok: false, reason: 'This URL is already in the list.'};

    const candidateUrls = currentUrls.slice();
    if (indexToReplace >= 0 && indexToReplace < candidateUrls.length)
        candidateUrls[indexToReplace] = trimmedUrl;
    else
        candidateUrls.push(trimmedUrl);

    if (getModUrlListSize(candidateUrls) > MAX_MOD_URL_LIST_BYTES)
        return {ok: false, reason: 'The mod list is limited to ' + (MAX_MOD_URL_LIST_BYTES / 1024) + ' kB. ' +
            'Remove a mod before adding another one.'};

    return {ok: true, url: trimmedUrl};
}

/**
 * Reduces a list of mod URLs from a save game to the entries that may actually be loaded.
 * Duplicates and unusable URLs are dropped, and the list is cut off at the size limit.
 */
function sanitizeModUrlList(modUrls) {
    if (!Array.isArray(modUrls))
        return [];

    const sanitizedUrls = [];
    for (const modUrl of modUrls) {
        const validation = validateModUrl(sanitizedUrls, modUrl);
        if (!validation.ok) {
            console.warn('Ignoring mod URL from the save game: ' + validation.reason);
            continue;
        }
        sanitizedUrls.push(validation.url);
    }
    return sanitizedUrls;
}

function describeModError(error) {
    if (error && error.name === 'AbortError')
        return 'The request timed out after ' + (MOD_FETCH_TIMEOUT_MS / 1000) + ' seconds.';

    // The game asks the host directly, so a failed request is nearly always a missing
    // "Access-Control-Allow-Origin" header on a file host that was never configured for it.
    // Browsers deliberately do not reveal the reason, so the raw message only helps in the console.
    if (error instanceof TypeError)
        return 'The file could not be read. The host most likely does not allow cross-origin requests ' +
            '(it needs to send an "Access-Control-Allow-Origin" header) or it cannot be reached at all.';

    if (error instanceof SyntaxError)
        return 'The file does not contain valid JSON.';
    return (error && error.message) ? error.message : String(error);
}

/**
 * Rewrites relative references in fetched CSS to absolute URLs, so that images, fonts
 * and nested imports keep pointing at the mod's host after the text is inlined.
 */
function rewriteCssRelativeUrls(cssText, baseUrl) {
    const toAbsolute = (reference) => {
        const trimmed = reference.trim();
        if (trimmed === '' || trimmed.startsWith('#') || trimmed.startsWith('//') || /^[a-z][a-z0-9+.-]*:/i.test(trimmed))
            return reference;

        try {
            return new URL(trimmed, baseUrl).href;
        } catch (error) {
            return reference;
        }
    };

    return cssText
        .replace(/url\(\s*(['"]?)([^'")]+)\1\s*\)/gi, (match, quote, reference) => {
            const absoluteUrl = toAbsolute(reference);
            return (absoluteUrl === reference) ? match : 'url(' + quote + absoluteUrl + quote + ')';
        })
        .replace(/@import\s+(['"])([^'"]+)\1/gi, (match, quote, reference) => {
            const absoluteUrl = toAbsolute(reference);
            return (absoluteUrl === reference) ? match : '@import ' + quote + absoluteUrl + quote;
        });
}

async function appendFetchedStylesheet(modUrl) {
    const abortController = new AbortController();
    const timeoutId = setTimeout(() => abortController.abort(), MOD_FETCH_TIMEOUT_MS);

    try {
        const response = await fetch(modUrl, {signal: abortController.signal, credentials: 'omit'});
        if (!response.ok)
            throw new Error('The server responded with HTTP ' + response.status + '.');

        const style = document.createElement('style');
        style.dataset.modUrl = modUrl;
        style.textContent = rewriteCssRelativeUrls(await response.text(), modUrl);
        document.head.appendChild(style);
    } finally {
        clearTimeout(timeoutId);
    }
}

function appendStylesheetLink(modUrl) {
    return new Promise((resolve, reject) => {
        const link = document.createElement('link');
        link.rel = 'stylesheet';
        link.href = modUrl;
        link.dataset.modUrl = modUrl;

        const timeoutId = setTimeout(() => {
            link.remove();
            reject(new DOMException('The stylesheet did not load in time.', 'AbortError'));
        }, MOD_FETCH_TIMEOUT_MS);

        link.addEventListener('load', () => {
            clearTimeout(timeoutId);
            resolve();
        }, {once: true});

        link.addEventListener('error', () => {
            clearTimeout(timeoutId);
            link.remove();
            reject(new Error('The stylesheet could not be loaded. The host may be unreachable or may not allow cross-origin requests.'));
        }, {once: true});

        document.head.appendChild(link);
    });
}

/**
 * Adds a CSS mod to the page. Fetching first works around hosts such as GitHub raw,
 * which serve ".css" as text/plain with nosniff and are refused by a <link> element.
 * If the host does not allow cross-origin reads, a plain <link> is tried instead.
 */
async function appendModStylesheet(modUrl) {
    try {
        await appendFetchedStylesheet(modUrl);
        return;
    } catch (fetchError) {
        try {
            await appendStylesheetLink(modUrl);
            return;
        } catch (linkError) {
            // A TypeError from fetch explains the usual cause (CORS) better than the link error.
            throw (fetchError instanceof TypeError) ? fetchError : linkError;
        }
    }
}

async function loadModFile(modUrl, allowPack = true) {
    const status = {url: modUrl, loaded: false, type: '', itemCount: 0, message: ''};

    if (isCssModUrl(modUrl)) {
        try {
            await appendModStylesheet(modUrl);
            status.type = 'CSS';
            status.itemCount = 1;
            status.loaded = true;
            status.message = 'Stylesheet loaded.';
            console.log('Mod stylesheet loaded: ' + modUrl);
        } catch (error) {
            status.message = describeModError(error);
            console.warn('Mod stylesheet "' + modUrl + '" was skipped: ' + status.message, error);
        }

        modLoadStatus.set(modUrl, status);
        return status;
    }

    const abortController = new AbortController();
    const timeoutId = setTimeout(() => abortController.abort(), MOD_FETCH_TIMEOUT_MS);

    try {
        const response = await fetch(modUrl, {signal: abortController.signal, credentials: 'omit'});
        if (!response.ok)
            throw new Error('The server responded with HTTP ' + response.status + '.');

        const collection = JSON.parse(await response.text());

        if (collection && collection.type === MOD_PACK_TYPE) {
            if (!allowPack)
                throw new Error('A mod pack may not list other packs.');
            if (!Array.isArray(collection.items))
                throw new Error('The "items" entry of the mod pack is not a list of mod URLs.');

            const packName = (typeof collection.name === 'string') ? collection.name.trim() : '';
            const packAuthor = (typeof collection.author === 'string') ? collection.author.trim() : '';
            const packLabel = (packName !== '' ? ' "' + packName + '"' : '') +
                (packAuthor !== '' ? ' by ' + packAuthor : '');
            let loadedCount = 0;

            status.type = MOD_PACK_TYPE;
            status.itemCount = collection.items.length;
            status.name = packName;
            status.author = packAuthor;
            status.description = (typeof collection.description === 'string') ? collection.description.trim() : '';

            for (const childUrl of collection.items) {
                if (!isValidModUrl(childUrl)) {
                    console.warn('Mod pack' + packLabel + ' ("' + modUrl + '") contains an invalid mod URL: ' + childUrl);
                    continue;
                }
                if ((await loadModFile(childUrl.trim(), false)).loaded)
                    loadedCount++;
            }

            status.loaded = loadedCount === status.itemCount;
            status.message = 'Mod pack' + packLabel + ': ' + loadedCount + ' of ' + status.itemCount + ' mod(s) loaded.';
        } else {
            validate(collection);
            if (!gameDataTypes.has(collection.type))
                throw new Error('The type "' + collection.type + '" is not used by the game.');

            collect(collection);
            status.type = collection.type;
            status.itemCount = Array.isArray(collection.items) ? collection.items.length : Object.keys(collection.items).length;
            status.loaded = true;
            status.message = 'Loaded ' + status.itemCount + ' item(s) of type "' + status.type + '".';
            console.log('Mod loaded: ' + modUrl);
        }
    } catch (error) {
        status.message = describeModError(error);
        console.warn('Mod "' + modUrl + '" was skipped: ' + status.message, error);
    } finally {
        clearTimeout(timeoutId);
    }

    modLoadStatus.set(modUrl, status);
    return status;
}

/**
 * Fetches all mods of the save game and merges them into the game data collections.
 * Entries that are mod packs are expanded into the mods they list.
 * A broken mod or pack is reported but never stops the other mods from loading.
 * @returns {Promise<{modUrls: string[], statuses: object[]}>}
 */
async function loadModData(modUrls) {
    const acceptedUrls = sanitizeModUrlList(modUrls);
    modLoadStatus.clear();

    if (acceptedUrls.length === 0)
        return {modUrls: acceptedUrls, statuses: []};

    console.log('Loading ' + acceptedUrls.length + ' mod(s)...');
    const statuses = [];
    // Sequentially, so that mods listed later can reliably override mods listed earlier.
    for (const modUrl of acceptedUrls) {
        statuses.push(await loadModFile(modUrl));
    }

    const failedMods = statuses.filter(status => !status.loaded).length;
    if (failedMods > 0)
        console.warn(failedMods + ' of ' + statuses.length + ' mod(s) could not be loaded. See the mod options for details.');

    return {modUrls: acceptedUrls, statuses: statuses};
}

/** How the last mod load of this URL went, for display in the mod UI. */
function getModStatus(modUrl) {
    return modLoadStatus.get(modUrl);
}

export {
    Resources,
    Buffs,
    Traits,
    PrefabBuildings,
    PrefabPersons,
    Visitors,
    Innovations,
    UltimateBuilding,
    PrefabOverworldStructures,
    PrefabOverworldConnectors,
    TooltipEnrichments,
    PrefabAdventures,
    LOCALES,
    BUILDING_SKILL_LABELS,
    FORAGING_SKILL_LABELS,
    WORKING_SKILL_LABELS,
    RANDOM_CASTLE_NAMES,
    TUTORIAL_GREETINGS,
    ZOMBIE_NAME_PARTS,
    PLACEHOLDER_SETS,
    REPORT_STYLES,
    REPORT_CONDITIONS,
    SKILL_NAMES,
    MAX_MOD_URL_LIST_BYTES,
    decodeGameDataText,
    isValidModUrl,
    validateModUrl,
    sanitizeModUrlList,
    getModUrlListSize,
    getModStatus,
    loadModData
};
