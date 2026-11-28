import {GameResetCount, OverworldStructures} from './state.db96310d5d48.js';
import {createRewardDisplay, Reward} from './reward-system.b4a7ee1c5f72.js';
import {TUTORIAL_GREETINGS, decodeGameDataText} from './_game-data.edf2159c5424.js';
import {t} from './i18n.a04ffa4ca42e.js';


// After the first iteration, instead of a tutorial a simple greeting message is displayed

document.addEventListener('OnCreatedNewGame', function(event) {
    if (!event.detail.isReset)
        return;

    const rewards = [
        Reward.resource('money-denar', 10),
        Reward.building('building-bedroom-servants'),
        Reward.building('building-bedroom')
    ];
    // More of a theoretical edge case, but some existing players from old castles
    // could press the reset button on the nexus after claiming the overworld ruins, but before constructing the overworld camp
    if (OverworldStructures['overworld-structure-camp'] === 1)
        rewards.push(Reward.resource('textiles', 3));

    const greeting = TUTORIAL_GREETINGS[(GameResetCount < TUTORIAL_GREETINGS.length) ? GameResetCount : TUTORIAL_GREETINGS.length - 1];
    let greetingContent = `<span class="tutorial-text parchment"><div class="parchment-text">${greeting.text}</div><div class="folds"></div><div class="background"></div></span>`;
    MessageQueue.addMessage(decodeGameDataText(greeting.title), `<img src="images/webp/tutorial-0.webp"><div class="inner-wrap">${greetingContent}</div>` + createRewardDisplay(rewards), 'ClaimRewards', {closeButtonText: t('message.tutorial.alternative.close'), additionalClass: 'blink-until-read wide-message tutorial-message tutorial-message-alternative', rewards: rewards});
});


