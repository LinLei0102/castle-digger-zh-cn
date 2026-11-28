import {Persons, PersonSkillMax} from './state.db96310d5d48.js';
import {createImage} from './ui-html.deb034b8b25e.js';
import {createRewardDisplay, Reward} from './reward-system.1db2161125a4.js';
import {t} from './i18n.8124385e0815.js';


document.addEventListener('OnBuildingConstructionFinish', function(event) {
    if (!event.detail.isNew)
        return;

    if (!event.detail.building)
        return;

    const buildingSize = event.detail.building.width * event.detail.building.height;
    /* A construction can finish without a worker (for example a moved building
     * that already had all of its construction time), and then there is nobody
     * to reward. */
    const personId = event.detail.previousWorkers?.[0];
    if (!personId)
        return;

    sendMessageForRandomConstructionReward(personId, buildingSize);
});


function sendMessageForRandomConstructionReward (personId, buildingSize) {

    const person = Persons[personId];
    let rewards = [];
    const chance = 0.1 + buildingSize / 10;

    if (Math.random() < chance && person.skillBuilder < PersonSkillMax && !person.invisibleTags?.includes('canNotLevel')) {
        // Give skill
        rewards.push(Reward.skill('skillBuilder', personId));
        const personImg = createImage(person.imageName, "message-person-portrait image", '', {bgColor: person.bgColor});
        MessageQueue.addMessage(t('message.reward.bonusSkill.heading') , t('message.reward.bonusSkill.constructing.body', {prefabId: personId, portrait: personImg, name: person.name}) + createRewardDisplay(rewards), 'ClaimRewards', {closeButtonText: t('ui.general.claim'), rewards: rewards});
    }
}
