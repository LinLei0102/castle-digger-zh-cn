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
import './i18n.8124385e0815.js';
import './state-save.e790aa0a9b4f.js';
import './state-load.749477eb2b22.js';
import './state-reset.89ad6da41a71.js';
import './state-defaults.bb8eda3cdaac.js';
import './state-convert-to-newest.1e247cee5cb3.js';
import './state-transactions.1de8174e78a8.js';
import {initGame} from './game-start.4afe8611fdae.js';
import {initializeLoginPopup} from './_login_popup.b21d3facb3e9.js';
import './_cheats.db90a2db231b.js';
import './_notify-discord.349617850057.js';
import './pause.bb16a9fbefea.js';

/* Inputs */
import './thirdparty-interact.1f84182bae9b.js'; /* wrapper for scripts/thirdparty/interact.min.js */
import './input-device.8992f38ec72a.js';
import './input-hints.139fda7e2897.js';
import './input-drag-and-drop.502f9e037bf9.js';
import './input-inventory-placement.866adec11898.js';
import './input-hotkey-person-assigment.3eeff3558a44.js';
import './input-hover-person-preview.d2d3b17623c5.js';
import './input-person-assignment.e5ef01250cf6.js';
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
import './grid.92db4f943007.js';
import './grid-populate-tiles.9d1162ba4231.js';
import './overworld-clouds.3de671b559f9.js';
import './interactables.8b73848bab76.js';
import './overworld-structures-system.e3cb8dbafd8f.js';
import './overworld-connectors-system.c8cafbb87efc.js';

/* Adventures */
import './adventure-system.c9280f37979b.js';
import './adventure-conditions.b777049a0403.js';
import './adventure-extra-long.7b2ae82849b6.js';
import './adventure-extra-rations.ede4722fbe6a.js';
import './adventure-extra-money.42cc402c3797.js';
import './adventure-calculate-rewards.c685ef4b3f69.js';
import './adventure-outcome-state.3fad29050fb2.js';
import './dynamic-tileset-image.d8490fdfb753.js';

/* Resources */
import './resource-system.877ce7ae0dc5.js';
import './resource-change-on-construction-system.6ac21bf49e85.js';
import './resource-display.1bc2ee642d3a.js';
import './resource-need-beds.5376c35102ae.js';
import './resource-need-food.adb74e405421.js';
import './resource-need-wage.77b5f1a1e487.js';

/* Buildings */
import './grid-building.40d397c20c78.js';
import './building-unique-system.d62c94fb3423.js';
import './building-construction-system.a7cef7fb98d5.js';
import './move-tool.eadda763181a.js';
import './building-special-production.47d4482a0e58.js';
import './building-special-lone-worker-efficiency.f930b0f4aa33.js';
import './building-special-adventure-completion-production.7d4d436d1306.js';
import './building-special-collector.9157f3675c50.js';
import './building-special-vicinity-aura.a867957cdd16.js';
import './building-special-global-person-buff.fd9960ab78da.js';
import './building-special-lifter.0c654a08d669.js';
import './building-special-lifter-bonus-amount.ca78689df208.js';
import './building-special-school.a0f10abde7a9.js';
import './building-special-teacher-skill-gain.652e705639d3.js';
import './building-special-visitors-hall.f6cf9ee0b7ae.js';
import './building-special-depth-bonus.82c1bd17ac5e.js';
import './building-special-self-replacement.9d42cef2a75e.js';
import './bonus-triggers.71b682f9ed18.js';
import './building-visual-overlays.c07ce0140413.js';
import './check-excavation-reachability.8dd48d86cc1d.js';
import './unlock-building-events.64b315762755.js';
import './building-rules-economy.d6949d99d4f3.js';
import './building-rules-grid.490482464cef.js';

/* Persons */
import './person-system.3261498d89b6.js';
import './person-buff-system.4cffc0783b81.js';
import './person-assignment.e93329f0e2e8.js';
import './person-assignment-work.929776332880.js';
import './person-assignment-adventure.b5d604cc62c3.js';
import './person-token-representation.d694983c23cd.js';
import './person-leaves-with-reason.9b530c43ac2d.js';
import './person-wound-healing-system.7b65345029fa.js';

