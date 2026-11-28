import {CastleIdentifier, GameOptions} from './state.db96310d5d48.js';


function optionalHideCastleKeyInURL() {
    const url = new URL(window.location);
    if (GameOptions?.optionShowCastleKeyInUrl !== false) {
        url.searchParams.set('castle', CastleIdentifier);
        window.history.replaceState({}, '', url);
    } else {
        url.searchParams.delete('castle');
        window.history.replaceState({}, '', url);
    }
}

document.addEventListener('OnGameLoaded', function() {
    optionalHideCastleKeyInURL();
});
document.addEventListener('OnGameOptionChanged', function() {
    optionalHideCastleKeyInURL();
});