import {CurrentDay, GameResetCount, Persons, SelectedRulerPortrait, setState, Ticking} from './state.db96310d5d48.js';
import {addNewPerson, setPersonPortrait} from './person-system.3261498d89b6.js';
import {save} from './state-save.e790aa0a9b4f.js';
import {PrefabPersons} from './_game-data.edf2159c5424.js';
import {resetStateForNewGame} from './state-transactions.1de8174e78a8.js';
import {t} from './i18n.8124385e0815.js';


window.confirmReset = function(event) {
    event?.preventDefault();
    if (confirm(t('ui.confirm.reset'))) {
        resetEverything();
    }
};

document.addEventListener('click', (event) => {
    if (event.target.closest('#reset-link'))
        window.confirmReset(event);
});

function isUsablePortrait(name) {
    return typeof name === 'string'
        && name.trim() !== ''
        && name !== 'null'
        && name !== 'undefined';
}


export function resetEverything() {
    console.log("Resetting everything");
    let rulerName = 'Forgot-their-name';
    let rulerProfession = 'Vestige';
    let rulerImage = null;

    if (Persons['ruler-0']) {
        rulerName = Persons['ruler-0'].name;
        rulerProfession = Persons['ruler-0'].profession;
        Persons['ruler-0'].profession = rulerProfession;
        rulerImage = [SelectedRulerPortrait, Persons['ruler-0'].imageName, PrefabPersons['ruler-0']?.imageName]
            .find(isUsablePortrait) ?? null;
    } else {
        console.warn("Tried to reset, but the castle has no ruler. Creating a default ruler so reset can proceed even with corrupted save.");
        addNewPerson('ruler-0');
        Persons['ruler-0'].name = rulerName;
        Persons['ruler-0'].profession = rulerProfession;
    }

    setState('Ticking', false);
    sessionStorage.setItem("rulerName", rulerName);
    if (rulerImage)
        sessionStorage.setItem("rulerImage", rulerImage);
    else
        sessionStorage.removeItem("rulerImage");
    sessionStorage.setItem("rulerProfession", rulerProfession);
    window.MessageQueue.clearMessages();
    resetStateForNewGame();

    // Remember how often the game was reset
    setState('GameResetCount', GameResetCount + 1);
    save(true);
    setTimeout(function(){
        sessionStorage.setItem("resetEverything", "true");
        document.location.reload();
    }, 500);
}

(function() {
    document.addEventListener("OnGameLoaded", () => {
        if (sessionStorage.getItem("resetEverything")) {
            if (CurrentDay > 100) {
                console.error('This save was marked for a full reset, but when trying to create a new game, the old game was still present. Aborting.');
                sessionStorage.removeItem("resetEverything");
                return;
            }

            document.dispatchEvent(new CustomEvent('OnNewGameRequested', {detail: {isReset: true}}));
            Persons['ruler-0'].name = sessionStorage.getItem("rulerName");
            const storedRulerProfession = sessionStorage.getItem("rulerProfession");
            Persons['ruler-0'].profession = storedRulerProfession ?? 'Vestige';
            const rulerImage = sessionStorage.getItem("rulerImage");
            if (rulerImage)
                setPersonPortrait('ruler-0', rulerImage);
            sessionStorage.removeItem("resetEverything");
        }
    });
})();


document.addEventListener('OnGameStart', function () {
    // If the person is cursed as undead or animal we need to reset to the default image.
    // Therefor we need to remember the customized default image for the ruler
    if (SelectedRulerPortrait)
        PrefabPersons['ruler-0'].imageName = SelectedRulerPortrait;
}, { once: true });