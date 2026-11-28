import {TipsShown} from './state.db96310d5d48.js';
import {t} from './i18n.8124385e0815.js';


// This is deliberately not part of scripts/state-convert-to-newest.js:
// it is gated by the database timestamp of the save, which is not part of the save game itself, and not by the save format.
document.addEventListener('OnGameLoaded', function(event) {
    if (!event.detail)
        return;

    const lastVisitStr = event.detail.last_visit; // YYYY-MM-DD
    if (!lastVisitStr)
        return;

    if (!TipsShown.includes("pixelArtWelcome")) {
        if (event.detail.last_visit <= '2025-12-16') { // in ISO format JS supports this comparison
            TipsShown.push("pixelArtWelcome");
            MessageQueue.addMessage(t('message.oldPlayers.pixelArt.heading'), t('message.oldPlayers.pixelArt.body'), '', {
                closeButtonText: t('message.oldPlayers.pixelArt.close')
            });
        }
    }

    if (!TipsShown.includes("overworldWelcome")) {
        if (event.detail.last_visit <= '2026-11-15') {
            TipsShown.push("overworldWelcome");
            MessageQueue.addMessage(t('message.oldPlayers.map.heading'), t('message.oldPlayers.map.body'), '', {
                closeButtonText: t('message.oldPlayers.map.close')
            });
        }
    }
});