import {Adventures, CurrentResources, Persons, SecondsPerDay} from './state.db96310d5d48.js';
import {removeResource} from './resource-system.877ce7ae0dc5.js';
import {addBuffToPerson, removeBuffFromPerson} from './person-buff-system.4cffc0783b81.js';
import {Buffs} from './_game-data.edf2159c5424.js';


let nextMealTimeCounter = 3;
let lastHungryPersonIndex = 0;

/* The debuff a starving subject gets, and the worst tier of it there is. */
const HUNGER_BUFF = 'food-deficiency-x';
const WORST_HUNGER_BUFF = 'food-deficiency-' + Buffs[HUNGER_BUFF].maxLevel;

document.addEventListener('OnTick', function() {

    const personsArray = Object.values(Persons).filter(person => {
        if (person.assignment === 'pending')
            return false;
        if (person.assignment === 'removed')
            return false;
        // Keep unassigned persons
        if (person.assignment === null) return true;
        // Keep assigned persons (assigned to digit comma digit)
        if (/^\d+,\d+$/.test(person.assignment)) return true;

        // Keep adventure persons if the adventure was not started and not completed
        // (=discard people that are actually outside the castle or "removed")
        const adventure = Adventures[person.assignment];
        if (adventure) {
            if (adventure.state !== 'started' && adventure.state !== 'completed')
                return true;
        }
    });

    // It is possible for there to be no persons at all if they are all on an adventure
    if (personsArray.length === 0)
        return;

    // Everyone that is hungry can try to eat at any time
    personsArray.forEach((person) => {
        if (CurrentResources["food"] < 1)
            return;
        for (let i = 0; i < person.buffs.length; i++) {
            if (person.buffs[i].includes('food-deficiency')) {
                // Eating once fully removes any debuff, regardless of the severity
                if (useFood(person.hunger)) {
                    removeBuffFromPerson(person, person.buffs[i]);
                }
                continue;
            }
        }
    });

    // One person will eat at their mealtime and might get hungry if no food is left
    nextMealTimeCounter--;
    if (nextMealTimeCounter > 0)
        return;
    /*
    I want everyone to eat within mealtimeIntervalBase.
    But I don't want them to eat at once, so the resource loss isn't a surprise.
    Therefore, everyone eats alone, one after another.
    Each mealtime a proportional share of the total food needs of all people is eaten.
    */
    nextMealTimeCounter = Math.floor(SecondsPerDay / personsArray.length);

    const foodNeed = personsArray.reduce((total, person) => total + person.hunger, 0);
    const enoughFood = useFood(Math.floor(foodNeed / personsArray.length));
    const event = new CustomEvent('OnMealtime', {detail: {foodNeed: foodNeed, enoughFood: enoughFood}});
    document.dispatchEvent(event);
});


function useFood (amount) {
    if (CurrentResources["food"] > 0) {
        removeResource("food", amount);
        return true;
    }
    else {
        const nextHungry = getNextHungryPerson();
        if (nextHungry)
            addBuffToPerson(nextHungry, HUNGER_BUFF);
        return false;
    }
}

function getNextHungryPerson() {
    const keys = Object.keys(Persons);
    if (keys.length === 0)
        return undefined;

    for (let offset = 0; offset < keys.length; offset++) {
        const index = (lastHungryPersonIndex + offset) % keys.length;
        const person = Persons[keys[index]];
        if (!person || person.assignment === 'pending' || person.assignment === 'removed')
            continue;

        if (!person.buffs?.includes(WORST_HUNGER_BUFF)) {
            lastHungryPersonIndex = index + 1;
            return person;
        }
    }
    lastHungryPersonIndex = 0;
    return undefined;
}