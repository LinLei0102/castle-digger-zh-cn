import {Resources} from './_game-data.edf2159c5424.js';
import {CurrentResources} from './state.db96310d5d48.js';

/**
 * Makes sure every resource the game data knows has a value.
 * Called after the game data (including mods) is available and after a load or reset,
 * because CurrentResources starts empty and only holds the values, not the definitions.
 */
export function ensureCurrentResources() {
    for (const resourceId of Object.keys(Resources)) {
        if (!Object.prototype.hasOwnProperty.call(CurrentResources, resourceId))
            CurrentResources[resourceId] = 0;
    }
}

ensureCurrentResources();

export function setResource(resourceId, amount) {
    amount = Number(amount);
    if (isNaN(amount)) {
        console.error(`Invalid amount for resource "${resourceId}":`, amount);
        return;
    }

    if (amount < 0 && !resourceId.includes('money')) {
        console.log('Negative resources are not possible. Set to 0.');
        amount = 0;
    }
    CurrentResources[resourceId] = Math.round(amount);
    const event = new CustomEvent('OnResourceChanged', { detail: { resourceId, amount } });
    document.dispatchEvent(event);

    if (resourceId === "money-florin" || resourceId === "money-albus" || resourceId === "money-denar")
        balanceMoney();
}

export function addResource(resourceId, amount) {
    setResource(resourceId, Math.ceil((CurrentResources[resourceId] ?? 0) + amount));
}

export function removeResource (resourceId, amount) {
    setResource(resourceId, (CurrentResources[resourceId] ?? 0) - amount);
}

export function isThereEnoughMoney(requiredFlorin, requiredAlbus, requiredDenar) {
    let denarTotal = CurrentResources["money-denar"] + CurrentResources["money-albus"] * 8 + CurrentResources["money-florin"] * 8 * 30;
    let requiredTotal = requiredDenar + requiredAlbus * 8 + requiredFlorin * 8 * 30;
    if (denarTotal >= requiredTotal)
        return true;
    else
        return false;
}

export function isThereEnoughOfResource(resourceId, value) {
    if (!Object.prototype.hasOwnProperty.call(Resources, resourceId))
        return false;
    const resource = Resources[resourceId];
    if (!resource)
        return false;
    if (resourceId === 'money-denar')
        return isThereEnoughMoney(0, 0, value);
    if (resourceId === 'money-albus')
        return isThereEnoughMoney(0, value, 0);
    if (resourceId === 'money-florin')
        return isThereEnoughMoney(value, 0, 0);
    return (CurrentResources[resourceId] ?? 0) >= value;
}


/* Not using setResource here to avoid recursion */
function balanceMoney() {
    if ((CurrentResources["money-denar"] >= 0 && CurrentResources["money-denar"] < 8)
        && (CurrentResources["money-albus"] >= 0 && CurrentResources["money-albus"] < 30)
        && (CurrentResources["money-florin"] >= 0))
        return;

    let convertedToDenar = CurrentResources["money-denar"] + CurrentResources["money-albus"] * 8 + CurrentResources["money-florin"] * 8 * 30;

    if (convertedToDenar <= 0) {
        CurrentResources["money-denar"] = 0;
        CurrentResources["money-albus"] = 0;
        CurrentResources["money-florin"] = 0;
        if (convertedToDenar < 0)
            console.log("There was not enough money to properly balance the account.")
    }
    else {
        CurrentResources["money-denar"] = convertedToDenar;
        CurrentResources["money-albus"] = 0;
        CurrentResources["money-florin"] = 0;

        let quotientAlbus = Math.floor(CurrentResources["money-denar"] / 8);
        let remainderDenar = CurrentResources["money-denar"] % 8;
        CurrentResources["money-albus"] += quotientAlbus;
        CurrentResources["money-denar"] = remainderDenar;

        let quotientFlorin = Math.floor(CurrentResources["money-albus"] / 30);
        let remainderAlbus = CurrentResources["money-albus"] % 30;
        CurrentResources["money-florin"] += quotientFlorin;
        CurrentResources["money-albus"] = remainderAlbus;
    }

    const event1 = new CustomEvent('OnResourceChanged', { detail: { resourceId: "money-denar", value: CurrentResources["money-denar"] } });
    document.dispatchEvent(event1);
    const event2 = new CustomEvent('OnResourceChanged', { detail: { resourceId: "money-albus", value: CurrentResources["money-albus"] } });
    document.dispatchEvent(event2);
    const event3 = new CustomEvent('OnResourceChanged', { detail: { resourceId: "money-florin", value: CurrentResources["money-florin"] } });
    document.dispatchEvent(event3);
}