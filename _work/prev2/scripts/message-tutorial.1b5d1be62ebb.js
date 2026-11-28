import {Buildings, CurrentTutorialStage, InventoryItems, Persons, setState} from './state.db96310d5d48.js';
import {isThereEnoughMoney} from './resource-system.877ce7ae0dc5.js';
import {createRewardDisplay, Reward} from './reward-system.b4a7ee1c5f72.js';
import {t} from './i18n.a04ffa4ca42e.js';


const messageTutorial = [];
messageTutorial[0] = {text: 'message.tutorial.stage0.text',
    image: "images/webp/tutorial-0.webp",
    objective: ['message.tutorial.stage0.objective0'],
    optional: [],
    hint: [],
    objectiveProgress: new Set()};

messageTutorial[1] = {text: 'message.tutorial.stage1.text',
    image: "images/webp/tutorial-1.webp",
    objective: ['message.tutorial.stage1.objective0'],
    optional: ['message.tutorial.stage1.optional0'],
    hint: [],
    objectiveProgress: new Set()};

messageTutorial[2] = {text: 'message.tutorial.stage2.text',
    image: "images/webp/tutorial-2.webp",
    objective: ['message.tutorial.stage2.objective0'],
    optional: [],
    hint: [],
    objectiveProgress: new Set()};

messageTutorial[3] = {text: 'message.tutorial.stage3.text',
    image: "images/webp/tutorial-3.webp",
    objective: ['message.tutorial.stage3.objective0', 'message.tutorial.stage3.objective1'],
    optional: [],
    hint: [],
    objectiveProgress: new Set()};

messageTutorial[4] = {text: 'message.tutorial.stage4.text',
    image: "images/webp/tutorial-4.webp",
    objective: ['message.tutorial.stage4.objective0'],
    optional: [],
    hint: ['message.tutorial.stage4.hint0'],
    objectiveProgress: new Set()};

messageTutorial[5] = {text: 'message.tutorial.stage5.text',
    image: "images/webp/tutorial-5.webp",
    objective: ['message.tutorial.stage5.objective0'],
    optional: ['message.tutorial.stage5.optional0', 'message.tutorial.stage5.optional1', 'message.tutorial.stage5.optional2'],
    hint: ['message.tutorial.stage5.hint0'],
    objectiveProgress: new Set()};


let isInitialized = false;
export function initializeTutorial() {
    if (isInitialized)
        return;
    isInitialized = true;
    checkObjectiveProgress(CurrentTutorialStage);
    updateTutorialMessage();
}

function translateTutorialEntry(entry) {
    return entry.startsWith('<s>') ? entry : t(entry);
}

function updateTutorialMessage() {
    if (!messageTutorial[CurrentTutorialStage]) {
        MessageQueue.removeMessageManually('tutorial');
        // The tutorial was finished.
        return;
    }


    let tutorialInnerHTML = `<span class="tutorial-text parchment"><div class="parchment-text">${t(messageTutorial[CurrentTutorialStage].text)}</div><div class="folds"></div><div class="background"></div></span>`;
    tutorialInnerHTML += "<ul>";
    let i;
    for (i = 0; i < messageTutorial[CurrentTutorialStage].objective.length; i++) {
        tutorialInnerHTML += t('message.tutorial.objective', {text: translateTutorialEntry(messageTutorial[CurrentTutorialStage].objective[i])});
    }
    for (i = 0; i < messageTutorial[CurrentTutorialStage].optional.length; i++) {
        tutorialInnerHTML += t('message.tutorial.optional', {text: translateTutorialEntry(messageTutorial[CurrentTutorialStage].optional[i])});
    }
    tutorialInnerHTML += "</ul>";
    for (i = 0; i < messageTutorial[CurrentTutorialStage].hint.length; i++) {
        tutorialInnerHTML += t('message.tutorial.hint', {text: translateTutorialEntry(messageTutorial[CurrentTutorialStage].hint[i])});
    }

    if (CurrentTutorialStage === messageTutorial.length)
        MessageQueue.removeMessageManually('tutorial');
    MessageQueue.addMessage(t('message.tutorial.heading', {current: CurrentTutorialStage + 1, total: messageTutorial.length}), `<img src="${messageTutorial[CurrentTutorialStage].image}"><div class="inner-wrap">${tutorialInnerHTML}</div>`, '', {closeButtonText: t('ui.general.understood'), manualRemovalId: 'tutorial', additionalClass: 'blink-until-read wide-message tutorial-message'});
}

