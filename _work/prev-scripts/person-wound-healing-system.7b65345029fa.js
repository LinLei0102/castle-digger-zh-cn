import {Adventures, Buildings, CurrentResources, Persons} from './state.db96310d5d48.js';
import {removeResource} from './resource-system.877ce7ae0dc5.js';
import {addBuffToPerson, removeBuffFromPerson} from './person-buff-system.4cffc0783b81.js';
import {t} from './i18n.8124385e0815.js';


let hasHospital = false;
let hospitalBuildingElement = null;

document.addEventListener('OnGameStartLate', function() {
    for (const building of Object.values(Buildings)) {
        if (building.prefabId === 'building-hospital') {
            hasHospital = true;
            hospitalBuildingElement = building.Element;
            break;
        }
    }
}, { once: true });

document.addEventListener('OnBuildingChange', function(event){
    if (event.detail.previousBuilding.prefabId === 'building-hospital') {
        hasHospital = false;
        if (hospitalBuildingElement)
            delete hospitalBuildingElement.dataset.tooltipHospitalStatus;
        hospitalBuildingElement = null;
    }
    if (event.detail.newBuilding.prefabId === 'building-hospital') {
        hasHospital = true;
        hospitalBuildingElement = event.detail.newBuilding.Element;
        hospitalBuildingElement.dataset.tooltipHospitalStatus = createHospitalTooltip(getPersonsWithWoundedBuffs());
    }
});


// Wounds slowly heal by themselves
// Faster if a hospital was built and there are enough textiles
// People on adventures do not heal
function healWounds(person, chance = 1.0) {
    if (Math.random() > chance)
        return;
    removeBuffFromPerson(person, 'wounded-x')
}

let counter = 0;
const intervalDefault = 30;
const intervalWithHospital = intervalDefault / 3;
const bandagesCost = 10;
const healingChance = 0.25;
document.addEventListener('OnTick', function () {
    counter++;
    let woundedPersons = getPersonsWithWoundedBuffs();
    if (counter > intervalDefault) {
        counter = 0;
        for (let person of woundedPersons) {
            healWounds(person, healingChance);
        }
    }
    else if (counter > intervalWithHospital && hasHospital) {
        counter = 0;
        if (woundedPersons.length === 0)
            return;
        for (let person of woundedPersons) {
            if (CurrentResources['textiles'] < bandagesCost)
                return;
            removeResource('textiles', bandagesCost);
            healWounds(person, healingChance * 2);
        }
    }
    if (hospitalBuildingElement)
        hospitalBuildingElement.dataset.tooltipHospitalStatus = createHospitalTooltip(woundedPersons);
});

function createHospitalTooltip(woundedPersons) {
    if (!hasHospital)
        return t('game.wound.hospital.none');
    if (!woundedPersons?.length || woundedPersons?.length === 0)
        return t('game.wound.hospital.waiting');
    if (CurrentResources['textiles'] < bandagesCost)
        return t('game.wound.hospital.needTextiles', {count: bandagesCost});
    if (counter < intervalWithHospital)
        return t('tooltip.healing.remaining', {seconds: intervalWithHospital - counter});
    else
        return t('game.wound.hospital.chance', {chance: healingChance * 100 * ((hasHospital) ? 2 : 1)});
}

function getPersonsWithWoundedBuffs() {
    return Object.values(Persons).filter(person => {
        return person.buffs.some(buff =>
            buff.startsWith('wounded-') &&
            /wounded-\d+$/.test(buff)
        );
    });
}

document.addEventListener('OnTickFastForward', function(e) {
    let woundedPersons = getPersonsWithWoundedBuffs();
    for (let person of woundedPersons) {
        if (e.detail.seconds > 300)
            healWounds(person, 0.5);
        if (e.detail.seconds > 600)
            healWounds(person, 1.0);
        if (e.detail.seconds > 3600)
            healWounds(person, 1.0);
        if (e.detail.seconds > 7200)
            healWounds(person, 1.0);
    }
});


// Sending wounded people on adventures might make it worse
function woundsWorsenAfterAdventuring(personId) {
    const person = Persons[personId];
    if (person.buffs.includes('wounded-2') && Math.random() > 0.5) {
        addBuffToPerson(person, 'wounded-x');
        MessageQueue.addMessage(t('message.wound.worsened.heading', {name: person.name}), t('message.wound.worsened.body.incapacitated', {image: person.imageName, name: person.name}), '', {
            closeButtonText: t('ui.general.understood')
        });
    }
    if (person.buffs.includes('wounded-1') && Math.random() > 0.5) {
        addBuffToPerson(person, 'wounded-x');
        MessageQueue.addMessage(t('message.wound.worsened.heading', {name: person.name}), t('message.wound.worsened.body.critical', {image: person.imageName, name: person.name}), '', {
            closeButtonText: t('ui.general.understood')
        });
    }
}

document.addEventListener('OnAdventureFinished', function(event) {
    const personIds = Adventures[event.detail.id].assignedPersonIds;
    personIds.forEach(personId => woundsWorsenAfterAdventuring(personId));
});



// Turning undead removes all wounds instantaneously
document.addEventListener('OnUndeadCursed', function(event) {
    healWounds(event.detail.person, 1.0);
    healWounds(event.detail.person, 1.0);
    healWounds(event.detail.person, 1.0);
});
