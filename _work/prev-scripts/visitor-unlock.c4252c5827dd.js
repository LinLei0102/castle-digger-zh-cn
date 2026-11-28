import {CurrentPowerLevel, OverworldStructures, Persons, UnlockedFeatures, UnlockedVisitors, VisitorMemory} from './state.db96310d5d48.js';
import {createImage} from './ui-html.deb034b8b25e.js';
import {checkIfInventoryItemExists} from './inventory.212a7cd966f3.js';
import {t} from './i18n.8124385e0815.js';


export function unlockVisitor (visitorId) {
    if (!UnlockedVisitors.includes(visitorId))
        UnlockedVisitors.push(visitorId);
}


// Unlocked for everyone
document.addEventListener('OnGameStart', function() {
    unlockVisitor('trader-woodseeker-1');
    unlockVisitor('trader-survivor-1');
    if (UnlockedFeatures.includes('unlock-visitor-drifter'))
        unlockVisitor('trader-drifter-1');
}, { once: true });

document.addEventListener('OnNewUnlockedFeature', function(event) {
    if (event.detail?.featureId === 'unlock-visitor-drifter')
        unlockVisitor('trader-drifter-1');
});


// Unlocked at power level 200 (visitor system unlocks at 80 at the earliest)
function finishedEarlyGame() {
    if (CurrentPowerLevel > 200) {
        unlockVisitor('trader-slaver-1');
        document.removeEventListener('OnNewPersonAdded', finishedEarlyGame);
    }
}
document.addEventListener('OnNewPersonAdded', finishedEarlyGame);


// Unlocked at power level 400
function startMidGame() {
    if (CurrentPowerLevel > 400) {
        unlockVisitor('trader-shaman-1');
        unlockVisitor('visitor-1');
        document.removeEventListener('OnNewPersonAdded', startMidGame);
    }
}
document.addEventListener('OnNewPersonAdded', startMidGame);

// Unlocked at power level 600
function finishMidGame() {
    if (CurrentPowerLevel > 600) {
        // Replace the Joan visitor with a version of Joan that offers to join the castle
        if (VisitorMemory['trader-survivor-1']?.visitCount !== undefined) {
            if (!VisitorMemory['trader-survivor-1'].removed) {
                VisitorMemory['trader-survivor-1'].removed = true;
                unlockVisitor('visitor-2');
            }
        }
        document.removeEventListener('OnNewPersonAdded', finishMidGame);
    }
}
document.addEventListener('OnNewPersonAdded', finishMidGame);


// Unlocked at power level 750
function startEndGame() {
    if (CurrentPowerLevel > 750) {
        unlockVisitor('trader-mad-builder-1');
        unlockVisitor('trader-mad-forager-1');
        unlockVisitor('trader-mad-worker-1');
        document.removeEventListener('OnNewPersonAdded', startEndGame);
    }
}
document.addEventListener('OnNewPersonAdded', startEndGame);


// Lock Joan if trading slaves
function joanDoesNotLikeSlavery() {
    if (VisitorMemory['trader-survivor-1']?.visitCount === undefined)
        return;
    if (!VisitorMemory['trader-survivor-1'].removed && !Persons['female-visitor-1']) {
        VisitorMemory['trader-survivor-1'].removed = true;
        setTimeout(function() {
            MessageQueue.addMessage(t('message.visitor.joan.horrified.heading'), t('message.visitor.joan.horrified.body', {image: createImage('visitors/webp/trader-survivor-1.webp', "", "")}), 'RemoveThisMessage', {
                closeButtonText: t('message.close.soBeIt')
            })
        }, 5000);
    }
}
document.addEventListener('OnPurchasedSlave', joanDoesNotLikeSlavery);
document.addEventListener('OnSoldSubjectIntoSlavery', joanDoesNotLikeSlavery);

// Remove coal trader after getting the coal collector
function removeUselessCoalTrader() {
    if (VisitorMemory['trader-coal-1']?.visitCount === undefined)
        return;
    if (VisitorMemory['trader-coal-1'].removed)
        return;
    if (checkIfInventoryItemExists('building-collector-coal')) {
        VisitorMemory['trader-coal-1'].removed = true;
        setTimeout(function() {
            MessageQueue.addMessage(t('message.visitor.hecate.letter.heading'), t('message.visitor.hecate.letter.body', {image: createImage('visitors/webp/trader-coal-1.webp', "", "")}), 'RemoveThisMessage', {
                closeButtonText: t('message.close.soBeIt')
            })
        }, 5000);
    }
}
document.addEventListener('OnAddedItemToInventory', removeUselessCoalTrader);