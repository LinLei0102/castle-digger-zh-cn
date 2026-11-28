/*
* The power level is used to determine, which adventures are available.
* It represents the overall strength of all persons the player has unlocked.
* */
import {Buildings, CurrentPowerLevel, CurrentPowerLevelTopFiveAverage, Persons, setState} from './state.db96310d5d48.js';


function updatePowerLevel() {
    let totalSumOfSkills = 0;
    for (let key in Persons) {
        if (Persons.hasOwnProperty(key)) {
            const person = Persons[key];
            if (person.assignment === 'pending')
                continue;
            if (person.assignment === 'removed')
                continue;
            totalSumOfSkills += person.skillBuilder + person.skillForager + person.skillWorker + (person.specialTraits.length * 3);
        }
    }
    const totalRoomSize = Object.values(Buildings)
        .filter(building => !building.isEmpty && !building.isRock)  // Ignore buildings where isEmpty or isRock is true
        .reduce((sum, building) => sum + building.width + building.height, 0);

    setState('CurrentPowerLevel', totalSumOfSkills + totalRoomSize / 2);
}

// For describing the relative difficulty of an adventure we only care about the best few player characters.
// This is fairer, because players don't send hundreds of characters on a 3 people mission; they send their best.
function updateTopFivePowerLevelAverage () {
    let personSkillsArray = [];
    for (let key in Persons) {
        if (Persons.hasOwnProperty(key)) {
            const person = Persons[key];
            if (person.assignment === 'pending')
                continue;
            if (person.assignment === 'removed')
                continue;
            const totalSkills = person.skillBuilder + person.skillForager + person.skillWorker + (person.specialTraits.length * 3);
            personSkillsArray.push({ key, totalSkills });
        }
    }
    personSkillsArray.sort((a, b) => b.totalSkills - a.totalSkills);

    let top5SumOfSkills = 0;
    for (let i = 0; i < 5 && i < personSkillsArray.length; i++) {
        top5SumOfSkills += personSkillsArray[i].totalSkills;
    }
    setState('CurrentPowerLevelTopFiveAverage', top5SumOfSkills / (personSkillsArray.length > 5 ? 5 : personSkillsArray.length));
}

document.addEventListener('OnGameStart', function() {
    updatePowerLevel();
    updateTopFivePowerLevelAverage();
}, { once: true });
document.addEventListener('OnMessageAccepted', function() {
    updatePowerLevel();
    updateTopFivePowerLevelAverage();
});
