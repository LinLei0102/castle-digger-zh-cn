import {Adventures, Persons, RememberSuccessfulAdventures, UnlockedAdventures} from './state.db96310d5d48.js';
import {createReportStyleByReplacing, replaceClosingWithStyle, replaceGenderedPlaceholders, replacePluralPlaceholders} from './text-manufactory.2ad4f3954287.js';
import {PrefabPersons, decodeGameDataText} from './_game-data.edf2159c5424.js';
import {calculateAdventureRewards} from './adventure-calculate-rewards.c685ef4b3f69.js';
import {claimRewards} from './reward-application.0acfb690db72.js';
import {unassignAllPersonsFromAdventure} from './person-assignment-adventure.b5d604cc62c3.js';
import {t} from './i18n.8124385e0815.js';


/*
 * The adventure outcome state machine.
 *
 * This module does no DOM queries and creates no elements; all presentation lives in ui-element-adventure-outcome.js.
 *
 * The outcome of a finished adventure lives on the adventure instance as `adventure.outcome`:
 *
 *   outcome: null | {
 *       outcomeObj: {...} | null,   // the dice, rolled exactly once
 *       rewards:    [...]  | null,  // the rewards, computed exactly once
 *       report:      {...}  | null,  // the prose, written exactly once
 *       claimed:     boolean
 *   }
 *
 */

export const ADVENTURE_OUTCOME_MESSAGE_PREFIX = 'adventure-outcome:';

export function isAdventureOutcomeMessage (message) {
    return String(message?.manualRemovalId ?? '').startsWith(ADVENTURE_OUTCOME_MESSAGE_PREFIX);
}


export function getOutcome (adventureId) {
    return Adventures[adventureId]?.outcome ?? null;
}


export function isOutcomePending (adventureId) {
    const outcome = Adventures[adventureId]?.outcome;
    return !!outcome && !outcome.claimed;
}


/**
 * Decides the outcome of a finished adventure, or resumes one that is only partly decided.
 * Every field is filled at most once, so calling this twice never re-rolls the dice, never re-picks a greeting and never pushes an unlock twice.
 */
export function requestAdventureOutcome (adventureId) {
    if (!adventureId) {
        console.error('Mission report without an adventure id. The outcome is not created, because it would not be attributable to an adventure.');
        return null;
    }
    const adventure = Adventures[adventureId];
    if (!adventure) {
        return null;
    }

    if (!adventure.outcome) {
        if (adventure.state !== 'completed') {
            return null;
        }
        adventure.outcome = {outcomeObj: null, rewards: null, report: null, claimed: false};
    }
    const outcome = adventure.outcome;

    if (!outcome.outcomeObj) {
        outcome.outcomeObj = calculateAdventureOutcome(adventure, adventure.assignedPersonIds);
        applyQuestUnlocks(adventure, adventureId, outcome.outcomeObj);
        dispatchOutcomeDecided(adventureId, outcome.outcomeObj);
    }

    if (!outcome.rewards) {
        let rewards = [];
        rewards.push(...calculateAdventureRewards(adventure, outcome.outcomeObj.outcome, false, adventureId));
        if (adventure.optionExtraLong)
            rewards.push(...calculateAdventureRewards(adventure, outcome.outcomeObj.outcome, true, adventureId));

        outcome.rewards = removeDuplicateRewards(rewards);
    }

    if (!outcome.report) {
        const reporterId = selectOutcomeReporter(adventure);
        outcome.report = createReportDescription(
            adventure, adventure.assignedPersonIds, outcome.outcomeObj.outcome, outcome.rewards,
            reporterId, pickOutcomeImage(adventure, outcome.outcomeObj));
    }

    ensureOutcomeNotification(adventureId, {initiallyRead: false});
    return outcome;
}


/**
 * Grants the rewards of a decided outcome and closes the adventure for good.
 */
