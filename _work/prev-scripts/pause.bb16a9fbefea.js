import {Adventures, Buildings, CurrentResources, GameOptions, Persons, setState, Ticking} from './state.db96310d5d48.js';
import {isThereEnoughMoney} from './resource-system.877ce7ae0dc5.js';
import {getCurrentWages} from './resource-need-wage.77b5f1a1e487.js';
import {eventMatchesShortcut} from './input-hints.139fda7e2897.js';
import {t} from './i18n.8124385e0815.js';


const pauseBtn = document.getElementById('time-display');
const body = document.getElementsByTagName('body')[0];

pauseBtn.addEventListener('click', () => {
    togglePause();
});

document.addEventListener('OnGameStart', () => {
    MessageQueue.removeMessageManually('auto-paused');
});

export function continueFromPause() {
    if (!Ticking) {
        togglePause();
    }
}

function togglePause() {
    setState('Ticking', !Ticking);
    body.classList.toggle('paused');
    ticksSinceLastInput = 0;
    MessageQueue.removeMessageManually('auto-paused');

    document.dispatchEvent(new CustomEvent('OnTogglePause'));
}

// Toggled by the hotkey P
document.addEventListener('keydown', (event) => {
    if (!eventMatchesShortcut(event, 'pause'))
        return;

    // Check if the active element is an input or textarea
    const activeElement = document.activeElement;
    if (
        activeElement.tagName === 'INPUT' ||
        activeElement.tagName === 'TEXTAREA' ||
        activeElement.isContentEditable
    ) {
        return;
    }

    event.preventDefault();

    togglePause();
});


let ticksSinceLastInput = 0;
function resetInputTimer() {
    ticksSinceLastInput = 0;
}

window.addEventListener("mousedown", resetInputTimer, { passive: true });
window.addEventListener("touchstart", resetInputTimer, { passive: true });
window.addEventListener("wheel", resetInputTimer, { passive: true });
window.addEventListener("scroll", resetInputTimer, { passive: true });
window.addEventListener("keydown", resetInputTimer);

document.addEventListener('OnTick', function() {
    ticksSinceLastInput++;

    if (ticksSinceLastInput < 60)
        return;

    ticksSinceLastInput = 0;

    if (GameOptions.optionAutoPauseIdleAndNeed || GameOptions.optionAutoPauseIdleAndNeed === undefined) {
        // low on food
        const populationCount = Object.keys(Persons).filter(id => Persons[id].assignment !== 'pending').length;
        const foodNeed = populationCount * 2;
        if (Ticking && CurrentResources['food'] < foodNeed) {
            togglePause();
            MessageQueue.addMessage(t('message.pause.title'), t('message.pause.lowFood'), 'ContinuePause', {
                closeButtonText: t('message.pause.continueNow'),
                manualRemovalId: 'auto-paused',
                additionalClass: 'blink-until-read'
            });
            return;
        }

        // low on money
        const moneyNeed = getCurrentWages().wageInDenar;
        if (Ticking && !isThereEnoughMoney(0, 0, moneyNeed)) {
            togglePause();
            MessageQueue.addMessage(t('message.pause.title'), t('message.pause.lowMoney'), 'ContinuePause', {
                closeButtonText: t('message.pause.continueNow'),
                manualRemovalId: 'auto-paused',
                additionalClass: 'blink-until-read'
            });
            return;
        }
    }


    // nothing is in construction,
    // and all adventures are finished,
    // and all storages are full
    if (GameOptions.optionAutoPauseIdleAndNobodyWorking || GameOptions.optionAutoPauseIdleAndNeed === undefined) {
        const ongoingCount = Object.values(Adventures).filter(adventure => adventure.state === 'started').length;
        if (ongoingCount > 0) {
            return;
        }

        const buildings = Object.values(Buildings);
        if (buildings.some(building => building.inConstruction === true)) {
            return;
        }

        const producingBuildings = buildings.filter(building => {
            return building.special.production && !building.partOfLargerBuilding && !building.inConstruction;
        });
        const allReady =
            producingBuildings.length > 0 &&
            producingBuildings.every(building => {
                const recipe = building.selectedRecipe;
                return (
                    !building.special?.production?.[recipe] ||
                    building.special.production[recipe].currentStorage >= building.special.production[recipe].maxStorage
                );
            });

        if (allReady) {
            MessageQueue.addMessage(t('message.pause.title'), t('message.pause.nobodyWorking'), 'ContinuePause', {
                closeButtonText: t('message.pause.continueNow'),
                manualRemovalId: 'auto-paused',
                additionalClass: 'blink-until-read'
            });
            togglePause();
        }
    }
});
