import {
    LOADED_STATE_KEYS,
    RUNTIME_CONSTANTS,
    RESETTABLE_DEFAULTS,
    SAVE_DEFAULTS,
} from './state-defaults.bb8eda3cdaac.js';
import {setState} from './state.db96310d5d48.js';


/* Transactions = reset or load. */

function fresh(value) {
    if (Array.isArray(value)) return value.slice();
    if (value !== null && typeof value === 'object') return {...value};
    return value;
}

export function resetStateForNewGame() {
    for (const [key, value] of Object.entries(RESETTABLE_DEFAULTS)) {
        setState(key, fresh(value));
    }
}

export function applyLoadedState(data) {
    for (const key of LOADED_STATE_KEYS) {
        if (data[key] == null)
            continue;
        if (!(key in SAVE_DEFAULTS) && !(key in RUNTIME_CONSTANTS))
            continue;
        setState(key, data[key]);
    }
}
