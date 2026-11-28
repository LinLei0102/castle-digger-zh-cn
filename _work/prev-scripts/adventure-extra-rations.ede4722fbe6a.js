import {Adventures, CurrentResources, Persons, UnlockedFeatures} from './state.db96310d5d48.js';
import {resourceIcon} from './ui-html.deb034b8b25e.js';
import {addResource, removeResource} from './resource-system.877ce7ae0dc5.js';
import {createRewardDisplay, Reward} from './reward-system.1db2161125a4.js';
import {Resources, PrefabAdventures} from './_game-data.edf2159c5424.js';
import {t} from './i18n.8124385e0815.js';


document.addEventListener('OnAdventureModalOpened', function(event) {
    const adventure = Adventures[event.detail.adventureId];
    if (!adventure)
        return;
    if (adventure.type === 'minor')
        return;
    if (!adventure.optionExtraRations)
        return;
    convertRationsToTimeProgress(adventure, event.detail.adventureId);
});
document.addEventListener('OnAdventureUnstaged', function(event) {
    const adventure = Adventures[event.detail.adventureId];
    if (!adventure)
        return;
    if (adventure.type === 'minor')
        return;
    if (!adventure.optionExtraRations)
        return;
    refundRations(adventure);
});
document.addEventListener('OnAdventureStaged', function(event) {
    const adventure = Adventures[event.detail.adventureId];
    if (!adventure)
        return;
    if (adventure.type === 'minor')
        return;
    if (!adventure.optionExtraRations)
        return;
    if (adventure.investedRations)
        refundRations(adventure);
    convertRationsToTimeProgress(adventure, event.detail.adventureId);
});


function getRationNeed (adventure, adventureId) {
    const rationNeed = Math.ceil(PrefabAdventures[adventureId].duration / 300) * adventure.requiredPersons;
    let availableRations;

    if (rationNeed < CurrentResources['travel-rations'])
        availableRations = rationNeed;
    else
        availableRations = CurrentResources['travel-rations'];

    return [availableRations, rationNeed];
}

document.addEventListener('OnAdventureOptionChanged', function(event) {
    if (event.detail.extraOptionChange !== 'rations')
        return;

    const adventure = event.detail.adventure;
    const adventureId = event.detail.adventureId;
    if (!UnlockedFeatures.includes('adventure-extra-rations'))
        adventure.optionExtraRations = false;

    convertRationsToTimeProgress(adventure, adventureId);
});

function convertRationsToTimeProgress(adventure, adventureId) {
    if (!adventure.investedRations)
        adventure.investedRations = 0;
    if (adventure.optionExtraRations) {
        const requiredPersons = Number.isFinite(adventure.requiredPersons) && adventure.requiredPersons > 0 ? adventure.requiredPersons : 1;
        const rationResult = getRationNeed(adventure, adventureId);
        const availableRations = Number.isFinite(rationResult?.[0]) ? rationResult[0] : 0;
        const rationNeed = Number.isFinite(rationResult?.[1]) ? rationResult[1] : 0;

        if (availableRations !== 0 && adventure.investedRations < rationNeed) {
            const additionalRations = Math.max(availableRations - adventure.investedRations, 0);
            if (additionalRations > 0) {
                const timeGain = additionalRations * 300 / 2 / requiredPersons;
                const baseDuration = PrefabAdventures[adventureId].duration;
                const cap = Math.floor(baseDuration / 2);
                adventure.timeProgress = Math.min(adventure.timeProgress + timeGain, cap);
                adventure.investedRations += additionalRations;
                removeResource('travel-rations', additionalRations);
            }
        }
        else if (availableRations === 0 && adventure.investedRations === 0) {
            adventure.optionExtraRations = false;
        }
    }
    else {
        refundRations(adventure);
        adventure.timeProgress = 0;
    }
}

function refundRations(adventure) {
    addResource('travel-rations', adventure.investedRations);
    adventure.investedRations = 0;
}

