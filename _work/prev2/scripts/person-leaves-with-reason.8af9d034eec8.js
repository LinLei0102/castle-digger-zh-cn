import {Adventures, Persons, UnlockedFeatures} from './state.db96310d5d48.js';
import {createImage} from './ui-html.deb034b8b25e.js';
import {replaceGenderedPlaceholders} from './text-manufactory.2ad4f3954287.js';
import {trySetPersonAssignment} from './person-assignment.7eb258fc9a93.js';
import {turnPersonIntoThrall} from './person-system.f4ea6dae0347.js';
import {t} from './i18n.a04ffa4ca42e.js';


let personJustLeftCooldown = 0;

document.addEventListener('OnTick', function() {
    if (personJustLeftCooldown > 0)
        personJustLeftCooldown--;
});

const underpaidMsg = () => [
    t('message.person.leaves.underpaid.1'),
    t('message.person.leaves.underpaid.2'),
    t('message.person.leaves.underpaid.3'),
    t('message.person.leaves.underpaid.4'),
    t('message.person.leaves.underpaid.5'),
    t('message.person.leaves.underpaid.6')
];

const hungryMsg = () => [
    t('message.person.leaves.hungry.1'),
    t('message.person.leaves.hungry.2'),
    t('message.person.leaves.hungry.3'),
    t('message.person.leaves.hungry.4'),
    t('message.person.leaves.hungry.5'),
    t('message.person.leaves.hungry.6')
];

const slaveryIsBadMsg = () => [
    t('message.person.leaves.slavery.1'),
    t('message.person.leaves.slavery.2'),
    t('message.person.leaves.slavery.3'),
    t('message.person.leaves.slavery.4'),
    t('message.person.leaves.slavery.5'),
    t('message.person.leaves.slavery.6')
];

document.addEventListener('OnPersonBuffed', function(event) {
    // People leaving because of a buff has a cooldown
    if (personJustLeftCooldown > 0)
        return;

    if (event.detail.buffName === 'underpaid' && event.detail.person.invisibleTags?.includes('willLeaveIfUnderpaid') && Math.random() > 0.75) {
        personLeaves(event.detail.person, underpaidMsg()[Math.floor(Math.random() * underpaidMsg().length)], 'underpaid');
    }

    if (event.detail.buffName === 'food-deficiency-5' && event.detail.person.invisibleTags?.includes('willLeaveIfHungry') && Math.random() > 0.75) {
        personLeaves(event.detail.person, hungryMsg()[Math.floor(Math.random() * hungryMsg().length)], 'hungry');
    }
});

document.addEventListener('OnSoldSubjectIntoSlavery', function() {
    // People leaving because of moral reasons ignores the cooldown

    Object.values(Persons).forEach(person => {
        if (person.invisibleTags?.includes('willLeaveIfSubjectSoldIntoSlavery') && Math.random() > 0.5) {
            personLeaves(person, slaveryIsBadMsg()[Math.floor(Math.random() * slaveryIsBadMsg().length)], 'loss of trust');
        }
    });
});

// An adventurer whose report has not been claimed cannot be removed.
// Replay the departure when the report is claimed.
const deferredDepartures = new Map();

function personLeaves(person, msg, reason) {
    if (person.assignment === 'removed' || person.assignment === 'pending')
        return;

    if (person.specialTraits.includes('Undead'))
        return;

    // Imprisoned people are locked up and cannot slip away.
    if (person.buffs?.includes('imprisoned'))
        return;

    // With the fleeing-imprisonment-chance upgrade, half of the people who try to flee are caught and imprisoned instead.
    if (UnlockedFeatures.includes('fleeing-imprisonment-chance') && Math.random() < 0.5) {
        imprisonInsteadOfLeaving(person, reason);
        return;
    }

    if (!trySetPersonAssignment(person.prefabId, 'removed')) {
        const adventure = Adventures[person.assignment];
        if (adventure?.state === 'completed' && !adventure.outcome?.claimed) {
            console.log(person.name + ' is still awaiting the report; the departure is deferred.');
            deferredDepartures.set(person.prefabId, {msg: msg, reason: reason});
        }
        return;
    }

    deferredDepartures.delete(person.prefabId);
    personJustLeftCooldown = 900;

    msg = msg.replace('[NAME]', '<em>' + person.name + '</em>')
    let gender = person.prefabId.includes('female') ? 'female' : 'male';
    msg = replaceGenderedPlaceholders(msg, gender);
    const personImg = createImage(person.imageName, "message-person-portrait", '', {bgColor: person.bgColor});
    const reasonText = reason === 'underpaid'
        ? t('message.person.leaves.reason.underpaid')
        : (reason === 'hungry' ? t('message.person.leaves.reason.hungry') : t('message.person.leaves.reason.lossOfTrust'));
    MessageQueue.addMessage(t('message.person.leaves.heading', {name: person.name, reason: reasonText}), `<figure class="person-ui-token" data-tooltip-keys="@person" data-prefab-id="${person.prefabId}">${personImg}</figure><br/> ${msg}`, 'RemoveThisMessage', {
        closeButtonText: t('message.close.soBeIt')
    });
}

document.addEventListener('OnAdventureClaimed', function () {
    for (const [personId, deferred] of Array.from(deferredDepartures)) {
        deferredDepartures.delete(personId);
        if (Persons[personId])
            personLeaves(Persons[personId], deferred.msg, deferred.reason);
    }
});

function imprisonInsteadOfLeaving(person, reason) {
    personJustLeftCooldown = 900;
    turnPersonIntoThrall(person.prefabId);

    const personImg = createImage(person.imageName, "message-person-portrait", '', {bgColor: person.bgColor});
    const reasonText = reason === 'underpaid'
        ? t('message.person.leaves.reason.underpaid')
        : (reason === 'hungry' ? t('message.person.leaves.reason.hungry') : t('message.person.leaves.reason.lossOfTrust'));
    const portrait = `<figure class="person-ui-token" data-tooltip-keys="@person" data-prefab-id="${person.prefabId}">${personImg}</figure>`;
    MessageQueue.addMessage(t('message.person.imprisoned.heading', {name: person.name}), t('message.person.imprisoned.body', {portrait: portrait, name: person.name, reason: reasonText}), 'RemoveThisMessage', {
        closeButtonText: t('message.close.soBeIt')
    });
}
