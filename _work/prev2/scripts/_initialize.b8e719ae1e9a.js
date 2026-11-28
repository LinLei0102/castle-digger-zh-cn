/* Boot sequence for Castle Digger.
 *
 * MANIFEST, not an order contract.
 * Every module in scripts/ appears here.
 * Each module still needs to import what it actually depends on.
 *
 * No module must dispatch an event or create DOM while it is evaluated.
 * Ordering constraints must be made explicit in the JavaScript body below these imports.
 *
 */

/* General / Initialization */
import {CastleIdentifier, setState} from './state.db96310d5d48.js';
import './_error-report.2464a8b10e76.js';
import './_game-data.edf2159c5424.js';
import './i18n.a04ffa4ca42e.js';
import './state-save.7e4ccc8e1045.js';
import './state-load.588dc059514c.js';
import './state-reset.2187b8934baf.js';
import './state-defaults.bb8eda3cdaac.js';
import './state-convert-to-newest.1e247cee5cb3.js';
import './state-transactions.1de8174e78a8.js';
import {initGame} from './game-start.95333a91f56f.js';
import {initializeLoginPopup} from './_login_popup.1049ff0ba876.js';
import './_cheats.5d38bf1f14e9.js';
import './_notify-discord.349617850057.js';
import './pause.dbce3743c145.js';

/* Inputs */
import './thirdparty-interact.1f84182bae9b.js'; /* wrapper for scripts/thirdparty/interact.min.js */
import './input-device.8992f38ec72a.js';
import './input-hints.e88a1d0e3df5.js';
import './input-drag-and-drop.502f9e037bf9.js';
import './input-inventory-placement.866adec11898.js';
import './input-hotkey-person-assigment.a30a7422a30d.js';
import './input-hover-person-preview.d2d3b17623c5.js';
import './input-person-assignment.9e030809e86b.js';
import './input-prevent-default.f6e7acb8c68f.js';
import './input-current-mouse-position.e7c8a288298e.js';
import './camera.cb3151c166c3.js';
import './camera-zoom.fe900ccc1be7.js';

/* Building tile images are drawn by one WebGL canvas, behind the tiles' DOM. It
   imports nothing the game does not already have, so it can sit here with the
   camera modules whose transform data it samples. */
import './webgl-renderer.81c28df69ded.js';

/* World */
import './build-tools.6230c2ab1d23.js';
import './grid.c0af464d7dae.js';
import './grid-populate-tiles.bd6e0bbf0ddb.js';
import './overworld-clouds.3de671b559f9.js';
import './interactables.8b73848bab76.js';
import './overworld-structures-system.9917b8ca5b05.js';
import './overworld-connectors-system.fae24cefbea6.js';

/* Adventures */
import './adventure-system.ea3e70f16f2d.js';
import './adventure-conditions.b777049a0403.js';
import './adventure-extra-long.3debb8f45368.js';
import './adventure-extra-rations.4c725a3bda60.js';
import './adventure-extra-money.aaa365730128.js';
import './adventure-calculate-rewards.81a498316232.js';
import './adventure-outcome-state.bb84c31c1cb2.js';
import './dynamic-tileset-image.d8490fdfb753.js';

/* Resources */
import './resource-system.877ce7ae0dc5.js';
import './resource-change-on-construction-system.6ac21bf49e85.js';
import './resource-display.0a491623980f.js';
import './resource-need-beds.5376c35102ae.js';
import './resource-need-food.adb74e405421.js';
import './resource-need-wage.77b5f1a1e487.js';

/* Buildings */
import './grid-building.ff62c4be426c.js';
import './building-unique-system.fe618d1ff378.js';
import './building-construction-system.d41e856e0997.js';
import './move-tool.599fd8bf570c.js';
import './building-special-production.4c07575ca7f1.js';
import './building-special-lone-worker-efficiency.f930b0f4aa33.js';
import './building-special-adventure-completion-production.7d4d436d1306.js';
import './building-special-collector.9157f3675c50.js';
import './building-special-vicinity-aura.a867957cdd16.js';
import './building-special-global-person-buff.fd9960ab78da.js';
import './building-special-lifter.0c654a08d669.js';
import './building-special-lifter-bonus-amount.ca78689df208.js';
import './building-special-school.2eb08d114f17.js';
import './building-special-teacher-skill-gain.040ade2a0c36.js';
import './building-special-visitors-hall.fb967b6caa51.js';
import './building-special-depth-bonus.82c1bd17ac5e.js';
import './building-special-self-replacement.6e52331ec0f8.js';
import './bonus-triggers.5474f3a3573e.js';
import './building-visual-overlays.c07ce0140413.js';
import './check-excavation-reachability.45424108c2dd.js';
import './unlock-building-events.4426838502fd.js';
import './building-rules-economy.d6949d99d4f3.js';
import './building-rules-grid.490482464cef.js';

/* Persons */
import './person-system.f4ea6dae0347.js';
import './person-buff-system.4cffc0783b81.js';
import './person-assignment.7eb258fc9a93.js';
import './person-assignment-work.872ac5885504.js';
import './person-assignment-adventure.c66dc375027c.js';
import './person-token-representation.eb8b25f43945.js';
import './person-leaves-with-reason.8af9d034eec8.js';
import './person-wound-healing-system.1614fd796c81.js';

