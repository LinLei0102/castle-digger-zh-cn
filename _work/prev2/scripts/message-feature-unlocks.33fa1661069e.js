import {UnlockedFeatures, UnlockedRegions} from './state.db96310d5d48.js';
import {createRewardDisplay, Reward} from './reward-system.b4a7ee1c5f72.js';
import {createImage} from './ui-html.deb034b8b25e.js';
import {MOVE_TOOL_FEATURE_ID, refreshMoveToolAvailability} from './move-tool.599fd8bf570c.js';
import {t} from './i18n.a04ffa4ca42e.js';


/* UnlockedRegions always contains region-castle, so the five world regions
 * from the region-unlock quests bring the list to six entries. */
const REQUIRED_UNLOCKED_REGION_COUNT = 6;

function allRegionQuestsUnlocked() {
    return UnlockedRegions.length >= REQUIRED_UNLOCKED_REGION_COUNT;
}

function unlockMoveTool() {
    if (UnlockedFeatures.includes(MOVE_TOOL_FEATURE_ID))
        return;

    if (!allRegionQuestsUnlocked())
        return;

    UnlockedFeatures.push(MOVE_TOOL_FEATURE_ID);
    document.dispatchEvent(new CustomEvent('OnNewUnlockedFeature', {detail: {featureId: MOVE_TOOL_FEATURE_ID}}));
    refreshMoveToolAvailability();

    const rewards = [Reward.text(t('message.featureUnlock.moveTool.reward'))];
    const sparrowImage = createImage('images/webp/msg-sparrow.webp', 'message-feature-sparrow', `alt="${t('message.featureUnlock.sparrow.alt')}"`);
    MessageQueue.addMessage(
        t('message.featureUnlock.letter.heading'),
        sparrowImage +
        t('message.featureUnlock.letter.body', {rewards: createRewardDisplay(rewards)}),
        'ClaimRewards',
        {closeButtonText: t('message.featureUnlock.letter.close'), rewards: rewards}
    );
}

document.addEventListener('OnAdventureRegionReveal', unlockMoveTool);
document.addEventListener('OnGameStart', unlockMoveTool);
