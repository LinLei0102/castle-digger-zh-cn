import {CurrentDay, Persons, PersonSkillMax, UnlockedFeatures} from './state.db96310d5d48.js';
import {createImage} from './ui-html.deb034b8b25e.js';
import {addBuffToPerson, removeBuffFromPerson} from './person-buff-system.4cffc0783b81.js';
import {trySetPersonAssignment} from './person-assignment.e93329f0e2e8.js';
import {PrefabPersons, Buffs, Traits} from './_game-data.edf2159c5424.js';
import {t} from './i18n.8124385e0815.js';

/**
 * Resolves a trait id to its display label. Unknown ids are returned unchanged so that
 * un-migrated mod data stays visible. The brain/heart variants are trait-only presentation.
 */
export function traitLabel(traitId, options = {}) {
    const name = Traits[traitId]?.name ?? traitId;
    if (options.variant === 'brain')
        return t('game.trait.brainVariant', {name});
    if (options.variant === 'heart')
        return t('game.trait.heartVariant', {name});
    return name;
}


function buildPersonInstance(prefabId) {
    const person = {prefabId: prefabId};
    person.name = PrefabPersons[prefabId].name;
    person.imageName = PrefabPersons[prefabId].imageName;
    person.profession = PrefabPersons[prefabId].profession;
    person.skillBuilder = PrefabPersons[prefabId].skillBuilder;
    person.skillForager = PrefabPersons[prefabId].skillForager;
    person.skillWorker = PrefabPersons[prefabId].skillWorker;
    person.skillBuilderBase = PrefabPersons[prefabId].skillBuilder;
    person.skillForagerBase = PrefabPersons[prefabId].skillForager;
    person.skillWorkerBase = PrefabPersons[prefabId].skillWorker;
    person.reportStyle = PrefabPersons[prefabId].reportStyle;
    person.specialTraits = PrefabPersons[prefabId].specialTraits;
    person.assignment = null;
    person.buffs = []; /* reference for temporary and permanent skill changes and other buffs/debuffs */
    person.wage = calculateWage(prefabId);
    person.hunger = PrefabPersons[prefabId].hunger;
    person.invisibleTags = PrefabPersons[prefabId].invisibleTags || [];
    person.flavorText = PrefabPersons[prefabId].flavorText;
    person.joinDay = CurrentDay;
    person.bgColor = PrefabPersons[prefabId].bgColor;
    return person;
}

export function addNewPerson(prefabId) {
    if (!PrefabPersons[prefabId]){
        console.error("Person does not exist: " + prefabId);
        return null;
    }
    if (Persons.hasOwnProperty(prefabId)){
        console.error("Tried to add new person that already existed.");
        return null;
    }
    const person = buildPersonInstance(prefabId);
    Persons[prefabId] = person;

    updatePersonDisplay(prefabId);
    const event = new CustomEvent('OnNewPersonAdded', { detail: { person: Persons[prefabId] } });
    document.dispatchEvent(event);
    return person;
}

// Someone who joins the realm waits at the gate first, once the gate is built.
// Until then they join directly, which keeps the early game unchanged.
export function receiveNewPerson(prefabId) {
    if (!PrefabPersons[prefabId]) {
        console.error("Person does not exist: " + prefabId);
        return null;
    }
    if (Persons.hasOwnProperty(prefabId)) {
        console.error("Tried to add new person that already existed.");
        return null;
    }
    if (!UnlockedFeatures.includes('pending-newcomers'))
        return addNewPerson(prefabId);

    const person = buildPersonInstance(prefabId);
    person.assignment = 'pending';
    Persons[prefabId] = person;
    document.dispatchEvent(new CustomEvent('OnPersonPendingChanged'));
    return person;
}

export function acceptPendingPerson(prefabId) {
    const person = Persons[prefabId];
    if (person?.assignment !== 'pending')
        return false;

    person.assignment = null;
    updatePersonDisplay(prefabId);
    document.dispatchEvent(new CustomEvent('OnNewPersonAdded', { detail: { person: person } }));
    document.dispatchEvent(new CustomEvent('OnPersonPendingChanged'));
    return true;
}

