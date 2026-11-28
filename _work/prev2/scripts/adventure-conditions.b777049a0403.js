import {AdventureConditions, CurrentDay, CurrentPowerLevel, InventoryItems, setState} from './state.db96310d5d48.js';


/* as long as the conditions exists, the adventure requiring this condition will be available */
document.addEventListener('OnCreatedNewGame', function() {
    AdventureConditions.push("notUnlockedAllMetallurgy");
    AdventureConditions.push("cubbyholeStillExists");
    AdventureConditions.push("wineCellarStillExists");
    AdventureConditions.push("nextSunCrystalAvailable");
    AdventureConditions.push("nextFindSurvivorAdventureAvailable");
});


/* search the smithy district until you have the most important buildings unlocked */
document.addEventListener('OnAddedItemToInventory', function() {
    const metallurgyBuildings = ["building-toolsmithy", "building-mint", "building-bedroom"];

    if (InventoryItems.filter(building => metallurgyBuildings.includes(building.prefabId)).length === metallurgyBuildings.length)
        setState('AdventureConditions', AdventureConditions.filter(item => item !== "notUnlockedAllMetallurgy"));
});


/* new sun crystals only every few days */
document.addEventListener('OnNewDay', function() {
    if (CurrentPowerLevel <= 450 && CurrentDay % 3 === 0 && !AdventureConditions.includes("nextSunCrystalAvailable"))
        AdventureConditions.push("nextSunCrystalAvailable");
    else if (CurrentPowerLevel > 450 && CurrentDay % 5 === 0 && !AdventureConditions.includes("nextSunCrystalAvailable")) //starting at around 450 the monastery explodes and the player has to run further to find the same resource
        AdventureConditions.push("nextSunCrystalAvailable");
});

document.addEventListener('OnResourceChanged', function(event) {
    if (event.detail.resourceId === 'sun-crystal') {
        if (AdventureConditions.includes("nextSunCrystalAvailable"))
            setState('AdventureConditions', AdventureConditions.filter(item => item !== "nextSunCrystalAvailable"));
    }
});


/* find survivors quest only once per day */
document.addEventListener('OnNewDay', function() {
    if (!AdventureConditions.includes("nextFindSurvivorAdventureAvailable"))
        AdventureConditions.push("nextFindSurvivorAdventureAvailable");
});

document.addEventListener('OnNewPersonAdded', function() {
    setState('AdventureConditions', AdventureConditions.filter(item => item !== "nextFindSurvivorAdventureAvailable"));
});


document.addEventListener('OnBuildingChange', function(event){
    if (event.detail.previousBuilding.prefabId === 'clutter-ruins')
        setState('AdventureConditions', AdventureConditions.filter(item => item !== "cubbyholeStillExists"));
    if (event.detail.newBuilding.prefabId === 'clutter-ruins')
        AdventureConditions.push("cubbyholeStillExists");

    if (event.detail.previousBuilding.prefabId === 'clutter-wine-cellar')
        setState('AdventureConditions', AdventureConditions.filter(item => item !== "wineCellarStillExists"));
    if (event.detail.newBuilding.prefabId === 'clutter-wine-cellar')
        AdventureConditions.push("wineCellarStillExists");
});

