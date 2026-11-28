/*
 * Locale runtime.
 *
 * This module deliberately imports only state.js and _game-data.js. Both are low in the module
 * graph and neither imports a UI or game-system module, so i18n.js stays acyclic.
 *
 * English is the canonical locale. Every lookup falls back to English and finally to the key
 * itself. Locale data overlays are merged onto the live game-data collections after the content
 * mods have been loaded and before the first render.
 */

import {Language} from './state.db96310d5d48.js';
import {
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
    RANDOM_CASTLE_NAMES,
    FORAGING_SKILL_LABELS,
    BUILDING_SKILL_LABELS,
    WORKING_SKILL_LABELS,
    TUTORIAL_GREETINGS,
    ZOMBIE_NAME_PARTS,
    PLACEHOLDER_SETS,
    REPORT_STYLES,
    REPORT_CONDITIONS,
    SKILL_NAMES,
    LOCALES
} from './_game-data.edf2159c5424.js';


// The live collections, keyed by the name a locale uses in its "data" object.
const liveCollections = {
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
    RANDOM_CASTLE_NAMES,
    FORAGING_SKILL_LABELS,
    BUILDING_SKILL_LABELS,
    WORKING_SKILL_LABELS,
    TUTORIAL_GREETINGS,
    ZOMBIE_NAME_PARTS,
    PLACEHOLDER_SETS,
    REPORT_STYLES,
    REPORT_CONDITIONS,
    SKILL_NAMES
};

// localeId -> {id, name, direction, strings, data}
const locales = new Map();
let currentLocaleId = 'en';

const pluralRulesCache = new Map();