export function commitOutcomeClaim (adventureId) {
    const adventure = Adventures[adventureId];
    if (!adventure?.outcome) {
        return {ok: false, reason: 'no-outcome'};
    }
    if (adventure.outcome.claimed) {
        return {ok: false, reason: 'already-claimed'};
    }

    adventure.outcome.claimed = true;

    let claimError = null;
    try {
        claimRewards(adventure.outcome.rewards);
    } catch (error) {
        claimError = error;
    } finally {
        unassignAllPersonsFromAdventure(adventure);
        removeOutcomeNotification(adventureId);
        delete Adventures[adventureId];
        document.dispatchEvent(new CustomEvent('OnAdventureClaimed', {detail: {adventureId: adventureId}}));
    }

    if (claimError) {
        console.error('Claiming the adventure report failed; the rewards were only partly granted.', claimError);
        return {ok: false, reason: 'claim-failed', claimError: claimError};
    }
    return {ok: true};
}


/**
 * Escape hatch for broken adventures.
 */
export function discardBrokenAdventure (adventureId) {
    const adventure = Adventures[adventureId];
    if (!adventure?.outcome || adventure.outcome.claimed) {
        return false;
    }
    console.error('Discarding an adventure whose report could not be produced.', adventureId);
    adventure.outcome.claimed = true;
    unassignAllPersonsFromAdventure(adventure);
    removeOutcomeNotification(adventureId);
    delete Adventures[adventureId];
    document.dispatchEvent(new CustomEvent('OnAdventureClaimed', {detail: {adventureId: adventureId}}));
    return true;
}


/**
 * Picks the person who authors the report. assignedPersonIds[0] is the reporter by convention (see person-assignment-adventure.js).
 */
export function selectOutcomeReporter (adventure) {
    const candidates = (adventure.assignedPersonIds ?? [])
        .filter(personId => Persons[personId] && Persons[personId].assignment !== 'removed')
        .filter(personId => !adventure.reporterCannotBeRuler || personId !== 'ruler-0');
    return candidates[0] ?? null;
}


/**
 * Picks the outcome image once. The choice is stored on the report, so it remains stable.
 */
export function pickOutcomeImage (adventure, outcomeObj) {
    if (!adventure.imageNameBad || !adventure.imageNameGood) {
        return null;
    }
    return (outcomeObj.outcome === 'bad')
        ? getRandomElement(adventure.imageNameBad)
        : getRandomElement(adventure.imageNameGood);
}


/**
 * Writes the prose of the report.
 */
