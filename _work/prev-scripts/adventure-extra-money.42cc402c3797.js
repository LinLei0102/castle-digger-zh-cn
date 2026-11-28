import {Adventures, CurrentResources, Persons, UnlockedFeatures} from './state.db96310d5d48.js';
import {resourceIcon} from './ui-html.deb034b8b25e.js';
import {addResource, isThereEnoughMoney, removeResource} from './resource-system.877ce7ae0dc5.js';
import {createRewardDisplay, Reward} from './reward-system.1db2161125a4.js';
import {Resources} from './_game-data.edf2159c5424.js';
import {t} from './i18n.8124385e0815.js';


const UNLOCK_ALBUS_THRESHOLD = 10; //in florin (albus feature is unlocked by having 10 florin)
const UNLOCK_FLORIN_THRESHOLD = 100; //in florin

document.addEventListener('OnAdventureOptionChanged', function(event) {
    if (event.detail.extraOptionChange !== 'albus' && event.detail.extraOptionChange !== 'florin')
        return;

    const { adventure, extraOptionChange: option } = event.detail;
    if (adventure.type === 'minor')
        return;
    const isEnabled = adventure[`optionExtra${option.charAt(0).toUpperCase()}${option.slice(1)}`];
    const cost = adventure.requiredPersons;
    const resourceType = `money-${option}`;

    if (!UnlockedFeatures.includes(`adventure-extra-${option}`)) {
        disableCheckbox(adventure, option);
        return;
    }

    if (isEnabled) {
        const moneyCheck = (option === 'albus') ? [0, cost, 0] : [cost, 0, 0];
        if (isThereEnoughMoney(...moneyCheck)) {
            removeResource(resourceType, cost);
        } else {
            disableCheckbox(adventure, option);
        }
    } else {
        addResource(resourceType, cost);
    }
});


document.addEventListener('OnAdventureUnstaged', function(event) {
    const adventure = Adventures[event.detail.adventureId];
    if (adventure.type === 'minor')
        return;
    if (adventure.optionExtraAlbus)
        addResource('money-albus', adventure.requiredPersons);
    if (adventure.optionExtraFlorin)
        addResource('money-florin', adventure.requiredPersons);
});

function disableCheckbox(adventure, option) {
    if (option === 'albus')
        adventure.optionExtraAlbus = false;
    if (option === 'florin')
        adventure.optionExtraFlorin = false;
}


function updateOptionTooltip(adventure, option) {
    if (!adventure)
        return;
    if (adventure.disallowedAdventureOptions?.[`extra-${option}`])
        return;
    const label = document.querySelector(`.adventure-modal .label-adv-option-extra-${option}`);
    if (!label)
        return;

    const coin = Resources[`money-${option}`].name;
    label.dataset.tooltip = t('game.adventure.money.tooltip', {count: adventure.requiredPersons, coin: coin});
}

document.addEventListener('OnAdventureModalUpdated', function(event) {
    if (!UnlockedFeatures.includes('adventure-extra-florin'))
        setNotUnlockedTooltip(Adventures[event.detail.adventureId], 'florin');
    else
        updateOptionTooltip(Adventures[event.detail.adventureId], 'florin');

    if (!UnlockedFeatures.includes('adventure-extra-albus'))
        setNotUnlockedTooltip(Adventures[event.detail.adventureId], 'albus');
    else
        updateOptionTooltip(Adventures[event.detail.adventureId], 'albus');
});

document.addEventListener('OnGameStartLate', function() {
    for (let index in Adventures) {
        const adventure = Adventures[index];
        if (adventure.type === 'minor')
            continue;

        if (!checkIfFeatureShouldUnlock('florin')) {
            setNotUnlockedTooltip(adventure, 'florin');
        }
        else if (adventure.state !== 'completed') {
            updateOptionTooltip(adventure, 'florin');
        }

        if (!checkIfFeatureShouldUnlock('albus')) {
            setNotUnlockedTooltip(adventure, 'albus');
        }
        else if (adventure.state !== 'completed') {
            updateOptionTooltip(adventure, 'albus');
        }
    }
}, { once: true });



function setNotUnlockedTooltip(adventure, option) {
    if (!adventure)
        return;
    if (adventure.disallowedAdventureOptions?.[`extra-${option}`])
        return;
    const label = document.querySelector(`.adventure-modal .label-adv-option-extra-${option}`);
    if (label) {
        label.dataset.tooltip = t('game.adventure.money.lockedTooltip', {icon: resourceIcon(Resources['money-florin'], (option === 'albus') ? UNLOCK_ALBUS_THRESHOLD : UNLOCK_FLORIN_THRESHOLD, false)});
        label.classList.add('locked');
    }
}

document.addEventListener('OnResourceChanged', checkOnResourceChange);
function checkOnResourceChange (event) {
    if (event.detail.resourceId !== 'money-florin')
        return;

    if (checkIfFeatureShouldUnlock('albus')) {
        for (let index in Adventures) {
            const adventure = Adventures[index];
            if (!adventure)
                continue;
            if (adventure.type === 'minor')
                continue;
            const modal = document.querySelector('.adventure-modal .label-adv-option-extra-albus');
            if (modal)
                modal.classList.remove('locked');
            if (adventure.state !== 'completed')
                updateOptionTooltip(adventure, 'albus');
        }
    }
    if (checkIfFeatureShouldUnlock('florin')) {
        document.removeEventListener('OnResourceChanged', checkOnResourceChange);
        for (let index in Adventures) {
            const adventure = Adventures[index];
            if (!adventure)
                continue;
            const modal = document.querySelector('.adventure-modal .label-adv-option-extra-florin');
            if (modal)
                modal.classList.remove('locked');
            if (adventure.state !== 'completed')
                updateOptionTooltip(adventure, 'florin');
        }
    }
}

function checkIfFeatureShouldUnlock(option) {
    if (UnlockedFeatures.includes(`adventure-extra-${option}`)){
        return true;
    }
    if (CurrentResources['money-florin'] >= Number((option === 'albus') ? UNLOCK_ALBUS_THRESHOLD : UNLOCK_FLORIN_THRESHOLD)) {
        let heading = t('message.adventure.money.albus.heading');
        let rewards = [Reward.text(t('message.adventure.money.albus.reward'))];
        if (option === 'florin') {
            heading = t('message.adventure.money.florin.heading');
            rewards = [Reward.text(t('message.adventure.money.florin.reward'))];
        }
        MessageQueue.addMessage(heading, t('message.adventure.money.body', {profession: Persons['ruler-0'].profession}) + createRewardDisplay(rewards), 'ClaimRewards', {closeButtonText: t('message.adventure.money.close'), rewards: rewards});
        UnlockedFeatures.push(`adventure-extra-${option}`);
        return true;
    }
    return false;
}