export function refusePendingPerson(prefabId) {
    if (Persons[prefabId]?.assignment !== 'pending')
        return false;

    Persons[prefabId].assignment = 'removed';
    document.dispatchEvent(new CustomEvent('OnPersonPendingChanged'));
    return true;
}

export function calculateWage(personId) {
    let wageMultiplier = Persons[personId]?.wageMultiplier;
    if (typeof wageMultiplier === 'undefined')
        wageMultiplier = PrefabPersons[personId].wageMultiplier;
    if (typeof wageMultiplier === 'undefined')
        wageMultiplier = 1;

    const person = Persons[personId] ? Persons[personId] : PrefabPersons[personId];
    // A prefab has no *Base fields; a runtime person does. Read whichever exists so
    // a person instance can be priced before it is inserted into Persons.
    const skillBuilder = person.skillBuilderBase ?? person.skillBuilder ?? 0;
    const skillForager = person.skillForagerBase ?? person.skillForager ?? 0;
    const skillWorker = person.skillWorkerBase ?? person.skillWorker ?? 0;
    return Math.floor((1 + (skillBuilder + skillForager + skillWorker) / 10 + Math.floor(person.specialTraits.length / 2)) * wageMultiplier);
}

// This function is used to set the skills permanently.
// This increases the base skills as well, so that skill increases by buffs/debuffs are correctly displayed.
export function setPersonSkills(prefabId, skill, newValue) {
    if (newValue > PersonSkillMax)
        newValue = PersonSkillMax;
    Persons[prefabId][skill] = Math.round(newValue * 10) / 10;
    Persons[prefabId][skill + 'Base'] = Math.round(newValue * 10) / 10;
    Persons[prefabId].wage = calculateWage(prefabId);
    updatePersonDisplay(prefabId);
    const event = new CustomEvent('OnPersonSkillsChanged', { detail: { person: Persons[prefabId] } });
    document.dispatchEvent(event);
}

export function setPersonReportStyle(prefabId, newReportStyle) {
    Persons[prefabId].reportStyle = newReportStyle;
    const event = new CustomEvent('OnPersonReportStyleChanged', { detail: { person: Persons[prefabId] } });
    document.dispatchEvent(event);
}

export function setPersonPortrait(prefabId, newImageName) {
    Persons[prefabId].imageName = newImageName;
    updatePersonDisplay(prefabId);
    const event = new CustomEvent('OnPersonPortraitChanged', { detail: { person: Persons[prefabId] } });
    document.dispatchEvent(event);
}

export function addPersonTrait(prefabId, trait) {
    const person = Persons[prefabId];

    if (person.specialTraits.includes(trait))
        return;

    person.specialTraits.push(trait);

    if (trait === 'undead') {
        document.dispatchEvent(new CustomEvent('OnUndeadCursed', { detail: { person: person } }));
    }

    // Remove any buffs that may no longer be applicable because of the new trait
    person.buffs
        .filter(buffId => Buffs[buffId]?.notApplicable?.includes(trait))
        .forEach(buffId => removeBuffFromPerson(person, buffId));

    updatePersonDisplay(prefabId);
}

export function removePersonTrait(prefabId, trait) {
    const person = Persons[prefabId];

    if (!person.specialTraits.includes(trait))
        return;

    person.specialTraits = person.specialTraits.filter(item => item !== trait);

    if (trait === 'undead') {
        if (prefabId !== 'ruler-0')
            person.name = PrefabPersons[prefabId].name;

        document.dispatchEvent(new CustomEvent('OnUndeadHealed', { detail: { person: person } }));
    }
    updatePersonDisplay(prefabId);
}

/**
 * Bring a person's token up to date with the person.
 *
 * Called once per person for every skill change - the whole cast on the day the
 * castle loads, and again for every buff a building applies - so what it writes
 * has to be what actually changed, and nothing else.
 *
 * So the portrait is rebuilt when the art behind it changes - the portrait, the
 * background colour, nothing else - and the attributes and classes are written
 * only where the value they would hold differs from the one they hold now.
 * A skill change therefore costs a few comparisons against `dataset` and no DOM
 * work at all, which is what several hundred of them a load need.
 */
