import {CurrentPowerLevel, CurrentResources, InventoryItems, Persons, RememberSuccessfulAdventures, UnlockedUniqueBuildings} from './state.db96310d5d48.js';
import {createRewardDisplay, Reward} from './reward-system.1db2161125a4.js';
import {t} from './i18n.8124385e0815.js';


// UNLOCKED BY DIGGING CERTAIN TILES
// ----- Mushroom farm -----
document.addEventListener('OnBuildingConstructionFinish', checkForWildMushroomDigging);
function checkForWildMushroomDigging(event) {
    if (!InventoryItems.some(item => item.prefabId === 'building-mushroom-farm'))
        unlockMushroomFarm(event.detail.building);
}
function unlockMushroomFarm(newBuilding) {
    if (newBuilding.previousBuildingId === "rock-addon-mushroom"){
        const rewards = [Reward.building('building-mushroom-farm')];
        MessageQueue.addMessage(t('message.building.unlocked.heading'), t('message.building.unlocked.mushrooms') + createRewardDisplay(rewards), 'ClaimRewards', {closeButtonText: t('ui.general.claim'), rewards: rewards});
        document.removeEventListener('OnBuildingConstructionFinish', checkForWildMushroomDigging);
    }
}

// ----- Smelter -----
document.addEventListener('OnBuildingConstructionFinish', checkForIronOreDigging);
function checkForIronOreDigging(event) {
    if (!InventoryItems.some(item => item.prefabId === 'building-smelter'))
        unlockOreSmelter(event.detail.building);
}
function unlockOreSmelter(newBuilding) {
    if (newBuilding.previousBuildingId === "rock-addon-iron-ore" || newBuilding.previousBuildingId === "rock-addon-coal"){
        const rewards = [Reward.building('building-smelter')];
        MessageQueue.addMessage(t('message.building.unlocked.heading'), t('message.building.unlocked.ironOre') + createRewardDisplay(rewards), 'ClaimRewards', {closeButtonText: t('ui.general.claim'), rewards: rewards});
        document.removeEventListener('OnBuildingConstructionFinish', checkForIronOreDigging);
    }
}

// ----- Mint -----
document.addEventListener('OnBuildingConstructionFinish', checkForSilverOreDigging);
function checkForSilverOreDigging(event) {
    if (!InventoryItems.some(item => item.prefabId === 'building-mint'))
        unlockMint(event.detail.building);
}
function unlockMint(newBuilding) {
    if (newBuilding.previousBuildingId === "rock-addon-silver-ore"){
        const rewards = [Reward.building('building-mint')];
        MessageQueue.addMessage(t('message.building.unlocked.heading'), t('message.building.unlocked.silverOre') + createRewardDisplay(rewards), 'ClaimRewards', {closeButtonText: t('ui.general.claim'), rewards: rewards});
        document.removeEventListener('OnBuildingConstructionFinish', checkForSilverOreDigging);
    }
}


// UNLOCKED BY GAINING CERTAIN ITEMS
// ----- Workshop ------
document.addEventListener('OnResourceChanged', checkForToolsGained);
function checkForToolsGained(event) {
    if (!InventoryItems.some(item => item.prefabId === 'building-workshop'))
        unlockWorkshop(event.detail.resourceId);
}
function unlockWorkshop(resourceId) {
    if (resourceId === "tools" && CurrentResources[resourceId] > 0){
        const rewards = [Reward.building('building-workshop')];
        MessageQueue.addMessage(t('message.building.unlocked.heading'), t('message.building.unlocked.tools') + createRewardDisplay(rewards), 'ClaimRewards', {closeButtonText: t('ui.general.claim'), rewards: rewards});
        document.removeEventListener('OnResourceChanged', checkForToolsGained);
    }
}
// ----- Artificial Sun ------
document.addEventListener('OnResourceChanged', checkForSunCrystalGained);
function checkForSunCrystalGained(event) {
    if (!InventoryItems.some(item => item.prefabId === 'building-artificial-sun'))
        unlockArtificialSun(event.detail.resourceId);
}
function unlockArtificialSun(resourceId) {
    if (resourceId === "sun-crystal" && CurrentResources[resourceId] > 0){
        const rewards = [Reward.building('building-artificial-sun')];
        MessageQueue.addMessage(t('message.building.unlocked.heading'), t('message.building.unlocked.sunCrystal') + createRewardDisplay(rewards), 'ClaimRewards', {closeButtonText: t('ui.general.claim'), rewards: rewards});
        document.removeEventListener('OnResourceChanged', checkForSunCrystalGained);
    }
}