function isPlainObject(value) {
    return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function hasOwn(object, key) {
    return Object.prototype.hasOwnProperty.call(object, key);
}

// Same merge semantics as mergeIntoExistingItem in _game-data.js: objects merge recursively,
// arrays and plain values replace. An array may also be patched by index with a plain object
// whose keys are array indices, so a locale can replace only the text fields of array entries
// instead of repeating their numeric data.
function mergeIntoExisting(existing, incoming) {
    if (Array.isArray(existing) && isPlainObject(incoming)) {
        for (const key of Object.keys(incoming)) {
            const index = Number(key);
            if (!Number.isInteger(index) || index < 0)
                continue;
            existing[index] = mergeValue(existing[index], incoming[key]);
        }
        return existing;
    }
    if (!isPlainObject(existing) || !isPlainObject(incoming))
        return incoming;

    for (const key of Object.keys(incoming))
        existing[key] = mergeValue(existing[key], incoming[key]);
    return existing;
}

function mergeValue(existing, incoming) {
    if ((Array.isArray(existing) || isPlainObject(existing)) && isPlainObject(incoming))
        return mergeIntoExisting(existing, incoming);
    return incoming;
}

// Data overlays are untrusted mod data, so they pass through the same allowed-tag sanitizer as
// normal game data. UI strings are returned as written; callers decide whether to use
// textContent or innerHTML.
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

function escapeGameData(value) {
    if (typeof value === 'string')
        return escapeHtml(value);
    if (Array.isArray(value))
        return value.map(escapeGameData);
    if (isPlainObject(value)) {
        const escaped = {};
        for (const key of Object.keys(value))
            escaped[key] = escapeGameData(value[key]);
        return escaped;
    }
    return value;
}

function applyOverlay(target, overlay) {
    if (Array.isArray(target) && Array.isArray(overlay)) {
        // Collections are imported bindings, so the array itself cannot be replaced. Its contents
        // can, which is what a locale means by replacing a list.
        target.splice(0, target.length, ...overlay);
        return;
    }
    if (Array.isArray(target) && isPlainObject(overlay)) {
        // Index-keyed patch of an array collection: only the named entries are merged.
        mergeIntoExisting(target, overlay);
        return;
    }
    if (isPlainObject(target) && isPlainObject(overlay))
        mergeIntoExisting(target, overlay);
}

function getPluralRules(localeId) {
    if (!pluralRulesCache.has(localeId)) {
        let rules = null;
        try {
            rules = new Intl.PluralRules(localeId);
        } catch (error) {
            rules = null;
        }
        pluralRulesCache.set(localeId, rules);
    }
    return pluralRulesCache.get(localeId);
}

function lookupString(localeId, key, params) {
    const locale = locales.get(localeId);
    if (!locale)
        return undefined;

    const strings = locale.strings ?? {};

    // Plural keys are looked up as "key.one", "key.other", ... when a count is supplied.
    if (params && params.count !== undefined && params.count !== null) {
        const rules = getPluralRules(localeId);
        let category = 'other';
        if (rules) {
            try {
                category = rules.select(Number(params.count));
            } catch (error) {
                category = 'other';
            }
        }
        const pluralKey = key + '.' + category;
        if (hasOwn(strings, pluralKey))
            return strings[pluralKey];
        if (category !== 'other' && hasOwn(strings, key + '.other'))
            return strings[key + '.other'];
    }

    return hasOwn(strings, key) ? strings[key] : undefined;
}

function interpolate(template, params) {
    if (!params || typeof template !== 'string')
        return template;
    return template.replace(/\{(\w+)\}/g, (match, name) => {
        const value = params[name];
        return value !== undefined && value !== null ? String(value) : match;
    });
}

function collectKeys(object, prefix, result) {
    for (const key of Object.keys(object)) {
        const fullKey = prefix ? prefix + '.' + key : key;
        const value = object[key];
        if (isPlainObject(value))
            collectKeys(value, fullKey, result);
        else
            result.push(fullKey);
    }
    return result;
}

function englishStrings() {
    return locales.get('en')?.strings ?? {};
}


/**
 * Adds a locale or merges another contribution into an existing one. Several mods can therefore
 * contribute to the same language. Name and direction are taken from the last contribution.
 */
export function registerLocale(localeId, {name, direction, strings, data} = {}) {
    if (typeof localeId !== 'string' || localeId === '')
        return;

    const existing = locales.get(localeId) ?? {
        id: localeId,
        name: localeId,
        direction: 'ltr',
        strings: {},
        data: {}
    };

    if (typeof name === 'string' && name !== '')
        existing.name = name;
    if (typeof direction === 'string' && direction !== '')
        existing.direction = direction;

    if (isPlainObject(strings))
        mergeIntoExisting(existing.strings, strings);
    if (isPlainObject(data))
        mergeIntoExisting(existing.data, data);

    locales.set(localeId, existing);
}

/** Selects an installed locale, or English when the requested one is not installed. */
export function setLocale(localeId) {
    if (locales.has(localeId)) {
        currentLocaleId = localeId;
    } else {
        if (localeId !== 'en')
            console.warn('i18n: locale "' + localeId + '" is not installed, using English.');
        currentLocaleId = 'en';
    }
    return currentLocaleId;
}

export function getLocale() {
    return currentLocaleId;
}

/**
 * Resolves a UI string. Fallback chain: selected locale -> English -> fallback argument -> key.
 * Supports {placeholder} interpolation and, when params.count is supplied, Intl.PluralRules
 * lookups through "key.one", "key.other", and so on.
 */
export function t(key, params = {}, fallback) {
    const value = lookupString(currentLocaleId, key, params)
        ?? lookupString('en', key, params)
        ?? (fallback !== undefined ? fallback : key);
    return interpolate(value, params);
}

/** True when the key exists in the selected locale or in English. */
export function hasKey(key) {
    const selected = locales.get(currentLocaleId)?.strings ?? {};
    return hasOwn(selected, key) || hasOwn(englishStrings(), key);
}

/**
 * Coverage of a locale against English.
 * @param {string} [localeId] Defaults to the selected locale.
 * @returns {{total: number, translated: number, missing: number, percent: number, keys: string[]}}
 */
export function getCoverage(localeId = currentLocaleId) {
    const totalKeys = collectKeys(englishStrings(), '', []);
    const selected = locales.get(localeId)?.strings ?? {};
    const missingKeys = totalKeys.filter(key => !hasOwn(selected, key));

    const translated = totalKeys.length - missingKeys.length;
    return {
        total: totalKeys.length,
        translated: translated,
        missing: missingKeys.length,
        percent: totalKeys.length ? Math.round(translated / totalKeys.length * 100) : 100,
        keys: missingKeys
    };
}

/**
 * Overlays a locale's "data" object onto the live game-data collections.
 * Objects merge recursively; arrays and plain values replace. Only the caller decides which
 * locale is applied, so this is a pure data operation.
 */
export function applyLocaleData(collections, data) {
    if (!isPlainObject(collections) || !isPlainObject(data))
        return;

    for (const name of Object.keys(data)) {
        const target = collections[name];
        if (target === undefined)
            continue;
        applyOverlay(target, escapeGameData(data[name]));
    }
}

/**
 * Registers every locale currently present in the LOCALES collection, selects the language
 * stored in state, applies that locale's data overlay, and updates <html lang>/<html dir>.
 * Safe to call more than once; re-registering merges by locale id.
 */
export function applyLocaleFromState() {
    for (const localeId of Object.keys(LOCALES))
        registerLocale(localeId, LOCALES[localeId]);

    const requested = (typeof Language === 'string' && Language !== '') ? Language : 'en';
    const selectedId = setLocale(requested);
    const selected = locales.get(selectedId);

    applyLocaleData(liveCollections, selected?.data);

    if (typeof document !== 'undefined' && document.documentElement) {
        document.documentElement.lang = selectedId;
        document.documentElement.dir = selected?.direction || 'ltr';
        document.querySelectorAll('[data-tooltip-key]').forEach(element => {
            element.dataset.tooltip = t(element.dataset.tooltipKey);
        });
        document.querySelectorAll('[data-i18n]').forEach(element => {
            element.textContent = t(element.dataset.i18n);
        });
    }

    return selectedId;
}

// English must be available even before applyLocaleFromState() first runs, because a module may
// resolve a label while the game is still booting.
for (const localeId of Object.keys(LOCALES))
    registerLocale(localeId, LOCALES[localeId]);
setLocale('en');
