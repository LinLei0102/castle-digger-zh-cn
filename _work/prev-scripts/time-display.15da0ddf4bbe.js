import {CurrentDay, CurrentTime, SecondsPerDay, setState} from './state.db96310d5d48.js';


document.addEventListener('OnTick', function() {
    setState('CurrentTime', CurrentTime + 1);

    if (CurrentTime >= SecondsPerDay) {
        setState('CurrentTime', 0);
        newDay();
    }
});


document.addEventListener('OnTickFastForward', function(e) {
    const secondsSinceLastVisit = e.detail.seconds;
    // Returning player in the first hour progresses the time DISPLAY exactly as if nothing had happened.
    // The longer ago the last visit of the player has been, the slower the DISPLAY time progresses.
    // After more than 48 hours since the last visit, the DISPLAY time stops.
    // We don't want players coming back to a castle and thousands of ingame years have passed.
    if (secondsSinceLastVisit < SecondsPerDay - CurrentTime) {
        setState('CurrentTime', CurrentTime + SecondsPerDay);
    }
    else if (secondsSinceLastVisit < 3600) { // 1 hour
        setState('CurrentDay', CurrentDay + Math.floor(secondsSinceLastVisit / SecondsPerDay));
        setState('CurrentTime', Math.floor(Math.random() * SecondsPerDay));
    }
    else if (secondsSinceLastVisit < 3600 * 8) {
        setState('CurrentDay', CurrentDay + Math.floor(secondsSinceLastVisit / SecondsPerDay / 2));
        setState('CurrentTime', Math.floor(Math.random() * SecondsPerDay));
    }
    else if (secondsSinceLastVisit < 3600 * 12) {
        setState('CurrentDay', CurrentDay + Math.floor(secondsSinceLastVisit / SecondsPerDay / 4));
        setState('CurrentTime', Math.floor(Math.random() * SecondsPerDay));
    }
    else if (secondsSinceLastVisit < 3600 * 24) {
        setState('CurrentDay', CurrentDay + Math.floor(secondsSinceLastVisit / SecondsPerDay / 8));
        setState('CurrentTime', Math.floor(Math.random() * SecondsPerDay));
    }
    else if (secondsSinceLastVisit < 3600 * 48) {
        setState('CurrentDay', CurrentDay + Math.floor(secondsSinceLastVisit / SecondsPerDay / 16));
        setState('CurrentTime', Math.floor(Math.random() * SecondsPerDay));
    }
    else if (secondsSinceLastVisit > 3600 * 48) {
        setState('CurrentDay', CurrentDay + Math.floor(3600 * 48 / SecondsPerDay / 16));
        setState('CurrentTime', Math.floor(Math.random() * SecondsPerDay));
    }
});



function newDay() {
    setState('CurrentDay', CurrentDay + 1);
    const event = new CustomEvent('OnNewDay');
    document.dispatchEvent(event);
}

export function getDaytime() {
    const time = CurrentTime;
    const timePerDay = SecondsPerDay;
    switch (true) {
        case (time >= 0 && time < 0.05 * timePerDay):
            return "Midnight";
        case (time >= 0.05 * timePerDay && time < 0.1 * timePerDay):
            return "Predawn";
        case (time >= 0.1 * timePerDay && time < 0.2 * timePerDay):
            return "Dawn";
        case (time >= 0.2 * timePerDay && time < 0.25 * timePerDay):
            return "Aurora";
        case (time >= 0.25 * timePerDay && time < 0.3 * timePerDay):
            return "Sunup";
        case (time >= 0.3 * timePerDay && time < 0.35 * timePerDay):
            return "Morning";
        case (time >= 0.35 * timePerDay && time < 0.5 * timePerDay):
            return "Midday";
        case (time >= 0.5 * timePerDay && time < 0.6 * timePerDay):
            return "Afternoon";
        case (time >= 0.6 * timePerDay && time < 0.7 * timePerDay):
            return "Sunset";
        case (time >= 0.7 * timePerDay && time < 0.75 * timePerDay):
            return "Eventide";
        case (time >= 0.75 * timePerDay && time < 0.8 * timePerDay):
            return "Twilight";
        case (time >= 0.8 * timePerDay && time < 0.85 * timePerDay):
            return "Gloaming";
        case (time >= 0.85 * timePerDay && time < 0.9 * timePerDay):
            return "Dusk";
        case (time >= 0.9 * timePerDay && time < 0.95 * timePerDay):
            return "Nightfall";
        case (time >= 0.95 * timePerDay):
            return "Night";
        default:
            return "Invalid time";
    }
}