export function createReportDescription (adventure, personIds, outcome, rewards, reporterId, imageName) {
    const extraOptionLongWasUsed = adventure.optionExtraLong ? true : false;
    // One source of truth for heading, greeting and signature, so they can never disagree.
    const isPersonalJournal = (reporterId === 'ruler-0');
    const reporter = (reporterId && Persons[reporterId]) ? Persons[reporterId] : null;

    let resultHeadline = t('message.adventure.report.success', {long: extraOptionLongWasUsed ? t('message.adventure.report.long.success') : ''});
    if (outcome === "bad")
        resultHeadline = t('message.adventure.report.failure', {long: extraOptionLongWasUsed ? t('message.adventure.report.long.failure') : ''});
    else if (outcome === "good")
        resultHeadline = t('message.adventure.report.good', {long: extraOptionLongWasUsed ? t('message.adventure.report.long.good') : ''});
    else if (outcome === "critical")
        resultHeadline = t('message.adventure.report.critical', {long: extraOptionLongWasUsed ? t('message.adventure.report.long.critical') : ''});

    if (outcome === "bad" && rewards.length === 0)
        resultHeadline = t('message.adventure.report.completeFailure', {long: extraOptionLongWasUsed ? t('message.adventure.report.long.completeFailure') : ''});

    let greeting = getRandomElement([
        t('message.adventure.report.greeting.majesty'),
        Persons['ruler-0'].profession === 'King'
            ? t('message.adventure.report.greeting.graciousLord')
            : (Persons['ruler-0'].profession === 'Queen'
                ? t('message.adventure.report.greeting.graciousLady')
                : t('message.adventure.report.greeting.gracious')),
        t('message.adventure.report.greeting.esteemedMonarch'),
        t('message.adventure.report.greeting.myLiege'),
        t('message.adventure.report.greeting.honored', {profession: Persons['ruler-0'].profession}),
        t('message.adventure.report.greeting.mostRevered', {profession: Persons['ruler-0'].profession})]);
    let closing = getRandomElement([
        t('message.adventure.report.closing.loyalSubject'),
        t('message.adventure.report.closing.humbleServant'),
        t('message.adventure.report.closing.atYourService'),
        t('message.adventure.report.closing.obedientServant'),
        t('message.adventure.report.closing.utmostRespect'),
        t('message.adventure.report.closing.everInYourFavor'),
        t('message.adventure.report.closing.inLoyalService'),
        t('message.adventure.report.closing.devotedFollower'),
        t('message.adventure.report.closing.faithfulSubject')]);

    if (isPersonalJournal) {
        greeting = '';
        closing = t('message.adventure.report.closing.journal', {profession: Persons['ruler-0'].profession});
    }

    let personFoundText = '';
    let foundPersonCount = 0;
    let foundPersonLastId = '';
    for (let index in rewards) {
        const reward = rewards[index];
        if (reward.type === 'person' || reward.type === 'person-undead') {
            foundPersonCount++;
            foundPersonLastId = reward.id;
        }
    }
    let singlePersonGender = 'male';
    const foundPersonArray = adventure.found_person || [""];
    const foundPersonMultipleArray = adventure.found_person_multiple || [""];
    if (foundPersonCount === 1) {
        if (foundPersonLastId.includes('female')) {
            singlePersonGender = 'female';
        }
        personFoundText = "</p><p>" + getRandomElement(foundPersonArray);
        personFoundText = replaceGenderedPlaceholders(personFoundText, singlePersonGender);
        personFoundText = personFoundText.replaceAll('[NAME]', PrefabPersons[foundPersonLastId].name);
        personFoundText = personFoundText.replaceAll('[PROFESSION]', PrefabPersons[foundPersonLastId].profession);
    }
    else if (foundPersonCount > 1)
        personFoundText = "</p><p>" + getRandomElement(foundPersonMultipleArray);


    // "good" adventure text is also used for "critical" wins.
    if (outcome === 'critical')
        outcome = 'good';
    const outcomeTextArray = adventure[outcome] || [""];
    let text = "<p>" + greeting + getRandomElement(outcomeTextArray) + personFoundText + "</p>";
    text = (personIds.length === 1) ? replacePluralPlaceholders(text, 'singular') : replacePluralPlaceholders(text, 'plural');

    // Insert conditional sentences about the writer's state.
    if (reporter) {
        text = createReportStyleByReplacing(text, reporter);
        closing = replaceClosingWithStyle(closing, reporter);
    }

    return {
        heading: t(isPersonalJournal ? 'message.adventure.report.heading.journal' : 'message.adventure.report.heading.report', {name: adventure.currentName}),
        text: text,
        closing: closing,
        reporterId: reporterId ?? null,
        isPersonalJournal: isPersonalJournal,
        imageName: imageName ?? null,
        resultHeadline: resultHeadline
    };
}


/**
 * Ensure that the message queue holds exactly one notification for a pending report.
 */
export function ensureOutcomeNotification (adventureId, {initiallyRead = false} = {}) {
    const adventure = Adventures[adventureId];
    if (!adventure?.outcome || adventure.outcome.claimed) {
        return null;
    }

    const manualRemovalId = ADVENTURE_OUTCOME_MESSAGE_PREFIX + adventureId;
    const existing = window.MessageQueue.findMessageByManualRemovalId(manualRemovalId);
    if (existing) {
        return existing;
    }

    const heading = adventure.outcome.report?.heading ?? t('message.adventure.report.heading.report', {name: adventure.currentName});
    return window.MessageQueue.addMessage(
        decodeGameDataText(heading),
        '',
        null,
        {
            adventureId: adventureId,
            opensUiElement: true,
            initiallyRead: initiallyRead,
            additionalClass: 'adventure-outcome-notification',
            manualRemovalId: manualRemovalId
        });
}


