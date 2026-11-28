import {CastleIdentifier, setState} from './state.db96310d5d48.js';
import {load} from './state-load.749477eb2b22.js';
import {t} from './i18n.8124385e0815.js';


const creationPopup = document.getElementById('popup-game-create-or-load');
const creationPopupBackground = document.getElementById('game-creation-background');
const modeCreate = document.getElementById('game-creation-mode-start');
const modeLoad = document.getElementById('game-creation-mode-load');
const buttonCreate = document.getElementById('start-button-create');
const buttonLoad = document.getElementById('start-button-load');
const newGameKey = document.getElementById('new-game-key');
const inputGameKey = document.getElementById('game-key-input');
const loadGameError = document.getElementById('load-game-error');
const url = new URL(window.location);

modeCreate.addEventListener('click', function() {
    modeLoad.parentElement.removeAttribute('open')
    clearError();
    // Only fetch a new password if we don't already have one
    if (!CastleIdentifier || CastleIdentifier === '') {
        fetchUniquePassword();
    } else {
        // Display the existing key
        newGameKey.value = CastleIdentifier;
    }
});

modeLoad.addEventListener('click', function() {
    modeCreate.parentElement.removeAttribute('open')
    clearError();
});

buttonCreate.addEventListener('click', function() {
    if (CastleIdentifier === '')
        return;

    creationPopup.remove();
    creationPopupBackground.classList.add('fade-out')
    setTimeout(() => {creationPopupBackground.remove();}, 5000);
    document.dispatchEvent(new CustomEvent('OnNewGameRequested'));
});

buttonLoad.addEventListener('click', function() {
    clearError();
    load(inputGameKey.value.toUpperCase(), handleLoadingError);
});

inputGameKey.addEventListener('keydown', function(event) {
    if (event.key === 'Enter') {
        load(inputGameKey.value.toUpperCase(), handleLoadingError);
    }
});

function clearError() {
    if (loadGameError) {
        loadGameError.innerHTML = '';
        loadGameError.style.display = 'none';
    }
}

function displayError(message, isUserFriendly = true) {
    if (loadGameError) {
        creationPopup.classList.add("visible");
        loadGameError.style.display = 'block';

        if (isUserFriendly) {
            loadGameError.innerHTML = t('ui.login.error', {message});
        } else {
            loadGameError.innerHTML = t('ui.login.errorUnknown', {message});
        }

        console.error(message);
    } else {
        console.error('Error display element not found');
    }
}

function handleLoadingError(error) {
    let errorMessage = t('ui.login.unknownError');
    let isUserFriendly = false;

    // Check if error is a response from the server
    if (error && typeof error === 'object') {
        if (error.message) {
            errorMessage = error.message;
            isUserFriendly = true;
        } else if (error.error) {
            errorMessage = error.error;
        }

        // Handle specific error types
        if (error.type === 'connection_error') {
            errorMessage = t('ui.login.databaseUnreachable');
            isUserFriendly = true;
        } else if (error.type === 'not_found') {
            errorMessage = t('ui.login.castleKeyNotFound');
            isUserFriendly = true;
        } else if (error.type === 'validation_error') {
            errorMessage = t('ui.login.invalidCastleKey');
            isUserFriendly = true;
        }
    } else if (typeof error === 'string') {
        errorMessage = error;
    }

    displayError(errorMessage, isUserFriendly);
}

async function fetchUniquePassword() {
    try {
        const response = await fetch('get-unique-key.php');

        // Check if response is OK
        if (!response.ok) {
            const errorData = await response.json().catch(() => ({}));
            throw errorData;
        }

        const data = await response.json();

        if (data.error) {
            throw data;
        }

        setState('CastleIdentifier', data.password);
        newGameKey.value = CastleIdentifier;
        url.searchParams.set('castle', CastleIdentifier);
        ErrorReporter.setCastleId(CastleIdentifier);
        history.pushState(null, '', url);
    } catch (error) {
        console.error('Error fetching password:', error);

        if (error.type === 'connection_error') {
            displayError(t('ui.login.cannotConnect'), true);
        } else if (error.message) {
            displayError(error.message, true);
        } else {
            displayError(t('ui.login.keyGenerationFailed'), true);
        }
    }
}

export function initializeLoginPopup() {
    const urlParams = new URLSearchParams(window.location.search);
    const castleLoadKey = urlParams.get('castle');
    if (castleLoadKey !== '' && castleLoadKey !== null) {
        setState('CastleIdentifier', castleLoadKey.toUpperCase());
        load(CastleIdentifier, handleLoadingError);
    }
    else {
        creationPopup.classList.add("visible");
        fetchUniquePassword();
    }
}

document.addEventListener('OnGameLoaded', function() {
    creationPopup.remove();
    creationPopupBackground.classList.add('fade-out')
    setTimeout(() => {creationPopupBackground.remove();}, 5000);
});