let currentTutorialCheck = function () {
    console.error("No tutorial check defined.")
};
let thankfulServantsReward = false;
let finalCongratulation = false;
function checkObjectiveProgress (tutorialStage) {
    switch (tutorialStage) {
        case 0:
            currentTutorialCheck = function(event) {
                if (event.detail.building.previousBuildingId === "clutter-wine-cellar") {
                    const rewards = [Reward.building('building-bedroom')];
                    MessageQueue.addMessage(t('message.building.unlocked.heading'), t('message.tutorial.bedroom.body', {rewards: createRewardDisplay(rewards)}), 'ClaimRewards', {closeButtonText: t('ui.general.claim'), rewards: rewards});
                    messageTutorial[tutorialStage].objective[0] = markObjectiveAsFinished(messageTutorial[tutorialStage].objective[0]);
                    messageTutorial[tutorialStage].objectiveProgress.add(0);
                    updateTutorialMessage();
                    checkTutorialProgress(tutorialStage);
                }
            };
            document.addEventListener('OnBuildingConstructionFinish', currentTutorialCheck);
            break;
        case 1:
            document.removeEventListener('OnBuildingConstructionFinish', currentTutorialCheck);
            if (Buildings["4,0"].prefabId !== "clutter-ruins")
                messageTutorial[tutorialStage].optional[0] = markObjectiveAsFinished(messageTutorial[tutorialStage].optional[0]);
            currentTutorialCheck = function(event) {
                if (event.detail.building.previousBuildingId === "clutter-ruins") {
                    messageTutorial[tutorialStage].optional[0] = markObjectiveAsFinished(messageTutorial[tutorialStage].optional[0]);
                    updateTutorialMessage();
                }
                else if (event.detail.building.prefabId === "building-bedroom") {
                    messageTutorial[tutorialStage].objective[0] = markObjectiveAsFinished(messageTutorial[tutorialStage].objective[0]);
                    messageTutorial[tutorialStage].objectiveProgress.add(0);
                    updateTutorialMessage();
                    checkTutorialProgress(tutorialStage);
                }
            };
            document.addEventListener('OnBuildingConstructionFinish', currentTutorialCheck);
            break;
        case 2:
            document.removeEventListener('OnBuildingConstructionFinish', currentTutorialCheck);
            currentTutorialCheck = function() {
                if (Object.keys(Persons).filter(id => Persons[id].assignment !== 'pending').length > 1 && !messageTutorial[tutorialStage].objectiveProgress.has(0)) {
                    const rewards = [Reward.building('building-bedroom-servants')];
                    MessageQueue.addMessage(t('message.building.unlocked.heading'), t('message.tutorial.servantsQuarters.body', {rewards: createRewardDisplay(rewards)}), 'ClaimRewards', {closeButtonText: t('ui.general.claim'), rewards: rewards});
                    messageTutorial[tutorialStage].objective[0] = markObjectiveAsFinished(messageTutorial[tutorialStage].objective[0]);
                    messageTutorial[tutorialStage].objectiveProgress.add(0)
                    updateTutorialMessage();
                    checkTutorialProgress(tutorialStage);
                }
            };
            document.addEventListener('OnNewPersonAdded', currentTutorialCheck);
            // The survivors may already be there when this stage starts (e.g. after a reload).
            currentTutorialCheck();
            break;
        case 3:
            document.removeEventListener('OnNewPersonAdded', currentTutorialCheck);
            currentTutorialCheck = function(event) {
                if (event.detail.building.prefabId === "tunnel") {
                    messageTutorial[tutorialStage].objective[0] = markObjectiveAsFinished(messageTutorial[tutorialStage].objective[0]);
                    messageTutorial[tutorialStage].objectiveProgress.add(0);
                    updateTutorialMessage();
                    checkTutorialProgress(tutorialStage);
                }
                else if (event.detail.building.prefabId === "building-bedroom-servants") {
                    messageTutorial[tutorialStage].objective[1] = markObjectiveAsFinished(messageTutorial[tutorialStage].objective[1]);
                    messageTutorial[tutorialStage].objectiveProgress.add(1);
                    updateTutorialMessage();
                    checkTutorialProgress(tutorialStage);
                }
            };
            document.addEventListener('OnBuildingConstructionFinish', currentTutorialCheck);
            break;
        case 4:
            document.removeEventListener('OnBuildingConstructionFinish', currentTutorialCheck);
            currentTutorialCheck = function(event) {
                if (event.detail.resourceId === "food" && event.detail.amount >= 20 && !thankfulServantsReward) {
                    thankfulServantsReward = true;
                    messageTutorial[tutorialStage].objective[0] = markObjectiveAsFinished(messageTutorial[tutorialStage].objective[0]);
                    messageTutorial[tutorialStage].objectiveProgress.add(1);
                    updateTutorialMessage();
                    checkTutorialProgress(tutorialStage);
                    const rewards = [Reward.text(t('message.tutorial.thankfulServants.reward')), Reward.resource('money-denar', 10)];
                    MessageQueue.addMessage(t('message.tutorial.thankfulServants.heading'), t('message.tutorial.thankfulServants.body', {rewards: createRewardDisplay(rewards)}), 'ClaimRewards', {closeButtonText: t('ui.general.claim'), rewards: rewards});
                }
            };
            document.addEventListener('OnResourceChanged', currentTutorialCheck);
            break;
        case 5:
            document.removeEventListener('OnResourceChanged', currentTutorialCheck);
            currentTutorialCheck = function() {
                if (isThereEnoughMoney(0,20,0) && !finalCongratulation) {
                    finalCongratulation = true;
                    messageTutorial[tutorialStage].objective[0] = markObjectiveAsFinished(messageTutorial[tutorialStage].objective[0]);

                    const rewards = [Reward.text(t('message.tutorial.finished.reward'))];
                    if (!InventoryItems.some(item => item.prefabId === 'building-smelter'))
                        rewards.push(Reward.building('building-smelter'));
                    else if (!InventoryItems.some(item => item.prefabId === 'building-mint'))
                        rewards.push(Reward.building('building-mint'));
                    else if (!InventoryItems.some(item => item.prefabId === 'building-toolsmithy'))
                        rewards.push(Reward.building('building-toolsmithy'));
                    else if (!InventoryItems.some(item => item.prefabId === 'building-collector-coal'))
                        rewards.push(Reward.building('building-collector-coal'));
                    else if (!InventoryItems.some(item => item.prefabId === 'building-collector-wood'))
                        rewards.push(Reward.building('building-collector-wood'));
                    else
                        rewards.push(Reward.resource('iron-ore', 100));

                    MessageQueue.addMessage(t('message.tutorial.congratulations.heading'),
                        t('message.tutorial.congratulations.body', {rewards: createRewardDisplay(rewards)}),
                        'ClaimRewards', {
                            closeButtonText: t('ui.general.claim'),
                            rewards: rewards
                        });


                    messageTutorial[tutorialStage].objectiveProgress.add(1);
                    updateTutorialMessage();
                    checkTutorialProgress(tutorialStage);
                }
            }
            document.addEventListener('OnResourceChanged', currentTutorialCheck);
            break;
        case 6:
            document.removeEventListener('OnResourceChanged', currentTutorialCheck);
            // Tutorial finished. Do nothing.
            break;
        default:
            console.error("Unknown tutorialStage.", tutorialStage, messageTutorial[tutorialStage]);
    }
}