function updateOptionTooltip(adventure, adventureId) {
    if (!adventure || !adventureId)
        return;
    if (adventure.disallowedAdventureOptions?.['extra-rations'])
        return;
    const [availableRations, rationNeed] = getRationNeed(adventure, adventureId);
    const label = document.querySelector('.adventure-modal .label-adv-option-extra-rations');
    if (label)
        label.dataset.tooltip = t('game.adventure.rations.tooltip', {count: Math.max(availableRations, adventure.investedRations), need: rationNeed});
}

function setNotUnlockedTooltip(adventure) {
    if (!adventure)
        return;
    if (adventure.disallowedAdventureOptions?.['extra-rations'])
        return;
    const label = document.querySelector('.adventure-modal .label-adv-option-extra-rations');
    if (label) {
        label.dataset.tooltip = t('game.adventure.rations.lockedTooltip', {icon: resourceIcon(Resources['travel-rations'], 1, false)});
        label.classList.add('locked');
    }
}

document.addEventListener('OnAdventureModalUpdated', function(event) {
    if (!UnlockedFeatures.includes('adventure-extra-rations')) {
        setNotUnlockedTooltip(Adventures[event.detail.adventureId]);
        return;
    }
    updateOptionTooltip(Adventures[event.detail.adventureId], event.detail.adventureId);
});

document.addEventListener('OnGameStartLate', function() {
    const featureShouldUnlock = checkIfFeatureShouldUnlock();
    for (let index in Adventures) {
        const adventure = Adventures[index];
        if (adventure.type === 'minor')
            continue;
        if (!featureShouldUnlock) {
            setNotUnlockedTooltip(adventure);
            continue;
        }
        if (adventure.state !== 'completed')
            updateOptionTooltip(adventure, index);
    }
}, { once: true });

document.addEventListener('OnResourceChanged', function (event) {
    if (event.detail.resourceId !== 'travel-rations')
        return;

    if (!checkIfFeatureShouldUnlock())
        return;

    // Skip calculation if there are surely more than enough rations...
    if (CurrentResources['travel-rations'] > 1000)
        return;

    for (let index in Adventures) {
        const adventure = Adventures[index];
        if (adventure.state === 'staged')
            updateOptionTooltip(adventure, index);
    }
});



document.addEventListener('OnResourceChanged', checkOnResourceChange);
function checkOnResourceChange (event) {
    if (event.detail.resourceId !== 'travel-rations')
        return;

    if (checkIfFeatureShouldUnlock()) {
        document.removeEventListener('OnResourceChanged', checkOnResourceChange);
        for (let index in Adventures) {
            const adventure = Adventures[index];
            if (!adventure)
                continue;
            const modal = document.querySelector('.adventure-modal .label-adv-option-extra-rations');
            if (modal)
                modal.classList.remove('locked');
            if (adventure.state !== 'completed')
                updateOptionTooltip(adventure, index);
        }
    }
}

function checkIfFeatureShouldUnlock() {
    if (UnlockedFeatures.includes(`adventure-extra-rations`)){
        return true;
    }
    const personIds = Object.keys(Persons).filter(id =>
        Persons[id].assignment !== 'pending'
        && Persons[id].assignment !== 'removed'
    );
    if (CurrentResources['travel-rations'] >= 1 && personIds.length > 5) {
        const somePerson = Persons[personIds[4]];
        const rewards = [Reward.text(t('message.adventure.rations.unlockedReward'))];
        const salutation = Persons['ruler-0'].profession === 'King'
            ? ' ' + t('ui.general.lord')
            : (Persons['ruler-0'].profession === 'Lady' ? ' ' + t('ui.general.queen') : '');
        MessageQueue.addMessage(t('message.from', {name: somePerson.name}), t('message.adventure.rations.body', {salutation: salutation}) + createRewardDisplay(rewards), 'ClaimRewards', {closeButtonText: t('message.adventure.rations.close'), rewards: rewards});
        UnlockedFeatures.push(`adventure-extra-rations`);
        return true;
    }
    return false;
}
