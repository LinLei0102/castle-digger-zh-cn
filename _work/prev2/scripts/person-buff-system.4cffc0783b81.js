import {Persons} from './state.db96310d5d48.js';
import {Buffs, PrefabPersons} from './_game-data.edf2159c5424.js';


export function addBuffToPerson(person, buffName) {
    if (!person)
        return;

    if (person.invisibleTags?.includes('canNotBeBuffed'))
        return;

    if (!Buffs[buffName]) {
        console.error('Buff does not exist: ' + buffName);
        return;
    }

    const notApplicable = Buffs[buffName].notApplicable.some(buff => person.specialTraits.includes(buff));
    if (notApplicable)
        return;

    // There are some buffs that have a number suffix, i.e. -1, -2, -3...
    // These are shortened to -x in the reward system.
    if (buffName.includes('-x')) {
        tryApplyLeveledBuff(person, buffName);
        return;
    }

    for (let key in person.buffs) {
        if (person.buffs[key] === buffName)
            return;
    }

    person.buffs.push(buffName);
    applySkillBuffs(person);

    document.dispatchEvent(new CustomEvent('OnPersonBuffed', {detail: {person: person, buffName: buffName}}));
}


export function removeBuffFromPerson(person, buffName) {
    if (!person.buffs)
        return;

    for (let i = 0; i < person.buffs.length; i++) {
        if (!Buffs[buffName]){
            console.error('Buff does not exist: ' + buffName);
            return;
        }
        // There are some buffs that have a number suffix, i.e. -1, -2, -3...
        // These are shortened to -x in the reward system.
        // When "removing" them using the buff-x name instead of the actual number, reduce the tier of the buff by 1
        if (buffName.includes('-x')) {
            const baseName = buffName.replace('-x', '');
            for (let j = 0; j < person.buffs.length; j++) {
                const currentBuff = person.buffs[j];
                if (currentBuff.startsWith(baseName + '-')) {
                    const tierMatch = currentBuff.match(/-(\d+)$/);
                    if (tierMatch) {
                        const currentTier = parseInt(tierMatch[1]);
                        // Remove the current buff
                        person.buffs.splice(j, 1);
                        // Add the reduced tier buff if it's still above 0
                        if (currentTier > 1) {
                            const newBuffName = baseName + '-' + (currentTier - 1);
                            person.buffs.push(newBuffName);
                        }
                        applySkillBuffs(person);
                        return;
                    }
                }
            }
            return;
        }
        if (person.buffs[i] === buffName) {
            person.buffs.splice(i, 1);
            applySkillBuffs(person);
            return;
        }
    }
}

export function checkIfPersonHasBuff(person, buffName) {
    if (!person?.buffs)
        return false;

    if (person.buffs.includes(buffName))
        return true;

    // Tiered buffs: Returns true if it includes the highest buff
    if (buffName.includes('-x')) {
        const baseName = buffName.replace('-x', '-');

        let highestTier = 0;
        for (let tier = 1; tier <= 10; tier++) { // Assuming max 10 tiers
            if (Buffs[baseName + tier]) {
                highestTier = tier;
            } else {
                break;
            }
        }

        if (highestTier > 0) {
            return person.buffs.includes(baseName + highestTier);
        }
    }

    return false;
}