/* Messages */
import {MessageQueue} from './message-system.85986f9426fa.js';
import './message-tips.7bc3c4df23e8.js';
import './message-ruins-claimed.cc39bd140ee3.js';
import './message-random-digging-reward.5e8f1fa3f606.js';
import './message-random-working-reward.c57c94b2148c.js';
import './message-random-construction-reward.630358c378da.js';
import './message-to-old-players.2436c2c827d8.js';
import './message-character-revenge.173304c2dd42.js';
import './message-feature-unlocks.33fa1661069e.js';
import './message-tutorial.1b5d1be62ebb.js';
import './message-tutorial-alternative.de4884c09b8c.js';

/* other */
import './utils.147fef576016.js';
import './inventory.ac42856e3542.js';
import './progression-suggestion.e8b1f2a041bc.js';
import './countdown.0e600fba6daf.js';
import './dom-animation.bbb84dcd3fe8.js';
import './dom-lookup.2e4a36266c22.js';
import './dom-visual-effects.0f4e05c91437.js';
import './dom-visual-effect-claim-resource-animation.6c5c9804c780.js';
import './resource-claim-cursor-feedback.f1c0b9051493.js';
import './time-display.15da0ddf4bbe.js';
import './fog-of-war.4ad5bd18fab5.js';
import './power-level.d211254f6a01.js';
import './reward-system.b4a7ee1c5f72.js';
import './reward-application.2dc3e772dd2a.js';
import './detect-offscreen.d7e34e9fa86b.js';
import './dynamic-document-title.f0828c5d0cf0.js';
import './innovations-system.9991842193c5.js';
import './tracking-system.242d0eeff262.js';
import './ultimate-building-system.0e096116fa7b.js';
import './visitor-system.1b6ae8484b79.js';
import './visitor-unlock.40d3e80d8402.js';
import './text-manufactory.2ad4f3954287.js';
import './atlas-lookup.6b37ed0bd2ef.js';
import './option-hide-castle-key-in-url.44eaee33aa5c.js';
import './adventure-party-presets.4d1a1f62457d.js';

/* UI Elements */
import {UIElementRegistry} from './ui-element-registry.b6f37d6e154c.js';
import {UIPositionManager} from './ui-position-manager.8acc4620256e.js';
import {UISizeManager} from './ui-size-manager.f9723410e648.js';
import './ui-html.deb034b8b25e.js';
import './ui-element.f1830a9ffb6a.js';
import './ui-element-credits.5a0673cf35b6.js';
import './ui-element-help.4961f3e60822.js';
import './ui-element-progress.1c3e5adbee1b.js';
import './ui-element-options.40d6d86132f7.js';
import './ui-element-options-export-import.41c8e03cf642.js';
import './ui-element-options-customization.e7e615f1cb7c.js';
import './ui-element-options-mods.e7f109ee14bf.js';
import './ui-element-message.d996ac30caa1.js';
import './ui-element-undocked-tooltip.a991c3fbefb0.js';
import './ui-element-person-profile.18675edb8b44.js';
import './ui-element-person-profile-color-picker.803cfaa9cc2f.js';
import './ui-element-person-roster.a3636dabee28.js';
import './ui-element-castle-namer.ea184304779e.js';
import './ui-element-adventure.fde38eb2a1db.js';
import './ui-element-adventure-clouds.c1292eb260f8.js';
import './ui-element-adventure-party.3deb08f1b43b.js';
import './ui-element-adventure-modal.2f8b20bbe4fe.js';
import './ui-element-adventure-outcome.6acc234c55f6.js';
import './ui-element-visitor-trading-screen.6b196da53bff.js';
import './overworld-structures-upgrade-control.1a824f80dbbf.js';
import './ui-element-overworld-structure.f158602ce316.js';
import './ui-element-person-pending.063246e5f1b8.js';

/* UI Behaviors */
import './ui-behavior-drag.abb8c2819c2c.js';
import './ui-behavior-locate.0782372fd87a.js';
import './ui-behavior-minimize.47b5cd7b5418.js';
import './ui-behavior-pin.408e09d3bd95.js';
import './ui-behavior-resize.a0935f9ed8b8.js';

/* UI Components */
import './ui-component.569fb224d1b4.js';
import './ui-component-color-picker.4c5ce1b255ba.js';
import './ui-component-hourglass.474eeb9a2943.js';
import './ui-component-person-slot-group.2d80ba06dfd8.js';

/* UI Other */
import './overworld-animated-banner.0be2a7e2d011.js';
import './ui-onboarding-arrows.b2b8623e4932.js';
import './topscreen-bar.59fe0e4d11b2.js';
import './tooltips.771ff62b9453.js';
import './cursor-enrichment.e32822ecea06.js';
import './cursor-enrichment-providers.89de46b116ed.js';


// This is the first code that is executed. Early error reporting capability is critical.
ErrorReporter.init({
    endpoint: '/error-reporter.php',
    castleId: CastleIdentifier,
});


/* Globals */
setState('GridArea', document.querySelector('#grid-area'));
window.UIElementRegistry = new UIElementRegistry();
window.UIPositionManager = new UIPositionManager();
window.UISizeManager = new UISizeManager();
window.MessageQueue = new MessageQueue('message-list');


// Initialize the whole game - this is where it all starts... :-)
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', function() {
        try {
            initGame();
            initializeLoginPopup();
        } catch (error) {
            console.error('Initialization failed:', error);
        }
    });
} else {
    try {
        initGame();
        initializeLoginPopup();
    } catch (error) {
        console.error('Initialization failed:', error);
    }
}