function markObjectiveAsFinished(objectiveKey) {
    return "<s>" + t(objectiveKey) + "</s>";
}

function checkTutorialProgress(tutorialStage) {
    if (messageTutorial[tutorialStage].objectiveProgress.size < messageTutorial[tutorialStage].objective.length)
        return;

    document.dispatchEvent(new CustomEvent('OnTutorialObjectiveComplete', { detail: { CurrentTutorialStage } }));

    setTimeout(function() {
        if (CurrentTutorialStage !== tutorialStage)
            return;
        setState('CurrentTutorialStage', CurrentTutorialStage + 1);
        document.dispatchEvent(new CustomEvent('OnTutorialStageChanged', { detail: { stage: CurrentTutorialStage } }));
        checkObjectiveProgress(CurrentTutorialStage);
        updateTutorialMessage();
    }, 1);
}

// Skip the tutorial if players are still on step 0 but making progress on their own.
// Maybe they don't want to deconstruct the wine cellar. That's totally fine.
document.addEventListener('OnNewPersonAdded', function() {
    if (Object.values(Persons).length >= 4 && CurrentTutorialStage === 0) {


        messageTutorial[0].objectiveProgress.add(1);
        messageTutorial[1].objectiveProgress.add(1);
        messageTutorial[2].objectiveProgress.add(1);
        messageTutorial[3].objectiveProgress.add(1);
        messageTutorial[4].objectiveProgress.add(1);
        setState('CurrentTutorialStage', 5);
        document.dispatchEvent(new CustomEvent('OnTutorialStageChanged', { detail: { stage: CurrentTutorialStage } }));
        updateTutorialMessage();

        const rewards = [
            Reward.resource('money-denar', 10),
            Reward.building('building-bedroom-servants'),
            Reward.building('building-bedroom')
        ];
        MessageQueue.addMessage(t('message.tutorial.skipped.heading'), t('message.tutorial.skipped.body', {rewards: createRewardDisplay(rewards)}), 'ClaimRewards', {closeButtonText: t('message.tutorial.skipped.close'), rewards: rewards});
    }
});