export function removeOutcomeNotification (adventureId) {
    window.MessageQueue.removeMessageManually(ADVENTURE_OUTCOME_MESSAGE_PREFIX + adventureId);
}


/**
 * Runs once after loading: one row per pending outcome, marked read, and no row whose adventure is gone or already claimed.
 * This is what stops a removed mod prefab or a truncated save from leaving a dead claim button behind.
 */
export function rebuildOutcomeNotifications () {
    for (const [adventureId, adventure] of Object.entries(Adventures)) {
        if (!adventure?.outcome || adventure.outcome.claimed) {
            continue;
        }
        ensureOutcomeNotification(adventureId, {initiallyRead: true});
    }

    for (const message of [...window.MessageQueue.messages]) {
        if (!isAdventureOutcomeMessage(message)) {
            continue;
        }
        const adventureId = message.adventureId ??
            String(message.manualRemovalId).slice(ADVENTURE_OUTCOME_MESSAGE_PREFIX.length);
        if (!isOutcomePending(adventureId)) {
            window.MessageQueue.removeMessage(message.id);
        }
    }
}


document.addEventListener('OnGameStartLatest', function () {
    rebuildOutcomeNotifications();
}, {once: true});


/*
 * Claiming is a pure resume operation.
 * Therefore, we can simply call it from different parts of the code without issue (i.e. OnAdventureRequestClaim).
 * This here is needed for the MessageQueue to appear when the adventure finishes.
 */
document.addEventListener('OnAdventureFinished', function (event) {
    // OnAdventureFinished carries `id`, not `adventureId` (see ui-element-adventure-party.js).
    try {
        requestAdventureOutcome(event.detail?.id);
    } catch (error) {
        console.error('Queueing the report of a finished adventure failed; it has no notification and can still be opened from the map.', error);
    }
});


// ===== Private =====


function applyQuestUnlocks (adventure, adventureId, outcomeObj) {
    if (outcomeObj.outcome === 'bad') {
        return;
    }
    if (adventure.onlyUntilSuccess && !RememberSuccessfulAdventures.includes(adventureId)) {
        RememberSuccessfulAdventures.push(adventureId);
    }
    if (adventure.successUnlocksQuest !== "" && !UnlockedAdventures.includes(adventure.successUnlocksQuest)) {
        UnlockedAdventures.push(adventure.successUnlocksQuest);
    }
}


function dispatchOutcomeDecided (adventureId, outcomeObj) {
    const event = new CustomEvent('OnAdventureOutcomeDecided', {
        detail: {id: adventureId, adventureId: adventureId, success: (outcomeObj.outcome !== 'bad')}
    });
    document.dispatchEvent(event);
}


function removeDuplicateRewards (rewards) {
    const allowedDuplicateTypes = ['resource', 'skill'];
    const seenRewards = new Set();
    const filteredRewards = [];

    for (const reward of rewards) {
        // Always allow resource and skill duplicates
        if (allowedDuplicateTypes.includes(reward.type)) {
            filteredRewards.push(reward);
            continue;
        }

        // For all other types, check for duplicates based on type and id (or content if no id)
        const rewardKey = JSON.stringify({
            type: reward.type,
            identifier: reward.id || reward.content || null
        });

        if (!seenRewards.has(rewardKey)) {
            seenRewards.add(rewardKey);
            filteredRewards.push(reward);
        }
    }

    return filteredRewards;
}


