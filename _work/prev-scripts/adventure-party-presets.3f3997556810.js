import {Adventures, Buildings, PartyPresets, Persons, setState} from './state.db96310d5d48.js';
import {trySetPersonAssignmentAsAdventurer, unassignAllPersonsFromAdventure} from './person-assignment-adventure.b5d604cc62c3.js';

const MAX_PRESET_NAME_LENGTH = 40;
const MAX_PRESET_PERSONS = 10;

function presets() {
    return Array.isArray(PartyPresets) ? PartyPresets : [];
}

export function usablePersonIds(personIds) {
    const seen = new Set();
    const result = [];
    for (const personId of Array.isArray(personIds) ? personIds : []) {
        if (typeof personId !== 'string' || seen.has(personId) || !Persons[personId])
            continue;
        seen.add(personId);
        result.push(personId);
        if (result.length >= MAX_PRESET_PERSONS)
            break;
    }
    return result;
}

function personIsAdventuring(person, adventureId) {
    const adventure = Adventures[person.assignment];
    if (!adventure || person.assignment === adventureId)
        return false;
    return adventure.state === 'started' || (adventure.state === 'completed' && !adventure.outcome?.claimed);
}

export function presetAvailability(preset, adventureId = null) {
    const personIds = Array.isArray(preset?.personIds) ? preset.personIds : [];
    let available = 0;
    for (const personId of personIds) {
        const person = Persons[personId];
        if (!person || person.assignment === 'removed' || person.assignment === 'pending')
            continue;
        if (personIsAdventuring(person, adventureId))
            continue;
        available++;
    }
    return {available, total: personIds.length};
}

export function presetPersonsForAdventure(preset, adventureId) {
    const adventure = Adventures[adventureId];
    if (!adventure)
        return [];
    return usablePersonIds(preset?.personIds)
        .filter(personId => personCanBeMovedToAdventure(Persons[personId], adventureId));
}

export function savePartyPreset(name, personIds) {
    const presetName = String(name ?? '').trim().slice(0, MAX_PRESET_NAME_LENGTH);
    const ids = usablePersonIds(personIds);
    if (!presetName || ids.length === 0)
        return null;

    const existing = presets().find(preset => preset.name.toLowerCase() === presetName.toLowerCase());
    if (existing) {
        const updated = presets().map(preset => preset.id === existing.id
            ? {...preset, name: presetName, personIds: ids}
            : preset);
        setState('PartyPresets', updated);
        document.dispatchEvent(new CustomEvent('OnPartyPresetsChanged'));
        return updated.find(preset => preset.id === existing.id) ?? null;
    }

    const preset = {
        id: 'party-preset-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 8),
        name: presetName,
        personIds: ids
    };
    setState('PartyPresets', [...presets(), preset]);
    document.dispatchEvent(new CustomEvent('OnPartyPresetsChanged'));
    return preset;
}

export function deletePartyPreset(presetId) {
    const current = presets();
    const next = current.filter(preset => preset.id !== presetId);
    if (next.length === current.length)
        return false;
    setState('PartyPresets', next);
    document.dispatchEvent(new CustomEvent('OnPartyPresetsChanged'));
    return true;
}

function personCanBeMovedToAdventure(person, adventureId) {
    if (!person || person.assignment === 'removed' || person.assignment === 'pending')
        return false;
    if (person.assignment === adventureId)
        return true;

    const currentAdventure = Adventures[person.assignment];
    if (currentAdventure && (currentAdventure.state === 'started'
        || (currentAdventure.state === 'completed' && !currentAdventure.outcome?.claimed)))
        return false;

    const currentBuilding = Buildings[person.assignment];
    if (currentBuilding?.special?.school?.started)
        return false;

    return true;
}

export function applyPartyPreset(presetId, adventureId, {append = false} = {}) {
    const preset = presets().find(entry => entry.id === presetId);
    const adventure = Adventures[adventureId];
    if (!preset || !adventure || adventure.state !== 'staged')
        return false;

    const ids = usablePersonIds(preset.personIds);
    if (append) {
        const hasRoom = adventure.assignedPersonIds.length < adventure.requiredPersons;
        const hasCandidate = ids.some(personId => Persons[personId].assignment !== adventureId
            && personCanBeMovedToAdventure(Persons[personId], adventureId));
        if (!hasRoom || !hasCandidate)
            return false;
    }
    else {
        if (!ids.some(personId => personCanBeMovedToAdventure(Persons[personId], adventureId)))
            return false;
        unassignAllPersonsFromAdventure(adventure);
    }

    let assignedCount = 0;
    for (const personId of ids) {
        if (adventure.assignedPersonIds.length >= adventure.requiredPersons)
            break;
        const before = adventure.assignedPersonIds.length;
        trySetPersonAssignmentAsAdventurer(personId, adventureId);
        if (adventure.assignedPersonIds.length > before)
            assignedCount++;
    }

    return assignedCount > 0;
}