/* Messages */
import {MessageQueue} from './message-system.ca3ad74a44cb.js';
import './message-tips.7eb93e2cf8d3.js';
import './message-ruins-claimed.4fc12722bbd9.js';
import './message-random-digging-reward.e9aabc8b1733.js';
import './message-random-working-reward.b14bdc0f08cd.js';
import './message-random-construction-reward.9487ba6a9d53.js';
import './message-to-old-players.0b8f27e1c8b2.js';
import './message-character-revenge.f066de998792.js';
import './message-feature-unlocks.ad73c2e6c17b.js';
import './message-tutorial.129a1ac12232.js';
import './message-tutorial-alternative.00c7a3a8e1e8.js';

/* other */
import './utils.147fef576016.js';
import './inventory.212a7cd966f3.js';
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
import './reward-system.1db2161125a4.js';
import './reward-application.0acfb690db72.js';
import './detect-offscreen.d7e34e9fa86b.js';
import './dynamic-document-title.f0828c5d0cf0.js';
import './innovations-system.b2a8c197b46e.js';
import './tracking-system.242d0eeff262.js';
import './ultimate-building-system.bec1ed85ddae.js';
import './visitor-system.4dc74710eb66.js';
import './visitor-unlock.c4252c5827dd.js';
import './text-manufactory.2ad4f3954287.js';
import './atlas-lookup.6b37ed0bd2ef.js';
import './option-hide-castle-key-in-url.44eaee33aa5c.js';
import './adventure-party-presets.3f3997556810.js';

/* UI Elements */
import {UIElementRegistry} from './ui-element-registry.b6f37d6e154c.js';
import {UIPositionManager} from './ui-position-manager.8acc4620256e.js';
import {UISizeManager} from './ui-size-manager.f9723410e648.js';
import './ui-html.deb034b8b25e.js';
import './ui-element.a3f954a294d3.js';
import './ui-element-credits.6daf5e83f1b3.js';
import './ui-element-help.c37b6cc4c7f6.js';
import './ui-element-progress.bb378f43f36d.js';
import './ui-element-options.7ed5e5fcf5a8.js';
import './ui-element-options-export-import.3d6f802f3325.js';
import './ui-element-options-customization.d95cc9251a76.js';
import './ui-element-options-mods.42f09966f4d2.js';
import './ui-element-message.e8bf6181bf7a.js';
import './ui-element-undocked-tooltip.e4223d3c1c16.js';
import './ui-element-person-profile.c2c74e40c176.js';
import './ui-element-person-profile-color-picker.96906fa34335.js';
import './ui-element-person-roster.a26a6de5d4cb.js';
import './ui-element-castle-namer.2aaf8c31ff27.js';
import './ui-element-adventure.b7aa6dc352f7.js';
import './ui-element-adventure-clouds.c1292eb260f8.js';
import './ui-element-adventure-party.dac46f7ba604.js';
import './ui-element-adventure-modal.9feb0477e56d.js';
import './ui-element-adventure-outcome.466ebf411b35.js';
import './ui-element-visitor-trading-screen.a6d66c26fdf6.js';
import './overworld-structures-upgrade-control.0cea10137e2d.js';
import './ui-element-overworld-structure.b1fbfffd434f.js';
import './ui-element-person-pending.3686640b0cf2.js';

/* UI Behaviors */
import './ui-behavior-drag.abb8c2819c2c.js';
import './ui-behavior-locate.0782372fd87a.js';
import './ui-behavior-minimize.47b5cd7b5418.js';
import './ui-behavior-pin.408e09d3bd95.js';
import './ui-behavior-resize.a0935f9ed8b8.js';

/* UI Components */
import './ui-component.569fb224d1b4.js';
import './ui-component-color-picker.1159c83cec2d.js';
import './ui-component-hourglass.c996d528c9ce.js';
import './ui-component-person-slot-group.f4cf33491816.js';

/* UI Other */
import './overworld-animated-banner.0be2a7e2d011.js';
import './ui-onboarding-arrows.51112a1fb6fa.js';
import './topscreen-bar.59fe0e4d11b2.js';
import './tooltips.3e23ebb1c378.js';
import './cursor-enrichment.e32822ecea06.js';
import './cursor-enrichment-providers.491c4393f613.js';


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
