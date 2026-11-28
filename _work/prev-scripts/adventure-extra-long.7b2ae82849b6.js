import {Adventures, Persons, UnlockedFeatures} from './state.db96310d5d48.js';
import {resourceIcon} from './ui-html.deb034b8b25e.js';
import {PrefabAdventures, Resources} from './_game-data.edf2159c5424.js';
import {t} from './i18n.8124385e0815.js';


function updateOptionTooltip(adventure, adventureId) {
    if (!adventure || !adventureId)
        return;
    if (adventure.disallowedAdventureOptions?.['extra-long'])
        return;
    const defaultTimeInMinutes = Math.round(PrefabAdventures[adventureId].duration / 60);
    const label = document.querySelector('.adventure-modal .label-adv-option-extra-long');
    if (label)
        label.dataset.tooltip = t('game.adventure.long.tooltip', {minutes: defaultTimeInMinutes, longMinutes: defaultTimeInMinutes * 4});
}

import {createRewardDisplay, Reward} from './reward-system.1db2161125a4.js';

document.addEventListener('OnAdventureOptionChanged', function(event) {
    if (event.detail.extraOptionChange !== 'long')
        return;

    const adventure = event.detail.adventure;
    const adventureId = event.detail.adventureId;
    if (adventure.type === 'minor')
        return;

    if (!UnlockedFeatures.includes('adventure-extra-long')) {
        adventure.optionExtraLong = false;
    }

    if (adventure.optionExtraLong)
        adventure.duration = PrefabAdventures[adventureId].duration * 4;
    else
        adventure.duration = PrefabAdventures[adventureId].duration;
});


document.addEventListener('OnAdventureModalUpdated', function(event) {
    const adventure = Adventures[event.detail.adventureId];
    if (!adventure)
        return;
    if (adventure.type === 'minor')
        return;
    if (!UnlockedFeatures.includes('adventure-extra-long')) {
        setNotUnlockedTooltip(adventure);
        return;
    }
    updateOptionTooltip(adventure, event.detail.adventureId);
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

function setNotUnlockedTooltip(adventure) {
    if (!adventure)
        return;
    if (adventure.disallowedAdventureOptions?.['extra-long'])
        return;
    const label = document.querySelector('.adventure-modal .label-adv-option-extra-long');
    if (label) {
        label.dataset.tooltip = t('game.adventure.long.lockedTooltip', {icon: resourceIcon(Resources.bedsUsage, 10, false)});
        label.classList.add('locked');
    }
}

document.addEventListener('OnNewPersonAdded', checkOnPersonAdded);
function checkOnPersonAdded () {
    if (checkIfFeatureShouldUnlock()) {
        document.removeEventListener('OnNewPersonAdded', checkOnPersonAdded);
        for (let index in Adventures) {
            const adventure = Adventures[index];
            if (adventure.type === 'minor')
                continue;
            const modal = document.querySelector('.adventure-modal .label-adv-option-extra-long');
            if (modal)
                modal.classList.remove('locked');
            if (adventure.state !== 'completed')
                updateOptionTooltip(adventure, index);
        }
    }
}

function checkIfFeatureShouldUnlock() {
    if (UnlockedFeatures.includes('adventure-extra-long')){
        return true;
    }
    const personIds = Object.keys(Persons).filter(id =>
        Persons[id].assignment !== 'pending'
        && Persons[id].assignment !== 'removed'
    );
    if (personIds.length >= 10) {
        const somePerson = Persons[personIds[9]];
        const rewards = [Reward.text(t('message.adventure.long.unlockedReward'))];
        const salutation = Persons['ruler-0'].profession === 'King'
            ? ' ' + t('ui.general.lord')
            : (Persons['ruler-0'].profession === 'Lady' ? ' ' + t('ui.general.queen') : '');
        MessageQueue.addMessage(t('message.from', {name: somePerson.name}), t('message.adventure.long.body', {salutation: salutation}) + createRewardDisplay(rewards), 'ClaimRewards', {closeButtonText: t('message.adventure.long.close', {profession: Persons['ruler-0'].profession}), rewards: rewards});
        UnlockedFeatures.push('adventure-extra-long');
        return true;
    }
    return false;
}