function updatePersonDisplay (prefabId) {
    const person = Persons[prefabId];
    if (!person || person.assignment === 'pending')
        return;

    const createdNewDiv = !person.Element;
    const personElement = createdNewDiv ? document.createElement("div") : person.Element;
    person.Element = personElement;

    /* What the token already says, read off it rather than off a second copy:
     * the token is the only thing that outlives a page load for this purpose,
     * and a copy beside it is a copy that can disagree with the element. */
    const shown = personElement.dataset;

    if (shown.prefabId !== prefabId)
        shown.prefabId = prefabId;

    /* The class and the tooltip key go together, and neither ever changes once
     * the token has them, so they are set where the class is added and never
     * looked at again. */
    if (!personElement.classList.contains("person-assignment-token")) {
        personElement.classList.add("person-assignment-token");
        personElement.dataset.tooltipKeys = '@person';
    }

    let debuffedPerson = false;
    for (let i = 0; i < person.buffs.length; i++) {
        const buff = Buffs[person.buffs[i]];
        if (buff.positive === false) {
            debuffedPerson = true;
            break;
        }
    }
    personElement.classList.toggle('debuffed', debuffedPerson);

    /* The portrait. `createImage` returns HTML for an element carrying the
     * atlas sprite as a background image, so this is a parse, a layout and a
     * paint - and it is the only part of the token that is any of those things,
     * which is why it is the only part that is conditional.
     *
     * What the token currently shows is remembered on the token itself rather
     * than beside it, because the token is the thing that survives and a second
     * copy is a second thing to keep in step. An attribute holds a string, so
     * both sides of the comparison are one: a name that is missing compares as
     * the empty string rather than against the words "undefined". */
    const imageName = person.imageName ?? '';
    const bgColor = person.bgColor ?? '';
    if (shown.tokenImage !== imageName || shown.tokenBgColor !== bgColor) {
        personElement.innerHTML = createImage(person.imageName, "resource-icon-full",
            `alt="${t('game.person.tokenAlt')}"`, {bgColor: person.bgColor});
        shown.tokenImage = imageName;
        shown.tokenBgColor = bgColor;
    }

    if (person.invisibleTags) {
        personElement.classList.toggle('can-not-level', person.invisibleTags.includes('canNotLevel'));
        personElement.classList.toggle('can-not-be-buffed', person.invisibleTags.includes('canNotBeBuffed'));
        personElement.classList.toggle('can-not-adventure-alone', person.invisibleTags.includes('canNotAdventureAlone'));
    }

    if (createdNewDiv){
        const event = new CustomEvent('OnExistingPersonRecreated', { detail: { person: person } });
        document.dispatchEvent(event);
    }
}

