import {CurrentPowerLevel, CurrentResources, GameResetCount, Persons, TipsShown, UnlockedInnovations} from './state.db96310d5d48.js';
import {createImage} from './ui-html.deb034b8b25e.js';
import {PrefabPersons} from './_game-data.edf2159c5424.js';
import {keyHtml, shortcutKeysHtml} from './input-hints.139fda7e2897.js';
import {t} from './i18n.8124385e0815.js';


document.addEventListener('OnGameStart', function() {
    initializeTips();
}, { once: true });

function initializeTips() {

    // You can move the camera
    if (!TipsShown.includes("cameraCanMove") && GameResetCount === 0) {
        document.addEventListener('OnTutorialObjectiveComplete', tipCameraCanMove);

        function tipCameraCanMove(event) {
            if (event.detail.CurrentTutorialStage === 3) {
                MessageQueue.addMessage(t('message.tips.heading.didYouKnow'), t('message.tips.camera.body', {keys: keyHtml('Mod')}), '', {
                    closeButtonText: t('ui.general.understood')
                });
                TipsShown.push("cameraCanMove");
                document.removeEventListener('OnTutorialObjectiveComplete', tipCameraCanMove);
            }
        }
    }

    // There are multiple recipes
    if (!TipsShown.includes("multipleRecipes")) {
        document.addEventListener('OnBuildingConstructionFinish', tipMultipleRecipes);

        function tipMultipleRecipes(event) {
            if (event.detail.building.prefabId === 'building-smelter') {
                MessageQueue.addMessage(t('message.tips.heading.quickTip'), t('message.tips.recipes.body'), '', {
                    closeButtonText: t('ui.general.understood')
                });
                TipsShown.push("multipleRecipes");
                document.removeEventListener('OnBuildingConstructionFinish', tipMultipleRecipes);
            }
        }
    }


    // Demolishing returns the full cost and is four times faster than constructing
    if (!TipsShown.includes("demolishingReturnsFullCost")) {
        document.addEventListener('OnBuildingConstructionFinish', tipDemolishingReturnsFullCost);

        function tipDemolishingReturnsFullCost() {
            if (CurrentResources.bedsUsage > 10) {
                MessageQueue.addMessage(t('message.tips.heading.goodToKnow'), t('message.tips.demolish.body'), '', {
                    closeButtonText: t('ui.general.understood')
                });
                TipsShown.push("demolishingReturnsFullCost");
                document.removeEventListener('OnBuildingConstructionFinish', tipDemolishingReturnsFullCost);
            }
        }
    }


    // Offline progression
    if (!TipsShown.includes("offlineProgression")) {
        document.addEventListener('OnNewPersonAdded', tipofflineProgression);

        function tipofflineProgression() {
            if (CurrentResources.bedsUsage > 15) {
                MessageQueue.addMessage(t('message.tips.heading.offlineProgression'), t('message.tips.offline.body'), '', {
                    closeButtonText: t('ui.general.understood')
                });
                TipsShown.push("offlineProgression");
                document.removeEventListener('OnNewPersonAdded', tipofflineProgression);
            }
        }
    }


    // Right click to quickly assign/unassign persons
    if (!TipsShown.includes("ctrlAssignments")) {
        document.addEventListener('OnNewPersonAdded', tipCtrlAssignment);

        function tipCtrlAssignment() {
            if (CurrentResources.bedsUsage > 20) {
                MessageQueue.addMessage(t('message.tips.heading.managingSubjects'), t('message.tips.assignments.body', {rosterKeys: shortcutKeysHtml('roster')}), '', {
                    closeButtonText: t('ui.general.understood')
                });
                TipsShown.push("ctrlAssignments");
                document.removeEventListener('OnNewPersonAdded', tipCtrlAssignment);
            }
        }
    }


    // What to do with too many unassigned people?
    if (!TipsShown.includes("peopleAreUseful")) {
        document.addEventListener('OnPersonUnassigned', peopleAreUseful);

        function peopleAreUseful() {

            let personsArray = Object.values(Persons);
            let unassignedCount = personsArray.filter(person => person.assignment === null).length;

            if (unassignedCount > 15) {
                MessageQueue.addMessage(t('message.tips.heading.putThemToUse'), t('message.tips.idle.body'), '', {
                    closeButtonText: t('ui.general.understood')
                });
                TipsShown.push("peopleAreUseful");
                document.removeEventListener('OnPersonUnassigned', peopleAreUseful);
            }
        }
    }


    // First Innovation unlocked
    if (!TipsShown.includes("firstInnovationFound")) {
        document.addEventListener('OnInnovationAdded', firstInnovationFound);

        function firstInnovationFound() {
            if (UnlockedInnovations.length !== 1)
                return;

            MessageQueue.addMessage(t('ui.general.innovations'), t('message.tips.innovation.body'), '', {
                closeButtonText: t('ui.general.understood')
            });
            TipsShown.push("firstInnovationFound");
            document.removeEventListener('OnInnovationAdded', firstInnovationFound);
        }
    }

    // Many underpaid subjects
    if (!TipsShown.includes("underpaidSubjects")) {
        document.addEventListener('OnPersonSkillBuffsApplied', tipUnderpaidSubjects);
        document.addEventListener('OnPersonSkillBuffsAppliedBulk', tipUnderpaidSubjectsBulk);

        /* Whether this person is the one that is underpaid, and if they are, say
         * so once: the tip takes its listeners off the bus when it fires, which is
         * also what stops the bulk variant walking the rest of a list. */
        function showTipIfUnderpaid(prefabId) {
            if (!Persons[prefabId] || !Persons[prefabId].buffs.includes('underpaid')) {
                return false;
            }

            MessageQueue.addMessage(t('message.tips.heading.hardTime'), t('message.tips.underpaid.body'), '', {
                closeButtonText: t('ui.general.understood')
            });
            TipsShown.push("underpaidSubjects");
            document.removeEventListener('OnPersonSkillBuffsApplied', tipUnderpaidSubjects);
            document.removeEventListener('OnPersonSkillBuffsAppliedBulk', tipUnderpaidSubjectsBulk);
            return true;
        }

        function tipUnderpaidSubjects(event) {
            showTipIfUnderpaid(event.detail.prefabId);
        }

        function tipUnderpaidSubjectsBulk(event) {
            for (const prefabId of event.detail.prefabIds) {
                if (showTipIfUnderpaid(prefabId)) {
                    return;
                }
            }
        }
    }


    // Join our discord
    if (!TipsShown.includes("joinOurDiscordMsg")) {
        document.addEventListener('OnNewDay', joinOurDiscordMsg);

        function joinOurDiscordMsg() {
            if (CurrentPowerLevel > 150) {
                const personImg = createImage(PrefabPersons['male-100'].imageName, "message-person-portrait", '');
                MessageQueue.addMessage(t('message.tips.heading.hello'), t('message.tips.discord.body', {portrait: personImg}), '', {
                    closeButtonText: t('message.tips.discord.close')
                });
                TipsShown.push("joinOurDiscordMsg");
                document.removeEventListener('OnNewDay', joinOurDiscordMsg);
            }
        }
    }


    // Harder adventures give bigger rewards
    if (!TipsShown.includes("playHarderAdventures")) {
        document.addEventListener('OnNewDay', playHarderAdventuresMsg);

        function playHarderAdventuresMsg() {
            if (CurrentPowerLevel > 300) {
                MessageQueue.addMessage(t('message.tips.heading.riskReward'), t('message.tips.harderAdventures.body'), '', {
                    closeButtonText: t('ui.general.understood')
                });
                TipsShown.push("playHarderAdventures");
                document.removeEventListener('OnNewDay', playHarderAdventuresMsg);
            }
        }
    }

    // Unassigned characters can be sorted
    if (!TipsShown.includes("charactersCanBeSorted")) {
        document.addEventListener('OnNewPersonAdded', charactersCanBeSortedMsg);

        function charactersCanBeSortedMsg() {
            if (CurrentPowerLevel > 500) {
                MessageQueue.addMessage(t('message.tips.heading.didYouKnow'), t('message.tips.sorting.body', {sortKeys: shortcutKeysHtml('sortSum')}), '', {
                    closeButtonText: t('ui.general.understood')
                });
                TipsShown.push("charactersCanBeSorted");
                document.removeEventListener('OnNewPersonAdded', charactersCanBeSortedMsg);
            }
        }
    }
}