import {Buildings, Persons, PersonSkillMax} from './state.db96310d5d48.js';
import {createImage} from './ui-html.deb034b8b25e.js';
import {createRewardDisplay, Reward} from './reward-system.1db2161125a4.js';
import {t} from './i18n.8124385e0815.js';


/*
This gives random working skill and some bonus loot.
However, we do not want to grant this chance on every producer, because that could get too spammy.
Instead, grant this on a timer.
 */

let counter = 0;
document.addEventListener('OnTick', function() {
    if (Math.random() > 0.5)
        counter++;

    if (counter > 300) {
        counter = 0;
        rewardRandomWorker();
    }
});

document.addEventListener('OnTickFastForward', function (e) {
    if (e.detail.seconds > 3600 && Math.random() > 0.75)
        rewardRandomWorker(true);

    if (e.detail.seconds > 7200 && Math.random() > 0.5)
        rewardRandomWorker(true);

    if (e.detail.seconds > 43200 && Math.random() > 0.5)
        rewardRandomWorker(true);

    if (e.detail.seconds > 86400 && Math.random() > 0.5)
        rewardRandomWorker(true);
});

function rewardRandomWorker(fastForward = false) {
    const buildingsArray = Object.values(Buildings).filter(
        building => building.special?.production && building.assignedWorkers.length > 0
    );
    if (buildingsArray.length === 0)
        return;
    const randomBuilding = buildingsArray[Math.floor(Math.random() * buildingsArray.length)];
    const randomWorkerId = randomBuilding.assignedWorkers[
        Math.floor(Math.random() * randomBuilding.assignedWorkers.length)
        ];

    sendMessageForRandomWorkingReward(randomWorkerId, randomBuilding, fastForward);
}


function sendMessageForRandomWorkingReward (personId, building, fastForward = false) {

    const person = Persons[personId];
    let rewards = [];

    if (building?.special?.production?.[building.selectedRecipe]?.progress === undefined)
        return;

    if (building.special.production[building.selectedRecipe].progress === 0 && !fastForward)
        return;

    // Determine which skill would be gained for collector buildings
    const isCollectorBuilding = building.special.collector;
    const wouldGainForager = isCollectorBuilding && Math.random() > 0.5;
    const relevantSkill = wouldGainForager ? person.skillForager : person.skillWorker;

    if (Math.random() > 0.5 || relevantSkill >= PersonSkillMax || person.invisibleTags?.includes('canNotLevel')) {
        // Give extra resources
        let resourceKey = building.special.production[building.selectedRecipe].resource;
        let resourceValue = building.special.production[building.selectedRecipe].value;

        // Gaining 1 single denar does not feel like enough of a reward
        if (resourceKey === 'money-denar')
            resourceValue = 3 + Math.ceil(Math.random() * 3);

        rewards.push(Reward.resource(resourceKey, Math.ceil(resourceValue / 2 * (1 + person.skillWorker / 10))));
        const buildingImg = createImage(building.imageName, "message-building-image", "");
        MessageQueue.addMessage(t('message.reward.extraLoot.heading'), t('message.reward.extraLoot.working.body', {image: buildingImg, prefabId: personId, name: person.name, coords: `${building.buildingOriginX},${building.buildingOriginY}`, buildingPrefabId: building.prefabId, buildingName: building.name}) + createRewardDisplay(rewards), 'ClaimRewards', {closeButtonText: t('ui.general.claim'), rewards: rewards});
    }
    else {
        const skillId = wouldGainForager ? 'skillForager' : 'skillWorker';

        rewards.push(Reward.skill(skillId, personId));
        const personImg = createImage(person.imageName, "message-person-portrait", '', {bgColor: person.bgColor});
        MessageQueue.addMessage(t('message.reward.bonusSkill.heading') , t('message.reward.bonusSkill.working.body', {prefabId: personId, portrait: personImg, name: person.name, coords: `${building.buildingOriginX},${building.buildingOriginY}`, buildingPrefabId: building.prefabId, buildingName: building.name}) + createRewardDisplay(rewards), 'ClaimRewards', {closeButtonText: t('ui.general.claim'), rewards: rewards});
    }
}