function applySkillBuffs(person) {
    let prefabId = person.prefabId;
    // Reset skills to their base before adding new buffs/debuffs on top
    Persons[prefabId].skillBuilder = Persons[person.prefabId].skillBuilderBase;
    Persons[prefabId].skillForager = Persons[person.prefabId].skillForagerBase;
    Persons[prefabId].skillWorker = Persons[person.prefabId].skillWorkerBase;
    Persons[prefabId].hunger = PrefabPersons[person.prefabId].hunger;

    // If the skill does not exist, create it
    if (!Persons[prefabId].wageMultiplier)
        Persons[prefabId].wageMultiplier = PrefabPersons[prefabId].wageMultiplier ?? 1;

    // First all additive bonuses
    for (let i = 0; i < Persons[prefabId].buffs.length; i++) {
        if (!Buffs[person.buffs[i]]) {
            console.error('Buff not found:', person.buffs[i]);
            continue;
        }
        if (!Buffs[person.buffs[i]].properties) {
            console.error('Buff properties not found:', person.buffs[i]);
            continue;
        }
        for (let j = 0; j < Buffs[person.buffs[i]].properties.length; j++) {
            Persons[prefabId][Buffs[person.buffs[i]].properties[j]] += Buffs[person.buffs[i]].additions[j];
        }
    }

    // Collect all multiplierBonuses for each property
    const propertyMultiplierBonuses = {};
    for (let i = 0; i < Persons[prefabId].buffs.length; i++) {
        if (!Buffs[person.buffs[i]]) {
            console.warn('Buff not found:', person.buffs[i]);
            continue;
        }
        for (let j = 0; j < Buffs[person.buffs[i]].properties.length; j++) {
            const property = Buffs[person.buffs[i]].properties[j];
            const multiplier = Buffs[person.buffs[i]].multiplierBonuses[j];

            if (!propertyMultiplierBonuses[property]) {
                propertyMultiplierBonuses[property] = [];
            }
            propertyMultiplierBonuses[property].push(multiplier);
        }
    }

    // Apply the summed multiplierBonuses to each property
    for (const property in propertyMultiplierBonuses) {
        // Sum all multiplierBonuses for this property and add 1 for the base value
        const totalMultiplier = propertyMultiplierBonuses[property].reduce((sum, mult) => sum + mult, 0) + 1;
        Persons[prefabId][property] *= totalMultiplier;


        if (Persons[prefabId][property] <= 0) {
            if ((property === 'skillBuilder' || property === 'skillForager' || property === 'skillWorker'))
                Persons[prefabId][property] = 0.1;
        }


        // Round to nearest 0.1
        Persons[prefabId][property] = Math.round(Persons[prefabId][property] * 10) / 10;
    }

    /* One event per person, unless a batch is open - see beginPersonSkillBatch. */
    if (skillBatch) {
        if (!skillBatchSeen.has(prefabId)) {
            skillBatchSeen.add(prefabId);
            skillBatch.push(prefabId);
        }
        return;
    }

    const event = new CustomEvent('OnPersonSkillBuffsApplied', { detail: { prefabId: prefabId } });
    document.dispatchEvent(event);
}

/* The persons whose skills were applied while a batch is open, and the set that
 * keeps them from being listed twice.
 *
 * A batch exists because the start cascade recalculates the whole cast and then
 * re-applies every global building buff to every subject: several passes over the
 * same people, each of which would tell every listener the game has registered
 * for a picture that is identical at the end of the last pass. Collected, the
 * same cascade is one event carrying the ids of the persons it touched, once
 * each, in the order it touched them.
 *
 * The batch is opened by the event just before the start cascade and closed by
 * the one just after it, so nothing outside this module has to know it exists.
 */
let skillBatch = null;
let skillBatchSeen = null;

/** Collect the skill applications that follow instead of announcing each one. */
function beginPersonSkillBatch() {
    skillBatch = [];
    skillBatchSeen = new Set();
}

/** Announce everything the batch collected, once, and close it. */
function endPersonSkillBatch() {
    const collected = skillBatch;
    skillBatch = null;
    skillBatchSeen = null;

    if (!collected || collected.length === 0) {
        return;
    }

    document.dispatchEvent(new CustomEvent('OnPersonSkillBuffsAppliedBulk', { detail: { prefabIds: collected } }));
}

document.addEventListener('OnGameStartBefore', beginPersonSkillBatch);
document.addEventListener('OnGameStartLate', endPersonSkillBatch);

document.addEventListener('OnPersonSkillsChanged', function(event) {
    applySkillBuffs(event.detail.person);
});

document.addEventListener('OnGameStart', function() {
    Object.values(Persons).filter(person => person.assignment !== 'pending').forEach(person => {
        applySkillBuffs(person);
    });
}, { once: true });


function tryApplyLeveledBuff(person, buffName) {
    buffName = buffName.replace('-x', '-');
    let buffIndex = 0;
    let hasBuff = false;

    for (let i=0; i < person.buffs.length; i++) {
        if (person.buffs[i].includes(buffName)) {
            buffIndex = i;
            hasBuff = true;
        }
    }

    if (!hasBuff) {
        addBuffToPerson(person, buffName + 1);
    }
    else {
        const currentBuffName = person.buffs[buffIndex];
        const currentBuffLevel = Number(person.buffs[buffIndex].slice(-1));
        if (Buffs[buffName + (currentBuffLevel + 1)]) {
            removeBuffFromPerson(person, currentBuffName);
            addBuffToPerson(person, buffName + (currentBuffLevel + 1));
        }
    }
}