export function createPersonTooltip(person, personId) {
    const baseComparisonBuilder = baseSkillComparison(person.skillBuilder, person.skillBuilderBase);
    const baseComparisonForager = baseSkillComparison(person.skillForager, person.skillForagerBase);
    const baseComparisonWorker = baseSkillComparison(person.skillWorker, person.skillWorkerBase);
    // const baseComparisonWage = baseSkillComparison(calculateWage(personId), person.wage);
    // const baseComparisonHunger = baseSkillComparison(PrefabPersons[personId].hunger, person.hunger);
    let specialTraits = "";
    if (person.specialTraits) {
        for (let i = 0; i < person.specialTraits.length; i++) {
            const traitId = person.specialTraits[i];
            // It's to be expected that players will use the customization feature to get rid of unwanted portraits.
            // I will not stop them. But the corresponding traits should be renamed.
            let options = {};
            if (person.prefabId === 'ruler-0') {
                if (traitId === 'undead' && !person.imageName.includes('undead'))
                    options = {variant: 'brain'};
                else if (traitId === 'animal' && !person.imageName.includes('animal'))
                    options = {variant: 'heart'};
            }
            specialTraits += `<div class="specialTrait">${traitLabel(traitId, options)}</div>`;
        }
    }
    let buffDisplay = "";
    if (person.buffs) {
        if (person.buffs.length > 0)
            buffDisplay += `<span class="buff-list-header"></span>`;

        // Sort buffs alphabetically by their name
        const sortedBuffs = [...person.buffs].sort((a, b) => {
            const buffA = Buffs[a];
            const buffB = Buffs[b];
            return buffA.name.localeCompare(buffB.name);
        });

        for (let i = 0; i < sortedBuffs.length; i++) {
            const buff = Buffs[sortedBuffs[i]];
            buffDisplay += `<div class="buff ${sortedBuffs[i]} positive-${buff.positive} ${buff.globalBuff ? 'global-buff' : ''}">${buff.name}</div>`;
        }
    }

    person.wage = calculateWage(personId);

    const heading = person.name;
    const text =
        // "<div class='profession'>" + person.profession + "</div>" +
        `<div class='skillBuilder'><img src='../images/icon-build.svg' class='person-skill-icon'><span class='person-skill-label'>${t('game.person.skill.build')}</span><span class='align-right base-comparison-${baseComparisonBuilder}'>` + person.skillBuilder + "</span></div>" +
        `<div class='skillForager'><img src='../images/icon-forage.svg' class='person-skill-icon'><span class='person-skill-label'>${t('game.person.skill.forage')}</span><span class='align-right base-comparison-${baseComparisonForager}'>` + person.skillForager + "</span></div>" +
        `<div class='skillWorker'><img src='../images/icon-work.svg' class='person-skill-icon'><span class='person-skill-label'>${t('game.person.skill.work')}</span><span class='align-right base-comparison-${baseComparisonWorker}'>` + person.skillWorker + "</span></div>" +
        `<div class='skillSpecial'>${specialTraits}</div>` +
        // `<div class='skillWage'>Denar: <span class='align-right base-comparison-${baseComparisonWage}'>` + person.wage + "</span></div>" +
        // `<div class='skillHunger'>Food: <span class='align-right base-comparison-${baseComparisonHunger}'>` + person.hunger + "</span></div>" +
        buffDisplay;

    return [heading, text];
}

document.addEventListener('OnPersonSkillBuffsApplied', function(event) {
    updatePersonDisplay(event.detail.prefabId);
});

document.addEventListener('OnPersonSkillBuffsAppliedBulk', function(event) {
    /* One event for a whole pass over the cast rather than one per person, so
     * the same updates run in one go instead of one at a time. */
    for (const prefabId of event.detail.prefabIds) {
        updatePersonDisplay(prefabId);
    }
});

document.addEventListener('OnGameStart', function(event) {
    for (let index in Persons) {
        if (Persons[index].assignment === 'pending')
            continue;
        Persons[index].wage = calculateWage(index);
        updatePersonDisplay(Persons[index].prefabId);
    }
}, { once: true });

document.addEventListener('OnRulerCustomization', function(event) {
    updatePersonDisplay(event.detail.prefabId);
});

document.addEventListener('OnPersonColorChange', function(event) {
    updatePersonDisplay(event.detail.person.prefabId);
});


function baseSkillComparison (currentSkill, baseSkill) {
    let result = "same";
    if (baseSkill > currentSkill)
        result = "worse";
    else if (baseSkill < currentSkill)
        result = "better";
    return result;
}


export function turnPersonIntoThrall (personId) {
    if (!Persons[personId])
        return;

    addPersonTrait(personId, 'Thrall');
    addBuffToPerson(Persons[personId], 'imprisoned')
}

export function emancipatePerson (personId) {
    if (!Persons[personId])
        return;

    removePersonTrait(personId, 'Thrall');
    removeBuffFromPerson(Persons[personId], 'imprisoned');
}

document.addEventListener('OnPersonRequestEmancipation', function(event) {
    emancipatePerson(event.detail.personId);
});

document.addEventListener('OnPersonRequestBanish', function(event) {
    trySetPersonAssignment(event.detail.personId, 'removed');
});