function calculateAdventureOutcome (adventure, personIds) {
    let totalSkills = {
        skillBuilder: 0,
        skillForager: 0,
        skillWorker: 0
    };
    personIds.forEach(personId => {
        const person = Persons[personId];
        totalSkills.skillBuilder += person.skillBuilder;
        totalSkills.skillForager += person.skillForager;
        totalSkills.skillWorker += person.skillWorker;
    });

    const requiredSkills = {
        builder: adventure.skillRequirements.skillBuilder,
        forager: adventure.skillRequirements.skillForager,
        worker: adventure.skillRequirements.skillWorker
    }

    const helpfulTraitsInTheTeam = [];
    const helpfulTraits = adventure.helpfulTraits || [];
    for (let index in adventure.assignedPersonIds) {
        const personId = adventure.assignedPersonIds[index];
        for (let traitIndex in Persons[personId].specialTraits) {
            const trait = Persons[personId].specialTraits[traitIndex];
            if (helpfulTraits.includes(trait) && !helpfulTraitsInTheTeam.includes((trait))) {
                helpfulTraitsInTheTeam.push(trait);
            }
        }
    }

    const extraOptionsBonus = (adventure.optionExtraAlbus ? 1 : 0) + (adventure.optionExtraFlorin ? 2 : 0);

    const thresholds = {
        builder: calculateAdventureOutcomeThreshold(totalSkills.skillBuilder, requiredSkills.builder, helpfulTraitsInTheTeam, extraOptionsBonus),
        forager: calculateAdventureOutcomeThreshold(totalSkills.skillForager, requiredSkills.forager, helpfulTraitsInTheTeam, extraOptionsBonus),
        worker: calculateAdventureOutcomeThreshold(totalSkills.skillWorker, requiredSkills.worker, helpfulTraitsInTheTeam, extraOptionsBonus)
    };

    const rolls = {
        builder: rollDice(),
        forager: rollDice(),
        worker: rollDice()
    };

    const results = {
        builderWin: (rolls.builder >= thresholds.builder) ? ((rolls.builder === 20) ? 2 : 1) : 0,
        foragerWin: (rolls.forager >= thresholds.forager) ? ((rolls.forager === 20) ? 2 : 1) : 0,
        workerWin: (rolls.worker >= thresholds.worker) ? ((rolls.worker === 20) ? 2 : 1) : 0
    };

    const winCount = results.builderWin + results.foragerWin + results.workerWin;
    let outcome = "unset";

    switch (winCount) {
        case 0:
            outcome = "bad";
            break;
        case 1:
            outcome = "bad";
            break;
        case 2:
            outcome = "regular";
            break;
        case 3:
            outcome = "good";
            break;
        case 4:
            outcome = "critical";
            break;
        case 5:
            outcome = "critical";
            break;
        case 6:
            outcome = "critical";
            break;
        default:
            console.log('Unknown winCount situation.');
    }

    return {
        totalSkills: totalSkills,
        requiredSkills: requiredSkills,
        thresholds: thresholds,
        rolls: rolls,
        helpfulTraits: helpfulTraits,
        helpfulTraitsInTheTeam: helpfulTraitsInTheTeam,
        extraOptionsBonus: extraOptionsBonus,
        results: results,
        winCount: winCount,
        outcome: outcome
    };
}


export function calculateAdventureOutcomeThreshold (skill, requirement, helpfulTraitsInTheTeam, extraOptionsBonus = 0) {
    // Calculate the threshold as a percentage on a linear scale that fits a D20 dice
    // If the skills equal the requirement the threshold is 10 (50:50 chance).
    // If the skills are double the requirement the threshold is 1 (100% chance).
    if (requirement === 0)
        return 1;
    const factor = skill / requirement / 2;
    let threshold = 20 - Math.round(19 * factor);
    // -1 for each helpful trait
    threshold -= helpfulTraitsInTheTeam.length;
    threshold -= extraOptionsBonus;

    if (threshold < 1) threshold = 1;
    if (threshold > 20) threshold = 20;
    return threshold;
}


function rollDice () { //d20
    return Math.floor(Math.random() * 20) + 1;
}


function getRandomElement (array) {
    return array[Math.floor(Math.random() * array.length)];
}
