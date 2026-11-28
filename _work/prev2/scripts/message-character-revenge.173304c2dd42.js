import {Persons} from './state.db96310d5d48.js';
import {createImage} from './ui-html.deb034b8b25e.js';
import {createRewardDisplay, Reward} from './reward-system.b4a7ee1c5f72.js';
import {t} from './i18n.a04ffa4ca42e.js';


function developerRevenge(event) {
    if (event.detail.personId === 'male-100') {
        let rewards = [];
        rewards.push(Reward.buff('ruler-0', 'wounded-x', t('message.revenge.slap1')));
        rewards.push(Reward.buff('ruler-0', 'wounded-x', t('message.revenge.slap2')));
        rewards.push(Reward.buff('ruler-0', 'wounded-x', t('message.revenge.slap3')));

        const devPerson = Persons['male-100'];
        const personImg = createImage(devPerson.imageName, "message-person-portrait", '', {bgColor: devPerson.bgColor});

        MessageQueue.addMessage(
            t('message.revenge.heading'),
            `<figure class="person-ui-token" data-tooltip-keys="@person" data-prefab-id="${devPerson.prefabId}">${personImg}<figcaption>${devPerson.name}</figcaption></figure>` +
            t('message.revenge.body') + createRewardDisplay(rewards),
            'ClaimRewards',
            { closeButtonText: t('message.revenge.close'), rewards: rewards} ,
        );
    }
}


document.addEventListener('OnSoldSubjectIntoSlavery', developerRevenge);
document.addEventListener('OnPersonRequestBanish', developerRevenge);
