import {Persons, PersonSkillMax} from './state.db96310d5d48.js';
import {getRewardPerDepth} from './building-rules-economy.d6949d99d4f3.js';
import {createImage} from './ui-html.deb034b8b25e.js';
import {createRewardDisplay, Reward} from './reward-system.b4a7ee1c5f72.js';
import {Resources, PrefabBuildings} from './_game-data.edf2159c5424.js';
import {t} from './i18n.a04ffa4ca42e.js';


document.addEventListener('OnBuildingConstructionFinish', function(event) {
    if (!event.detail.isNew)
        return;

    if (Math.random() > 0.1)
        return;

    const previousBuildingPrefab = PrefabBuildings[event.detail.building.previousBuildingId];

    if (!previousBuildingPrefab.isRock)
        return;

    /* A construction can finish without a worker, and then there is nobody to
     * credit the extra loot to. */
    const personId = event.detail.previousWorkers?.[0];
    if (!personId)
        return;

    sendMessageForRandomDiggingReward(personId, event.detail.building.buildingOriginY, previousBuildingPrefab);
});


function sendMessageForRandomDiggingReward (personId, depth, previousBuildingPrefab) {

    const person = Persons[personId];
    let rewards = [];

    if (Math.random() > 0.5 || person.skillBuilder >= PersonSkillMax || person.invisibleTags?.includes('canNotLevel')) {
        // Give extra resources
        let resourceKey = previousBuildingPrefab.cost[0].resource;
        let resourceValue = previousBuildingPrefab.cost[0].value;
        if (depth > 20 && resourceKey === 'stone') {
            resourceKey = 'gold-ore';
            resourceValue = Math.ceil(resourceValue / 200 + 1);
        }
        else if (depth > 10 && resourceKey === 'stone') {
            resourceKey = 'silver-ore';
            resourceValue = Math.ceil(resourceValue / 100 + 1);
        }

        rewards.push(Reward.resource(resourceKey, Math.ceil(resourceValue * getRewardPerDepth(depth))));
        const tunnelImg = createImage('images/webp/msg-tunnel.webp', "", "");
        MessageQueue.addMessage(t('message.reward.extraLoot.heading'), t('message.reward.extraLoot.digging.body', {image: tunnelImg, prefabId: personId, name: person.name, resourceName: Resources[resourceKey].name.toLowerCase()}) + createRewardDisplay(rewards), 'ClaimRewards', {closeButtonText: t('ui.general.claim'), rewards: rewards});
    }
    else {
        // Give skill
        rewards.push(Reward.skill('skillBuilder', personId));
        const personImg = createImage(person.imageName, "message-person-portrait image", '', {bgColor: person.bgColor});
        MessageQueue.addMessage(t('message.reward.bonusSkill.heading') , t('message.reward.bonusSkill.digging.body', {prefabId: personId, portrait: personImg, name: person.name}) + createRewardDisplay(rewards), 'ClaimRewards', {closeButtonText: t('ui.general.claim'), rewards: rewards});
    }
}
