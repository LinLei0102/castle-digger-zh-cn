import {CurrentResources, Persons} from './state.db96310d5d48.js';
import {setResource} from './resource-system.877ce7ae0dc5.js';
import {addBuffToPerson, removeBuffFromPerson} from './person-buff-system.4cffc0783b81.js';
import {Buffs} from './_game-data.edf2159c5424.js';


function calculateBedsUsage() {
    const personArrayFiltered = Object.values(Persons).filter(person =>
        person.assignment !== "removed"
        && person.assignment !== 'pending'
    );

    setResource("bedsUsage", personArrayFiltered.length);
    handleBedroomDeficiency();
}

document.addEventListener('OnNewPersonAdded', function() {
    calculateBedsUsage();
});

document.addEventListener('OnPersonRemoved', function() {
    calculateBedsUsage();
});

document.addEventListener('OnBedroomCapacityChange', function() {
    handleBedroomDeficiency();
});

function handleBedroomDeficiency() {
    const personsArray = Object.values(Persons)
        .filter(person =>
            person.assignment !== "removed"
            && person.assignment !== 'pending'
            && !person.invisibleTags?.includes("canNotBeBuffed")
        )
        .sort((a, b) => {
        const aCanNeverTire = a.specialTraits?.some(trait =>
            Buffs["beds-deficiency"].notApplicable?.includes(trait)
        );
        const bCanNeverTire = b.specialTraits?.some(trait =>
            Buffs["beds-deficiency"].notApplicable?.includes(trait)
        );

        if (aCanNeverTire && !bCanNeverTire) return 1;
        if (!aCanNeverTire && bCanNeverTire) return -1;
        return 0;
    });
    personsArray.forEach((person) => {
        removeBuffFromPerson(person, "beds-deficiency");
    });
    if (CurrentResources["bedsCapacity"] < CurrentResources["bedsUsage"]) {
        // backwards loop = new people get beds last
        for (let i = personsArray.length - 1; i >= CurrentResources["bedsCapacity"]; i--) {
            addBuffToPerson(personsArray[i], "beds-deficiency");
        }
    }
}