// UNLOCKED BY PROGRESSION (to counter very unlucky players from missing these for way too long)
// ----- Lifter ------
document.addEventListener('OnNewPersonAdded', checkIfLifterShouldUnlock);
function checkIfLifterShouldUnlock(event) {
    if (!InventoryItems.some(item => item.prefabId === 'building-lifter')) {
        if (CurrentPowerLevel > 150) {
            const rewards = [Reward.building('building-lifter')];
            const name = event.detail.person.name;
            const salutation = Persons['ruler-0'].profession === 'King' ? ' ' + t('ui.general.lord') : (Persons['ruler-0'].profession === 'Lady' ? ' ' + t('ui.general.queen') : '');
            MessageQueue.addMessage(t('message.from', {name: name}), t('message.building.unlocked.arrival.body', {salutation: salutation}) + ' ' + createRewardDisplay(rewards), 'ClaimRewards', {closeButtonText: t('ui.general.claim'), rewards: rewards});
            document.removeEventListener('OnNewPersonAdded', checkIfLifterShouldUnlock);
        }
    }
    else {
        document.removeEventListener('OnNewPersonAdded', checkIfLifterShouldUnlock);
    }
}
// ----- Coal Collector ------
document.addEventListener('OnNewPersonAdded', checkIfCoalCollectorShouldUnlock);
function checkIfCoalCollectorShouldUnlock(event) {
    if (!InventoryItems.some(item => item.prefabId === 'building-collector-coal')) {
        if (CurrentPowerLevel > 300) {
            const rewards = [Reward.building('building-collector-coal')];
            const name = event.detail.person.name;
            const salutation = Persons['ruler-0'].profession === 'King' ? ' ' + t('ui.general.lord') : (Persons['ruler-0'].profession === 'Lady' ? ' ' + t('ui.general.queen') : '');
            MessageQueue.addMessage(t('message.from', {name: name}), t('message.building.unlocked.arrival.body', {salutation: salutation}) + ' ' + createRewardDisplay(rewards), 'ClaimRewards', {closeButtonText: t('ui.general.claim'), rewards: rewards});
            document.removeEventListener('OnNewPersonAdded', checkIfCoalCollectorShouldUnlock);
        }
    }
    else {
        document.removeEventListener('OnNewPersonAdded', checkIfCoalCollectorShouldUnlock);
    }
}
// ----- Visitor's Hall (for legacy saves that already finished the main story adventure where it would unlock naturally) ------
// This is deliberately not part of scripts/state-convert-to-newest.js
// it hands out a claimable reward instead of translating data, so it is not a conversion step.
document.addEventListener('OnAdventureStaged', checkIfVisitorsHallShouldUnlock);
function checkIfVisitorsHallShouldUnlock() {
    if (!UnlockedUniqueBuildings.includes('building-visitors-hall') && !InventoryItems.some(item => item.prefabId === 'building-visitors-hall')) {
        if (RememberSuccessfulAdventures.includes('main-story-mission-1')) {
            const rewards = [Reward.building('building-visitors-hall')];
            MessageQueue.addMessage(t('message.building.unlocked.bowBeforeMe.heading'), t('message.building.unlocked.bowBeforeMe.body', {profession: Persons['ruler-0'].profession}) + ' ' + createRewardDisplay(rewards), 'ClaimRewards', {closeButtonText: t('ui.general.claim'), rewards: rewards});
            document.removeEventListener('OnAdventureStaged', checkIfVisitorsHallShouldUnlock);
        }
    }
    else {
        document.removeEventListener('OnNewPersonAdded', checkIfVisitorsHallShouldUnlock);
    }
}