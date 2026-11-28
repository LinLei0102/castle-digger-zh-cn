import {Buildings, CurrentResources, Persons} from './state.db96310d5d48.js';
import {isThereEnoughMoney, removeResource} from './resource-system.877ce7ae0dc5.js';
import {addBuffToPerson, removeBuffFromPerson} from './person-buff-system.4cffc0783b81.js';


/* Contrary to food and most other resources, wages are paid at once */
document.addEventListener('OnNewDay', function() {
    payWages();
});

function payWages() {
    // Since all wages are paid at once we can sum them up beforehand
    let totalWageInDenar = calculateAllWages();

    // Rent is deducted from wages
    let totalRentInDenar = calculateAllRent(totalWageInDenar);

    totalWageInDenar -= totalRentInDenar;

    const enoughMoney = isThereEnoughMoney(0,0,totalWageInDenar);
    let availableMoney = CurrentResources["money-denar"] + CurrentResources["money-albus"] * 8 + CurrentResources["money-florin"] * 240;
    removeResource("money-denar", totalWageInDenar); // Can never result in a negative, so no need to check here

    // Sort by wage, low to high
    const personsArray = Object.values(Persons).filter(person =>
        person.assignment !== 'pending'
        && person.assignment !== 'removed'
    ).sort((a, b) => a.wage - b.wage);

    personsArray.forEach((person) => {
        if (enoughMoney || person.wage === 0) {
            removeBuffFromPerson(person, "underpaid");
        }
        else {
            if (availableMoney <= 0)
                addBuffToPerson(person, "underpaid");
            else
                removeBuffFromPerson(person, "underpaid");
            availableMoney -= person.wage;
        }
    });

    const event = new CustomEvent('OnPayday', {detail: {wageInDenar: totalWageInDenar, rentInDenar: totalRentInDenar, enoughMoney : enoughMoney}});
    document.dispatchEvent(event);
}

function calculateAllWages() {
    return Object.values(Persons).filter(person =>
            person.assignment !== 'pending'
            && person.assignment !== 'removed'
    ).reduce((total, person) => {
        const wage = isNaN(person.wage) ? 0 : person.wage;
        return total + wage;
    }, 0);
}

function calculateAllRent(allWages) {
    const availableTenants = Object.keys(Persons).filter(id =>
        Persons[id].assignment !== 'pending'
        && Persons[id].assignment !== 'removed'
    ).length - 1; // Exclude the ruler

    const rentBuildings = Object.values(Buildings)
        .filter(building => building.special.rent && !building.inConstruction && !building.partOfLargerBuilding)
        .sort((a, b) => {
            // Sort by rent per bed (most expensive first)
            const rentPerBedA = a.special.rent / (a.special.beds || 1);
            const rentPerBedB = b.special.rent / (b.special.beds || 1);
            return rentPerBedB - rentPerBedA;
        });

    let totalRentSlots = 0;
    let totalRent = 0;

    for (const building of rentBuildings) {
        // How many beds can we fill in this building?
        const occupiedBeds = Math.min(building.special.beds, Math.max(0, availableTenants - totalRentSlots));

        if (occupiedBeds > 0) {
            // Prorate rent based on occupancy
            const occupancyRatio = occupiedBeds / building.special.beds;
            totalRent += building.special.rent * occupancyRatio;
            totalRentSlots += occupiedBeds;
        }

        if (totalRentSlots >= availableTenants) break;
    }

    let totalWageInDenar = allWages;
    if (totalRent > totalWageInDenar)
        totalRent = totalWageInDenar;

    return Math.floor(totalRent);
}


export function getCurrentWages() {
    const wage = calculateAllWages();
    const rent = calculateAllRent(wage);
    return {wageInDenar: wage - rent, rentInDenar: rent, enoughMoney: isThereEnoughMoney(0,0,wage - rent)};
}

document.addEventListener('OnPersonRequestIndividualWagePayout', (event) => {
    const person = Persons[event.detail.personId];
    if (!person)
        return;

    if (isThereEnoughMoney(0,0,person.wage)) {
        removeBuffFromPerson(person, "underpaid");
        removeResource("money-denar", person.wage);
    }
    else {
        console.log(`Tried to payout ${person.name} but there was not enough money. Aborting.`);
    }
});