import {Adventures, PartyPresets, Persons, UnlockedFeatures} from './state.db96310d5d48.js';
import {createImage, resourceIcon} from './ui-html.deb034b8b25e.js';
import {calculateAdventureOutcomeThreshold} from './adventure-outcome-state.3fad29050fb2.js';
import {UIElement, createUIElement, setSingletonUIElement, getUIElementsOfType} from './ui-element.a3f954a294d3.js';
import {UIHourglass} from "./ui-component-hourglass.c996d528c9ce.js";
import {createRewardDisplay, buildRewardObjects} from './reward-system.1db2161125a4.js';
import {PrefabAdventures, PrefabPersons, Resources, Traits} from './_game-data.edf2159c5424.js';
import {applyPartyPreset, deletePartyPreset, presetAvailability, presetPersonsForAdventure, savePartyPreset} from './adventure-party-presets.3f3997556810.js';
import {hasPrimaryModifier} from './input-hints.139fda7e2897.js';
import {canPersonBeAssignedAsAdventurer, canPersonJoinAdventure, trySetPersonAssignmentAsAdventurer} from './person-assignment-adventure.b5d604cc62c3.js';
import {adventurePersonSlotCount, adventurePersonSlots, planAdventurePersonSlotAssignment} from './person-slots.85d2026f0bfb.js';
import {personSlotIndexAt, updatePersonSlotsInGroup} from './person-slot-placement.788e38629a59.js';
import {mountPersonSlotGroup} from './ui-component-person-slot-group.f4cf33491816.js';
import {t} from './i18n.8124385e0815.js';

function getDifficultyLabel(difficulty) {
    return t(`ui.difficulty.${difficulty}`, null, difficulty.charAt(0).toUpperCase() + difficulty.slice(1));
}

/* Native disabled buttons swallow mouse events, so a right click on one would
 * open the browser context menu instead of reaching the window handler that
 * closes it. The modal therefore marks its buttons aria-disabled and blocks
 * the action in the click handler. */
function isAdventureButtonDisabled(button) {
    return button.hasAttribute('disabled') || button.getAttribute('aria-disabled') === 'true';
}


const body = document.getElementsByTagName("body")[0];
const topscreenBar = document.getElementById("topscreen-bar");

function adventureDetailsSvg() { return `<?xml version="1.0" encoding="UTF-8"?>
<svg width="100%" version="1.1" viewBox="0 0 80 35" xml:space="preserve" xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink">
  <defs>
    <pattern id="g" xlink:href="#b" patternTransform="matrix(.098038 .097442 -.098038 .097442 .60365 1.1053)" preserveAspectRatio="xMidYMid" />
    <linearGradient id="a">
      <stop stop-color="#fff" offset="0"/>
      <stop stop-color="#fff" stop-opacity="0" offset="1" />
    </linearGradient>
    <pattern id="h" xlink:href="#b" patternTransform="matrix(.098038 .097442 -.098038 .097442 .60365 6.397)" preserveAspectRatio="xMidYMid" />
    <pattern id="i" xlink:href="#b" patternTransform="matrix(.098038 .097442 -.098038 .097442 .60365 3.7511)" preserveAspectRatio="xMidYMid" />
    <pattern id="b" width="4.8" xlink:href="#j" patternTransform="matrix(.028284 .028284 -.028284 .028284 0 0)" preserveAspectRatio="xMidYMid" />
    <pattern id="j" width="3" height="10" fill="#ffffff" patternTransform="scale(2)" patternUnits="userSpaceOnUse" preserveAspectRatio="xMidYMid">
      <rect width="2" height="10" />
    </pattern>
    <radialGradient id="f" cx="25.875" cy="8.3592" r="1.9823" gradientTransform="matrix(1.8354 2.2265 -2.2968 1.8933 -11.993 -72.394)" gradientUnits="userSpaceOnUse">
      <stop stop-color="#fff" offset="0" />
      <stop stop-color="#fff" stop-opacity="0" offset="1" />
    </radialGradient>
    <radialGradient id="e" cx="25.639" cy="11.069" r="1.0852" gradientTransform="matrix(8.5284 5.8231 -2.8419 4.1622 -131.4 -182.8)" gradientUnits="userSpaceOnUse">
      <stop stop-color="#fff" offset="0" />
      <stop stop-color="#fff" stop-opacity="0" offset="1" />
    </radialGradient>
    <radialGradient id="d" cx="25.655" cy="16.684" r="1.0852" gradientTransform="matrix(6.5068 1.5501 -1.7682 7.4223 -81.569 -132.83)" gradientUnits="userSpaceOnUse" xlink:href="#a" />
    <linearGradient id="l" x1="25.502" x2="26.666" y1="13.834" y2="13.834" gradientTransform="matrix(3.4451 0 0 3.4451 -32.522 -26.094)" gradientUnits="userSpaceOnUse" xlink:href="#a" />
    <linearGradient id="k" x1="25.502" x2="26.666" y1="13.834" y2="13.834" gradientTransform="matrix(-3.4451 0 0 3.4451 167.77 -26.094)" gradientUnits="userSpaceOnUse" xlink:href="#a" />
    <radialGradient id="c" cx="25.655" cy="16.684" r="1.0852" gradientTransform="matrix(-6.5068 1.5501 1.7682 7.4223 216.81 -132.78)" gradientUnits="userSpaceOnUse" xlink:href="#a" />
  </defs>
  <g class="win-chance-area" fill="none" stroke-linejoin="round"  data-tooltip-is-trivial="true" data-tooltip="${t('ui.adventure.winChanceTooltip')}">
    <path class="open-circle" d="m65.197 29.711c-3.2973-0.97829-6.0858-4.0921-6.0858-8.148 0-4.6917 3.8034-8.4951 8.4951-8.4951s8.4951 3.8034 8.4951 8.4951c0 4.0611-2.7941 7.1717-6.0864 8.1482" stroke="#fff" stroke-linecap="round" stroke-width=".91151" style="paint-order:stroke fill markers" />
    <path class="connection-forage" d="m55.367 21.582h3.9757" stroke="url(#l)" stroke-width="2.6434" style="paint-order:stroke fill markers" />
    <path class="connection-build" d="m55.36 12.467c4.5294-0.03934 6.3185 3.0917 6.3185 3.0917" stroke="url(#e)" stroke-width="2.6434" style="paint-order:stroke fill markers" />
    <path class="connection-trait" style="pointer-events:none" transform="matrix(3.4451 0 0 3.4451 .4734 0)" d="m15.898 1.0044c2.9116-0.00375 3.5547 1.8967 3.5914 2.7928" stroke="url(#f)" stroke-width=".76729" style="paint-order:stroke fill markers" />
    <path class="connection-build" d="m55.36 30.711c4.5294 0.03934 6.3185-3.0917 6.3185-3.0917" stroke="url(#d)" stroke-width="2.6434" style="paint-order:stroke fill markers" />
    <path class="connection-money-albus" d="m79.878 21.582h-3.9757" stroke="url(#k)" stroke-width="2.6434" style="paint-order:stroke fill markers" />
    <path class="connection-money-florin" d="m79.883 30.763c-4.5294 0.03934-6.3185-3.0917-6.3185-3.0917" stroke="url(#c)" stroke-width="2.6434" style="paint-order:stroke fill markers" />
    <text x="67.5" y="24" class="win-chance" fill="#ffffff">0</text>
    <text x="66.041809" y="31.531366" font-family="'Indie Flower'" font-size="4.7237px" letter-spacing="0px" stroke="#ffffff" stroke-width=".3646" style="line-height:1.2;paint-order:stroke fill markers" xml:space="preserve">
      <tspan x="66.041809" y="31.531366" fill="#ffffff" font-family="Pangolin" font-size="4.7237px" stroke="none" stroke-width=".3646">%</tspan>
    </text>
  </g>
  <g class="bar-work" transform="translate(.17759 .45205)"  data-tooltip-is-trivial="true" data-tooltip="${t('ui.adventure.skillRequired.work')}">
    <path class="bar-outline" d="m3.8511 27.143a3.1008 3.1008 0 0 0-3.0995 3.0995 3.1008 3.1008 0 0 0 3.0995 3.1013 3.1008 3.1008 0 0 0 2.9357-2.1168h48.191v-1.9904h-48.194a3.1008 3.1008 0 0 0-2.9321-2.0936z" stroke="#fff" stroke-linecap="square" stroke-linejoin="round" stroke-width="1.412" style="paint-order:markers stroke fill" />
    <path class="fill-initial-circle" d="m3.8305 27.073c-1.7389 7.35e-4 -3.1484 1.4102-3.1491 3.1491-2.5936e-4 1.7396 1.4095 3.1502 3.1491 3.1509 1.3529-0.0021 2.5534-0.8677 2.9827-2.1506l-0.00351-2.0222c-0.43697-1.2724-1.6337-2.1269-2.9791-2.1271z" fill="#43b3be" style="paint-order:markers stroke fill" />
    <rect class="fill-bar-preview" x="6.4958" y="29.129" width="48.6" height="2.2804" fill="#ffc957" style="paint-order:stroke fill markers" />
    <rect class="fill-bar" x="6.4958" y="29.129" width="48.6" height="2.2804" fill="#43b3be" style="paint-order:stroke fill markers" />
    <rect class="block-pattern" x="6.4958" y="29.129" width="48.6" height="2.2804" fill="url(#g)" style="paint-order:stroke fill markers" />
    <path d="m2.5931 30.445-0.71326-0.71326 0.71326-0.71326 0.71326 0.71326zm0.64011 1.7557v-0.91444q-0.27891-0.023082-0.55324-0.066283-0.27433-0.043443-0.54409-0.11658l0.091453-0.36578q0.38406 0.10518 0.77042 0.144 0.38635 0.03886 0.78413 0.03886 0.39778 0 0.78413-0.03886 0.38635-0.03886 0.77042-0.144l0.091467 0.36578q-0.26975 0.07314-0.54409 0.11658-0.27433 0.04344-0.55324 0.06628v0.91444zm-0.64011-2.2678 0.20119-0.20119-0.20119-0.20119-0.20119 0.20119zm1.1888-0.47551q-0.22862 0-0.38864-0.16002t-0.16002-0.38864q0-0.22862 0.16002-0.38864 0.16002-0.16002 0.38864-0.16002t0.38864 0.16002q0.16002 0.16002 0.16002 0.38864 0 0.22862-0.16002 0.38864-0.16002 0.16002-0.38864 0.16002zm0 1.2802q-0.15086 0-0.25831-0.10745-0.10745-0.10745-0.10745-0.25831 0-0.15089 0.10745-0.25831 0.10745-0.10745 0.25831-0.10745 0.15089 0 0.25831 0.10745 0.10745 0.10745 0.10745 0.25831 0 0.1509-0.10745 0.25831-0.10745 0.10745-0.25831 0.10745zm0-1.646q0.077756 0 0.13029-0.05257 0.052572-0.05257 0.052572-0.13029 0-0.07776-0.052572-0.13029-0.052572-0.05257-0.13029-0.05257t-0.13029 0.05257-0.052572 0.13029q0 0.07772 0.052572 0.13029 0.052572 0.05257 0.13029 0.05257zm0.92358 1.2802-0.31092-0.54866 0.31092-0.54866h0.62182l0.31092 0.54866-0.31092 0.54866zm0.21032-0.36577h0.20119l0.10056-0.1829-0.10056-0.1829h-0.20119l-0.1006 0.1829z" fill="#fff" stroke-width=".022788" />
    <g class="thumb"  data-tooltip-is-trivial="true" data-tooltip="${t('ui.adventure.thumb.work')}">
      <path class="thumb-outline" d="m31.762 31.459c-0.1594 0.37686-0.39005 0.71624-0.67507 1.0013s-0.6244 0.51567-1.0013 0.67507c-0.37686 0.1594-0.7912 0.24754-1.2261 0.24754s-0.84926-0.08814-1.2261-0.24754c-0.37686-0.1594-0.71624-0.39005-1.0013-0.67507s-0.51567-0.6244-0.67507-1.0013m0-2.4522c0.1594-0.37686 0.39005-0.71625 0.67507-1.0013 0.28502-0.28502 0.6244-0.51567 1.0013-0.67507 0.37686-0.1594 0.7912-0.24754 1.2261-0.24754s0.84926 0.08814 1.2261 0.24754c0.37686 0.1594 0.71625 0.39005 1.0013 0.67507 0.28502 0.28502 0.67507 1.0013 0.67507 1.0013" fill="none" stroke="#fff" stroke-linejoin="round" stroke-width=".912" style="paint-order:stroke fill markers" />
      <circle class="fill-thumb" cx="28.847" cy="30.221" r="3.15" style="paint-order:stroke fill markers" />
      <path class="check" d="m28.442 31.419-1.1098-1.1098 0.27746-0.27746 0.83238 0.83238 1.7864-1.7864 0.27746 0.27746z" fill="#fff" />
      <path class="cross" d="m27.449 31.943-0.33348-0.33348 1.3339-1.3339-1.3339-1.3339 0.33348-0.33348 1.3339 1.3339 1.3339-1.3339 0.33348 0.33348-1.3339 1.3339 1.3339 1.3339-0.33348 0.33348-1.3339-1.3339z" fill="#fff" stroke-width=".022788" />
    </g>
  </g>
  <g class="bar-forage" transform="translate(.17759 -2.1938)"  data-tooltip-is-trivial="true" data-tooltip="${t('ui.adventure.skillRequired.forage')}">
    <path class="bar-outline" d="m3.8511 20.674a3.1008 3.1008 0 0 0-3.0995 3.0995 3.1008 3.1008 0 0 0 3.0995 3.1013 3.1008 3.1008 0 0 0 2.9357-2.1168h48.191v-1.9904h-48.194a3.1008 3.1008 0 0 0-2.9321-2.0936z" stroke="#fff" stroke-linecap="square" stroke-linejoin="round" stroke-width="1.412" style="paint-order:markers stroke fill" />
    <path class="fill-initial-circle" d="m3.8305 20.604c-1.7389 7.35e-4 -3.1484 1.4102-3.1491 3.1491-2.5936e-4 1.7396 1.4095 3.1502 3.1491 3.1509 1.3529-0.0021 2.5534-0.8677 2.9827-2.1506l-0.00351-2.0222c-0.43697-1.2724-1.6337-2.1269-2.9791-2.1271z" fill="#43b3be" style="paint-order:markers stroke fill" />
    <rect class="fill-bar-preview" x="6.4958" y="22.66" width="48.6" height="2.2804" fill="#ffc957" style="paint-order:stroke fill markers" />
    <rect class="fill-bar" x="6.4958" y="22.66" width="48.6" height="2.2804" fill="#43b3be" style="paint-order:stroke fill markers" />
    <rect class="block-pattern" x="6.4958" y="22.66" width="48.6" height="2.2804" fill="url(#i)" style="paint-order:stroke fill markers" />
    <path d="m2.9308 25.392v-0.68324h-1.1957l0.65762-1.0249h-0.31602l1.1957-1.7081 0.51243 0.73448 0.51243-0.73448 1.1957 1.7081h-0.31598l0.65762 1.0249h-1.1957v0.68324h-0.68324v-0.68324h-0.34161v0.68324zm1.6611-1.0249h0.61919l-0.66189-1.0249h0.28611l-0.53805-0.76864-0.3032 0.43129 0.474 0.67897h-0.31598zm-2.2333 0h1.8277l-0.66189-1.0249h0.28611l-0.53805-0.76864-0.53805 0.76864h0.28611zm0 0h0.66189-0.28611 1.0761-0.28611 0.66189zm2.2333 0h-0.43984 0.31598-0.474 0.84124-0.28611 0.66189zm-0.63627 0.34162h0.68324z" fill="#fff" stroke-width=".022788" />
    <g class="thumb"  data-tooltip-is-trivial="true" data-tooltip="${t('ui.adventure.thumb.forage')}">
      <path class="thumb-outline" d="m31.75 25.013c-0.1594 0.37686-0.39005 0.71624-0.67507 1.0013s-0.6244 0.51567-1.0013 0.67507c-0.37686 0.1594-0.7912 0.24754-1.2261 0.24754s-0.84926-0.08814-1.2261-0.24754c-0.37686-0.1594-0.71624-0.39005-1.0013-0.67507s-0.51567-0.6244-0.67507-1.0013m0-2.4522c0.1594-0.37686 0.39005-0.71625 0.67507-1.0013 0.28502-0.28502 0.6244-0.51567 1.0013-0.67507 0.37686-0.1594 0.7912-0.24754 1.2261-0.24754s0.84926 0.08814 1.2261 0.24754c0.37686 0.1594 0.71625 0.39005 1.0013 0.67507 0.28502 0.28502 0.67507 1.0013 0.67507 1.0013" fill="none" stroke="#fff" stroke-linejoin="round" stroke-width=".912" style="paint-order:stroke fill markers" />
      <circle class="fill-thumb" cx="28.847" cy="23.786" r="3.15" style="paint-order:stroke fill markers" />
      <path class="check" d="m28.442 24.949-1.1098-1.1098 0.27746-0.27746 0.83238 0.83238 1.7864-1.7864 0.27746 0.27746z" fill="#fff" />
      <path class="cross" d="m27.449 25.474-0.33348-0.33348 1.3339-1.3339-1.3339-1.3339 0.33348-0.33348 1.3339 1.3339 1.3339-1.3339 0.33348 0.33348-1.3339 1.3339 1.3339 1.3339-0.33348 0.33348-1.3339-1.3339z" fill="#fff" stroke-width=".022788" />
    </g>
  </g>
  <g class="bar-build" transform="translate(.17759 -4.8396)"  data-tooltip-is-trivial="true" data-tooltip="${t('ui.adventure.skillRequired.build')}">
    <path class="bar-outline" d="m3.8511 14.205a3.1008 3.1008 0 0 0-3.0995 3.0995 3.1008 3.1008 0 0 0 3.0995 3.1013 3.1008 3.1008 0 0 0 2.9357-2.1168h48.191v-1.9904h-48.194a3.1008 3.1008 0 0 0-2.9321-2.0936z" stroke="#fff" stroke-linecap="square" stroke-linejoin="round" stroke-width="1.412" style="paint-order:markers stroke fill" />
    <path class="fill-initial-circle" d="m3.8305 14.134c-1.7389 7.36e-4 -3.1484 1.4102-3.1491 3.1491-2.5936e-4 1.7396 1.4095 3.1502 3.1491 3.1509 1.3529-0.0021 2.5534-0.8677 2.9827-2.1506l-0.00351-2.0222c-0.43697-1.2724-1.6337-2.1269-2.9791-2.1271z" fill="#43b3be" style="paint-order:markers stroke fill" />
    <rect class="fill-bar-preview" x="6.4958" y="16.191" width="48.6" height="2.2804" fill="#ffc957" style="paint-order:stroke fill markers" />
    <rect class="fill-bar" x="6.4958" y="16.191" width="48.6" height="2.2804" fill="#43b3be" style="paint-order:stroke fill markers" />
    <rect class="block-pattern" x="6.4958" y="16.191" width="48.6" height="2.2804" fill="url(#h)" style="paint-order:stroke fill markers" />
    <path d="m2.6675 19.074-0.053089-0.46711 0.60512-1.6667q0.079616 0.07431 0.17253 0.12475 0.092879 0.05044 0.19906 0.07696l-0.58389 1.603zm2.2294 0-0.33972-0.32911-0.58389-1.603q0.10618-0.02653 0.19906-0.07696 0.092879-0.05044 0.17253-0.12475l0.60512 1.6667zm-1.1147-2.1232q-0.26541 0-0.45119-0.18579-0.18579-0.18579-0.18579-0.45119 0-0.20702 0.11944-0.36892 0.11944-0.16188 0.3052-0.22558v-0.46711h0.42465v0.46711q0.18579 0.0637 0.3052 0.22558 0.11944 0.16188 0.11944 0.36892 0 0.26541-0.18579 0.45119-0.18579 0.18579-0.45119 0.18579zm0-0.42465q0.090227 0 0.15127-0.06105 0.061047-0.06105 0.061047-0.15127 0-0.09023-0.061047-0.15127-0.061047-0.06105-0.15127-0.06105-0.090227 0-0.15127 0.06105-0.061047 0.06105-0.061047 0.15127 0 0.09023 0.061047 0.15127 0.061047 0.06105 0.15127 0.06105z" fill="#fff" stroke-width=".022788" />
    <g class="thumb"  data-tooltip-is-trivial="true" data-tooltip="${t('ui.adventure.thumb.build')}">
      <path class="thumb-outline" d="m31.762 18.519c-0.1594 0.37686-0.39005 0.71624-0.67507 1.0013s-0.6244 0.51567-1.0013 0.67507c-0.37686 0.1594-0.7912 0.24754-1.2261 0.24754s-0.84926-0.08814-1.2261-0.24754c-0.37686-0.1594-0.71624-0.39005-1.0013-0.67507s-0.51567-0.6244-0.67507-1.0013m0-2.4522c0.1594-0.37686 0.39005-0.71625 0.67507-1.0013 0.28502-0.28502 0.6244-0.51567 1.0013-0.67507 0.37686-0.1594 0.7912-0.24754 1.2261-0.24754s0.84926 0.08814 1.2261 0.24754c0.37686 0.1594 0.71625 0.39005 1.0013 0.67507 0.28502 0.28502 0.67507 1.0013 0.67507 1.0013" fill="none" stroke="#fff" stroke-linejoin="round" stroke-width=".912" style="paint-order:stroke fill markers" />
      <circle class="fill-thumb" cx="28.847" cy="17.282" r="3.15" style="paint-order:stroke fill markers" />
      <path class="check" d="m28.442 18.48-1.1098-1.1098 0.27746-0.27746 0.83238 0.83238 1.7864-1.7864 0.27746 0.27746z" fill="#fff" />
      <path class="cross" d="m27.449 19.005-0.33348-0.33348 1.3339-1.3339-1.3339-1.3339 0.33348-0.33348 1.3339 1.3339 1.3339-1.3339 0.33348 0.33348-1.3339 1.3339 1.3339 1.3339-0.33348 0.33348-1.3339-1.3339z" fill="#fff" stroke-width=".022788" />
    </g>
  </g>
  <g class="traits-icon"  data-tooltip-is-trivial="true" data-tooltip="${t('ui.adventure.traitsTooltip')}">
    <circle class="traits-circle" cx="51.992" cy="3.5566" r="3.1008" stroke="#fff" stroke-linecap="round" stroke-linejoin="round" stroke-width=".91151" style="paint-order:stroke fill markers" />
    <path class="traits-star" d="m50.771 5.3115 0.46302-1.5081-1.2171-0.97896h1.5081l0.47625-1.4817 0.47625 1.4817h1.5081l-1.2303 0.97896 0.46302 1.5081-1.2171-0.93927z" fill="#fff" />
  </g>
  <foreignObject x="0" y="0" width="47" height="7">
    <xhtml:div class="helpful-traits">
        Demo test
    </xhtml:div>
  </foreignObject>
</svg>`; }

let barWidth;

function escapeHtml(value) {
    return String(value ?? '').replace(/[&<>"']/g, character => ({
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#39;'
    })[character]);
}

class UiElementAdventuresModal extends UIElement {
    constructor(options = {}) {
        super({
            width: window.innerWidth,
            height: window.innerHeight,
            minWidth: window.innerWidth,
            minHeight: window.innerHeight,
            draggable: false,
            resizable: false,
            minimizable: false,
            pinnable: false,
            closable: true,
            locatable: false,
            fullscreen: true,
            rootClass: 'modal-view',
            contentClass: 'adventures-modal-content',
            ...options
        });

        this.adventureId = options.contentState.adventureId;
        this.contentState = options.contentState;
        this.hourGlass = null;
        this._renderId = 0;

        document.dispatchEvent(new CustomEvent('OnAdventureModalOpened', {detail: {adventureId: this.adventureId}}));

        setSingletonUIElement('UiElementAdventuresModal');
        this.setupContent();
        this.setupContent = this.setupContent.bind(this);
        document.addEventListener('OnAdventureStarted', this.setupContent);
        document.addEventListener('OnAdventureFinished', this.setupContent);
        document.addEventListener('OnAdventureRequestAbort', this.setupContent);
        document.addEventListener('OnPersonAssignedAsAdventurer', this.setupContent);
        document.addEventListener('OnPersonUnassigned', this.setupContent);
        this._updateHourglassFlipsCounter = this._updateHourglassFlipsCounter.bind(this);
        document.addEventListener('OnTick', this._updateHourglassFlipsCounter);

        this._checkForClicks = this._checkForClicks.bind(this);
        this.contentArea.addEventListener('click', this._checkForClicks);

        this._checkForPresetHover = this._checkForPresetHover.bind(this);
        this.contentArea.addEventListener('mouseover', this._checkForPresetHover);
        this.contentArea.addEventListener('mouseout', this._checkForPresetHover);

        this._hoveredPresetId = null;
        this._checkForPresetModifier = this._checkForPresetModifier.bind(this);
        document.addEventListener('keydown', this._checkForPresetModifier);
        document.addEventListener('keyup', this._checkForPresetModifier);

        this._checkForEnter = this._checkForEnter.bind(this);
        document.addEventListener('keydown', this._checkForEnter);

        this._checkForInputChange = this._checkForInputChange.bind(this);
        this.contentArea.addEventListener('change', this._checkForInputChange);

        window.UIPositionManager.constrainUIelement(this);
        body.classList.add('adventure-modal-open');
        this._hadResourcesShown = topscreenBar.classList.contains('menu-resources');
        topscreenBar.classList.add('menu-people');
        topscreenBar.classList.remove('menu-resources');
        topscreenBar.classList.remove('minimized');
    }

    setupContent() {

        const adventure = Adventures[this.adventureId];
        if (!adventure)
            return;

        // Several events can call setupContent synchronously for one action
        // (e.g. applying a preset unassigns and assigns every person), so
        // only the last render is allowed to mount the hourglass.
        const renderId = ++this._renderId;

        if (this.hourGlass) {
            this.hourGlass.destroy();
            const index = this.components.indexOf(this.hourGlass);
            if (index !== -1)
                this.components.splice(index, 1);
            this.hourGlass = null;
        }

        const missingPersonCount = adventure.requiredPersons - adventure.assignedPersonIds.length;
        const isMinor = adventure.type === 'minor';
        const bannerDifficulty = isMinor ? 'regular' : adventure.difficulty;
        const prefab = isMinor ? PrefabAdventures[this.adventureId] : adventure.prefab;
        const minutes = isMinor ? Math.ceil(adventure.duration / 60) : Math.round(PrefabAdventures[this.adventureId].duration / 60);

        let minorPoiRewards = [];
        if (isMinor && prefab && prefab.possibleRewardsBase) {
            minorPoiRewards = buildRewardObjects(prefab.possibleRewardsBase, {
                getRecipient: () => adventure.assignedPersonIds[0] || null
            });
        }
        const rewardDisplay = isMinor ? createRewardDisplay(minorPoiRewards) : '';
        const emptySlotTooltip = (adventure.state === 'unstaged' || adventure.state === 'staged')
            ? t('ui.adventure.assignAdventurer')
            : null;
        const slotCount = adventurePersonSlotCount(adventure);
        const optionIsLockedByState = adventure.state === 'started' || adventure.state === 'completed';
        const optionLock = optionKey => {
            const reason = adventure.disallowedAdventureOptions?.[optionKey];
            return {
                disabled: optionIsLockedByState || Boolean(reason) ? 'disabled' : '',
                labelClass: reason ? ' locked' : '',
                tooltip: reason ? ` data-tooltip="${escapeHtml(reason)}"` : ''
            };
        };
        const longLock = optionLock('extra-long');
        const rationsLock = optionLock('extra-rations');
        const albusLock = optionLock('extra-albus');
        const florinLock = optionLock('extra-florin');
        let adventureDetails = `                                
            <div class="adventure-details">
                ${adventureDetailsSvg()}
                <div class="option-list">
                    <label class="label-adv-option-extra-long${longLock.labelClass}"${longLock.tooltip} for="adv-option-extra-long-${this.adventureId}">
                        <input class="adventure-action adventure-action-toggle-extra-long" type="checkbox" id="adv-option-extra-long-${this.adventureId}" name="adv-option-extra-long-${this.adventureId}" value="Search Every Nook and Cranny" ${adventure.optionExtraLong ? 'checked' : ''} ${longLock.disabled}>
                        <img src="images/icon-hourglass-check.svg"/>
                    </label>
                    <label class="label-adv-option-extra-rations${rationsLock.labelClass}"${rationsLock.tooltip} for="adv-option-extra-rations-${this.adventureId}">
                        <input class="adventure-action adventure-action-toggle-rations" type="checkbox" id="adv-option-extra-rations-${this.adventureId}" name="adv-option-extra-rations-${this.adventureId}" value="Use Travel Rations" ${adventure.optionExtraRations ? 'checked' : ''} ${rationsLock.disabled}>
                        <img src="images/webp/resource-travel-rations.webp"/>
                    </label>
                    <label class="label-adv-option-extra-albus${albusLock.labelClass}"${albusLock.tooltip} for="adv-option-extra-albus-${this.adventureId}">
                        <input class="adventure-action adventure-action-toggle-albus" type="checkbox" id="adv-option-extra-albus-${this.adventureId}" name="adv-option-extra-albus-${this.adventureId}" value="Allocate Additional Budget" ${adventure.optionExtraAlbus ? 'checked' : ''} ${albusLock.disabled}>
                        <img src="images/webp/resource-money-albus.webp"/>
                    </label>
                    <label class="label-adv-option-extra-florin${florinLock.labelClass}"${florinLock.tooltip} for="adv-option-extra-florin-${this.adventureId}">
                        <input class="adventure-action adventure-action-toggle-florin" type="checkbox" id="adv-option-extra-florin-${this.adventureId}" name="adv-option-extra-florin-${this.adventureId}" value="Allocate Additional Budget" ${adventure.optionExtraFlorin ? 'checked' : ''} ${florinLock.disabled}>
                        <img src="images/webp/resource-money-florin.webp"/>
                    </label>
                </div>
            </div>`;

        if (!UnlockedFeatures.includes('adventure-details'))
            adventureDetails = t('ui.adventure.assignDrag');

        this.contentArea.innerHTML = `
            <div class="adventure-modal report-design-default difficulty-${isMinor ? 'regular' : adventure.difficulty} ${isMinor ? 'minor-loot' : 'expected-loot-' + adventure.expectedLootAmount} adventure-state-${adventure.state}" data-drop-zone-id="${this.adventureId}">

                <div class="adventure-modal-slots">
                    <div data-person-slot-placeholder data-slot-count="${slotCount}"></div>
                </div>

                <div class="adventure-modal-inner">
                    ${!isMinor ? createImage(adventure.currentPreviewImage, '', '') : ''}
                    <div class="adventure-modal-banner" data-tooltip="${t('ui.general.difficulty', {difficulty: getDifficultyLabel(bannerDifficulty)})}"></div>
                    <div class="adventure-modal-content">
                        <div class="adventure-modal-headline">
                            <h2>${isMinor ? prefab.names[0] : adventure.currentName}</h2>
                            <div class="adventure-modal-skills">
                                <div class="required-persons-display">
                                    ${Array(slotCount).fill(resourceIcon(Resources.bedsUsage, '', false)).join('')}
                                </div>
                                <p class="icon-prefix-hourglass">${minutes}</p>
                                ${isMinor ? '' : '<div class="loot-scale"></div>'}
                            </div>
                        </div>
                        <div class="adventure-modal-desc">
                            ${isMinor ? `
                                ${rewardDisplay}
                            ` : `
                                ${adventureDetails}
                            `}
                        </div>
                    </div>
                </div>

                <div class="adventure-modal-buttons-time-wrap">
                    <div class="adventure-modal-buttons">
                        ${(adventure.state === 'unstaged' || adventure.state === 'staged') ? `
                            <button class="adventure-action adventure-action-start push-button" data-prefab-id="${this.adventureId}" data-tooltip-is-trivial="true" data-tooltip="${isMinor ? t('ui.adventure.startMinorTooltip') : t('ui.adventure.startTooltip')}" ${(missingPersonCount > 0) ? 'aria-disabled="true" tabindex="-1"' : ''}>
                                <span>${(missingPersonCount <= 0) ? t('ui.adventure.start') : t('ui.adventure.assignMore', {count: missingPersonCount})}</span>
                            </button>
                        ` : ''}
                        ${adventure.state === 'started' ? `
                            <button class="adventure-action adventure-action-abort push-button" data-prefab-id="${this.adventureId}" data-tooltip-is-trivial="true" data-tooltip="${isMinor ? t('ui.adventure.abortMinorTooltip') : t('ui.adventure.abortTooltip')}">
                                <span>${isMinor ? t('ui.adventure.abort') : t('ui.adventure.abortStarted')}</span>
                            </button>
                        ` : ''}
                        ${adventure.state === 'completed' ? `
                            <button class="adventure-action adventure-action-claim push-button" data-prefab-id="${this.adventureId}" data-tooltip-is-trivial="true" data-tooltip="${t('ui.adventure.claimButtonTooltip')}" ${(adventure.state !== 'completed') ? 'disabled' : ''}>
                                <span>${t('ui.adventure.readReport')}</span>
                            </button>
                        ` : ''}
                    </div>
                    <div class="adventure-modal-time">
                        <div class="adventure-hourglass-flips-remaining">${minutes > 1 ? minutes + '×' : ''}</div>
                        <div class="adventure-modal-hourglass-wrap"><div class="adventure-modal-hourglass"></div></div>
                    </div>
                </div>

                ${this._createPresetBarHtml(adventure)}

            </div>

        `;

        const slotPlaceholder = this.contentArea.querySelector('[data-person-slot-placeholder]');
        if (slotPlaceholder) {
            this.slotGroup = mountPersonSlotGroup(slotPlaceholder, {
                variant: 'adventure',
                emptySlotTooltip,
                personSlotValidator: personId => canPersonBeAssignedAsAdventurer(personId, this.adventureId),
                assignPerson: (personId, slotIndex) =>
                    trySetPersonAssignmentAsAdventurer(personId, this.adventureId, slotIndex)
            });
        }
        else {
            this.slotGroup = null;
        }

        this.updateAdventurePersonSlots();
        this._updateHourglassFlipsCounter();

        requestAnimationFrame(() => {
            if (renderId !== this._renderId)
                return;
            const rationsExtraProgress = (adventure.investedRations ?? 0) * 300 / 2 / adventure.requiredPersons;
            const cap = Math.floor(adventure.duration / 2);
            const progressOffset = Math.min(rationsExtraProgress, cap);

            const effectiveDuration = isMinor ? adventure.duration : adventure.duration - progressOffset;
            const effectiveProgress = isMinor ? adventure.timeProgress : adventure.timeProgress - progressOffset;

            this.hourGlass = this.mountComponent(UIHourglass, this.contentArea.querySelector('.adventure-modal-hourglass'), {
                progress: effectiveProgress,
                sandAmount: 60,
                duration: effectiveDuration,
                flippable: true,
                sandColor: (adventure.optionExtraRations ? '#42b2bd' : '#e8c168'),
                frameSrc: '/images/hourglass.png',
                startPaused: (adventure.state !== 'started')
            });
            if (adventure.state === 'started')
                this.hourGlass?.resume();
            else
                this.hourGlass?.pause();
        });

        requestAnimationFrame(() => {
            if (renderId !== this._renderId)
                return;
            if (!isMinor) {
                initializeSVG(adventure, this.adventureId);
                updateChanceDisplay(adventure);
                updateTraitsDisplay(adventure);
            }
        });
    }

    _createPresetBarHtml(adventure) {
        if (!UnlockedFeatures.includes('adventure-party-presets'))
            return '';

        const canEdit = adventure.state === 'staged';
        const presetButtons = (Array.isArray(PartyPresets) ? PartyPresets : []).map(preset => {
            const {available, total} = presetAvailability(preset, this.adventureId);
            const personNames = (Array.isArray(preset.personIds) ? preset.personIds : [])
                .map(personId => escapeHtml(Persons[personId]?.name ?? PrefabPersons[personId]?.name ?? personId))
                .join('<br>');
            return `
            <span class="adventure-preset">
                <button class="adventure-action adventure-action-apply-preset" data-preset-id="${escapeHtml(preset.id)}" ${canEdit ? '' : 'aria-disabled="true" tabindex="-1"'} data-tooltip-is-trivial="true" data-input-hints="presetAppend" data-tooltip="${t('ui.adventure.preset.partyMembers', {names: personNames})}">${escapeHtml(preset.name)} (${available}/${total})</button>
                <button class="adventure-action adventure-action-delete-preset" data-preset-id="${escapeHtml(preset.id)}" data-tooltip-is-trivial="true" data-tooltip="${t('ui.adventure.preset.delete')}" aria-label="${t('ui.adventure.preset.deleteAria', {name: escapeHtml(preset.name)})}">×</button>
            </span>
        `;
        }).join('');

        return `
            <div class="adventure-preset-bar">
                <div class="adventure-preset-list">
                    ${presetButtons || `<span class="adventure-preset-empty">${t('ui.adventure.preset.empty')}</span>`}
                </div>
                <div class="adventure-preset-save">
                    <input type="text" class="adventure-preset-name-input" maxlength="40" placeholder="${t('ui.adventure.preset.namePlaceholder')}" aria-label="${t('ui.adventure.preset.namePlaceholder')}" ${canEdit ? '' : 'disabled'}>
                    <button class="adventure-action adventure-action-save-preset" ${canEdit ? '' : 'aria-disabled="true" tabindex="-1"'} data-tooltip-is-trivial="true" data-tooltip="${t('ui.adventure.preset.saveTooltip')}">${t('ui.adventure.preset.save')}</button>
                </div>
            </div>`;
    }

    _renderPresetBar() {
        const adventure = Adventures[this.adventureId];
        const bar = this.contentArea.querySelector('.adventure-preset-bar');
        if (!adventure || !bar)
            return;
        this._clearPresetPreview();
        bar.outerHTML = this._createPresetBarHtml(adventure);
    }

    _saveCurrentPartyAsPreset() {
        const input = this.contentArea.querySelector('.adventure-preset-name-input');
        const adventure = Adventures[this.adventureId];
        if (!input || !adventure)
            return;
        const preset = savePartyPreset(input.value, adventure.assignedPersonIds);
        if (!preset)
            return;
        input.value = '';
        this._renderPresetBar();
    }

    _applyPreset(presetId, append = false) {
        if (!applyPartyPreset(presetId, this.adventureId, {append}))
            return;
        this._renderPresetBar();
    }

    _previewPreset(presetId, append = false) {
        const adventure = Adventures[this.adventureId];
        const preset = (Array.isArray(PartyPresets) ? PartyPresets : []).find(entry => entry.id === presetId);
        if (!adventure || !preset)
            return;
        let previewIds = presetPersonsForAdventure(preset, this.adventureId);
        if (append) {
            previewIds = previewIds
                .filter(personId => !adventure.assignedPersonIds.includes(personId))
                .slice(0, Math.max(0, adventure.requiredPersons - adventure.assignedPersonIds.length));
            previewIds = adventure.assignedPersonIds.concat(previewIds);
        }
        else {
            previewIds = previewIds.slice(0, adventure.requiredPersons);
        }
        updateSVG(adventure, previewIds);
        updateChanceDisplay(adventure, previewIds);
        updateTraitsDisplay(adventure, previewIds);
    }

    _clearPresetPreview() {
        this._hoveredPresetId = null;
        const adventure = Adventures[this.adventureId];
        if (!adventure)
            return;
        updateSVG(adventure);
        updateChanceDisplay(adventure);
        updateTraitsDisplay(adventure);
    }

    _checkForPresetHover(event) {
        const button = event.target.closest?.('.adventure-action-apply-preset');
        if (!button || !this.contentArea.contains(button) || isAdventureButtonDisabled(button))
            return;
        if (button.contains(event.relatedTarget))
            return;
        if (event.type === 'mouseover') {
            this._hoveredPresetId = button.dataset.presetId;
            this._previewPreset(button.dataset.presetId, hasPrimaryModifier(event));
        }
        else {
            this._clearPresetPreview();
        }
    }

    _checkForPresetModifier(event) {
        if (!this._hoveredPresetId)
            return;
        if (event.key !== 'Control' && event.key !== 'Meta')
            return;
        this._previewPreset(this._hoveredPresetId, hasPrimaryModifier(event));
    }

    _checkForEnter(event) {
        if (event.key !== 'Enter' || event.repeat)
            return;

        // A focused control keeps its own Enter behaviour (typing, toggling, native button click).
        if (event.target instanceof HTMLElement && event.target.closest('input, textarea, select, button, a, [contenteditable="true"]'))
            return;

        const startButton = this.contentArea.querySelector('.adventure-action-start');
        if (!startButton || isAdventureButtonDisabled(startButton))
            return;

        event.preventDefault();
        document.dispatchEvent(new CustomEvent('OnUIElementBtn', {detail: {target: startButton}}));
    }

    _deletePreset(presetId) {
        if (!deletePartyPreset(presetId))
            return;
        this._renderPresetBar();
    }

    _checkForClicks(event) {
        const btn = event.target.tagName === 'button' || event.target.closest('button');
        if (btn && !isAdventureButtonDisabled(btn)) {
            if (btn.classList.contains('adventure-action-save-preset')) {
                this._saveCurrentPartyAsPreset();
                return;
            }
            if (btn.classList.contains('adventure-action-apply-preset')) {
                this._applyPreset(btn.dataset.presetId, hasPrimaryModifier(event));
                return;
            }
            if (btn.classList.contains('adventure-action-delete-preset')) {
                this._deletePreset(btn.dataset.presetId);
                return;
            }
            document.dispatchEvent(new CustomEvent('OnUIElementBtn', {detail: {target: btn}}));
            if (btn.classList.contains('adventure-action-claim'))
                this.close();
        }
        else if (event.target === this.contentArea) {
                this.close();
        }
    }

    _checkForInputChange(event) {
        const checkbox = event.target.tagName === 'input' || event.target.closest('input');
        if (!checkbox)
            return;
        if (checkbox.hasAttribute('disabled'))
            return;

        const action = event.target.closest('.adventure-action') || event.target.closest('.adventure-action');
        if (!action)
            return;

        if (action.classList.contains('adventure-action-toggle-extra-long')){
            Adventures[this.adventureId].optionExtraLong = checkbox.checked;
            document.dispatchEvent(new CustomEvent('OnAdventureOptionChanged', { detail: {adventure: Adventures[this.adventureId], adventureId: this.adventureId, extraOptionChange: 'long'}}));
            this.setupContent();
        }
        else if (action.classList.contains('adventure-action-toggle-rations')){
            Adventures[this.adventureId].optionExtraRations = checkbox.checked;
            document.dispatchEvent(new CustomEvent('OnAdventureOptionChanged', { detail: {adventure: Adventures[this.adventureId], adventureId: this.adventureId, extraOptionChange: 'rations'}}));
            this.setupContent();
        }
        else if (action.classList.contains('adventure-action-toggle-albus')){
            Adventures[this.adventureId].optionExtraAlbus = checkbox.checked;
            document.dispatchEvent(new CustomEvent('OnAdventureOptionChanged', { detail: {adventure: Adventures[this.adventureId], extraOptionChange: 'albus'}}));
            this.setupContent();
        }
        else if (action.classList.contains('adventure-action-toggle-florin')){
            Adventures[this.adventureId].optionExtraFlorin = checkbox.checked;
            document.dispatchEvent(new CustomEvent('OnAdventureOptionChanged', { detail: {adventure: Adventures[this.adventureId], extraOptionChange: 'florin'}}));
            this.setupContent();
        }
    }

    _updateHourglassFlipsCounter() {
        const counter = this.contentArea.querySelector('.adventure-hourglass-flips-remaining');
        if (!counter) return;
        const adventure = Adventures[this.adventureId];
        if (!adventure) return;

        if (adventure.type === 'minor') {
            const remainingTime = Math.max(0, adventure.duration - adventure.timeProgress);
            const minutes = Math.ceil(remainingTime / 60);
            counter.innerText = (minutes > 1) ? minutes + '×' : '';
            return;
        }

        const rationsExtraProgress = (adventure.investedRations ?? 0) * 300 / 2 / adventure.requiredPersons;
        const cap = Math.floor(adventure.duration / 2);
        const progressOffset = Math.min(rationsExtraProgress, cap);
        const visibleDuration = adventure.duration - progressOffset;
        const visibleProgress = adventure.timeProgress - progressOffset;
        let remainingFlips = Math.ceil((visibleDuration - visibleProgress) / 60);
        counter.innerText = (remainingFlips > 1) ? remainingFlips + '×' : '';
    }

    updateAdventurePersonSlots() {
        const adventure = Adventures[this.adventureId];
        if (!adventure)
            return;
        updatePersonSlotsInGroup(this.slotGroup?.tokenLayer, adventure.assignedPersonIds || [], adventurePersonSlots(adventure));
    }

    onBeforeClose() {
        document.dispatchEvent(new CustomEvent('OnAdventureModalClosed', {detail: {adventureId: this.adventureId}}));
    }

    onDestroy() {
        if (this._hadResourcesShown)
            topscreenBar.classList.add('menu-resources');
        body.classList.remove('adventure-modal-open');
        this.contentArea.removeEventListener('click', this._checkForClicks);
        this.contentArea.removeEventListener('mouseover', this._checkForPresetHover);
        this.contentArea.removeEventListener('mouseout', this._checkForPresetHover);
        document.removeEventListener('keydown', this._checkForPresetModifier);
        document.removeEventListener('keyup', this._checkForPresetModifier);
        document.removeEventListener('keydown', this._checkForEnter);
        this.contentArea.removeEventListener('change', this._checkForInputChange);
        document.removeEventListener('OnAdventureStarted', this.setupContent);
        document.removeEventListener('OnAdventureFinished', this.setupContent);
        document.removeEventListener('OnAdventureRequestAbort', this.setupContent);
        document.removeEventListener('OnPersonAssignedAsAdventurer', this.setupContent);
        document.removeEventListener('OnPersonUnassigned', this.setupContent);
        document.removeEventListener('OnTick', this._updateHourglassFlipsCounter);
    }

    getTitle() {
        return '';
    }
}

document.addEventListener('OnUIElementBtn', (event) => {
    const action = event.detail.target.closest('.adventure-action') || event.detail.target.closest('.adventure-action');
    if (!action)
        return;

    if (action.classList.contains('minor-poi')) {
        const adventure = Adventures[action.dataset.prefabId];
        if (adventure && adventure.state === 'completed') {
            document.dispatchEvent(new CustomEvent('OnAdventureRequestClaim', {detail: {prefabId: action.dataset.prefabId}}));
            return;
        }

        const existingPopups = getUIElementsOfType('UiElementAdventuresModal');
        existingPopups.forEach(popup => popup.close());
        createUIElement(UiElementAdventuresModal, {
            contentState: {
                adventureId: action.dataset.prefabId
            }
        });
        return;
    }

    if (action.classList.contains('adventure-action-poi')) {
        const adventure = Adventures[action.dataset.prefabId];
        if (!adventure) {
            if (action.classList.contains('minor-poi')) {
                const existingPopups = getUIElementsOfType('UiElementAdventuresModal');
                existingPopups.forEach(popup => popup.close());
                createUIElement(UiElementAdventuresModal, {
                    contentState: {
                        adventureId: action.dataset.prefabId
                    }
                });
                return;
            }
            console.error('Adventure not found', action.dataset.prefabId);
            return;
        }

        if (adventure.state === 'completed') {
            document.dispatchEvent(new CustomEvent('OnAdventureRequestClaim', {detail: {prefabId: action.dataset.prefabId}}));
            return;
        }

        const existingPopups = getUIElementsOfType('UiElementAdventuresModal');
        existingPopups.forEach(popup => popup.close());
        createUIElement(UiElementAdventuresModal, {
            contentState: {
                adventureId: action.dataset.prefabId
            }
        });
    }

    if (action.classList.contains('adventure-action-start')) {
        document.dispatchEvent(new CustomEvent('OnAdventureRequestStart', {detail: {prefabId: action.dataset.prefabId}}));
        const existingPopups = getUIElementsOfType('UiElementAdventuresModal');
        existingPopups.forEach(popup => popup.close());
    }

    if (action.classList.contains('adventure-action-abort'))
        document.dispatchEvent(new CustomEvent('OnAdventureRequestAbort', {detail: {prefabId: action.dataset.prefabId}}));

    if (action.classList.contains('adventure-action-claim'))
        document.dispatchEvent(new CustomEvent('OnAdventureRequestClaim', {detail: {prefabId: action.dataset.prefabId}}));
});




function updateTraitsDisplay(adventure, previewIds = null) {
    const traitsDisplay = document.querySelector('.adventure-modal .helpful-traits');
    if (!traitsDisplay)
        return;
    const helpfulTraitsInTheTeam = getHelpfulTraitsInTheTeam(adventure, previewIds);
    traitsDisplay.innerHTML = createTraitsString(adventure, helpfulTraitsInTheTeam, previewIds);
    traitsDisplay.dataset.tooltip = traitsDisplay.innerHTML;
    traitsDisplay.dataset.tooltipIsTrivial = "true";
    const traitsStatus = (helpfulTraitsInTheTeam.length !== 0 && adventure.helpfulTraits.length !== 0) ? (helpfulTraitsInTheTeam.length === adventure.helpfulTraits.length) ? 'full' : 'partly' : 'none';
    document.querySelector('.adventure-modal').dataset.traitsStatus = traitsStatus;
}

function getHelpfulTraitsInTheTeam(adventure, previewIds = null) {
    const helpfulTraitsInTheTeam = [];
    for (const personId of partyIds(adventure, previewIds)) {
        const person = Persons[personId];
        if (!person)
            continue;
        for (const trait of person.specialTraits || []) {
            if (adventure.helpfulTraits.includes(trait) && !helpfulTraitsInTheTeam.includes(trait))
                helpfulTraitsInTheTeam.push(trait);
        }
    }
    return helpfulTraitsInTheTeam;
}

function createTraitsString(adventure, helpfulTraitsInTheTeam, previewIds = null) {
    const MAX_TEXT_LENGTH = 25;

    if (adventure.helpfulTraits.length === 0)
        return '';

    const previewActive = Array.isArray(previewIds);
    const currentTraits = getHelpfulTraitsInTheTeam(adventure);
    const previewTraits = previewActive ? getHelpfulTraitsInTheTeam(adventure, previewIds) : [];

    // Helper function to get pure text length (ignoring HTML tags)
    function getPureTextLength(str) {
        return str.replace(/<[^>]*>/g, '').length;
    }

    // Format the traits string first with full names
    let traitsArray = adventure.helpfulTraits.map(trait => {
        const isFulfilled = currentTraits.includes(trait);
        return {
            text: (Traits[trait]?.name ?? trait),
            isFulfilled: isFulfilled,
            isFulfilledByPreview: previewActive && !currentTraits.includes(trait) && previewTraits.includes(trait),
            isLostByPreview: previewActive && currentTraits.includes(trait) && !previewTraits.includes(trait),
            isAbbreviated: false
        };
    });

    const tooltipText = traitsArray.map(a => a.text).join(", ");
    let useTooltip = false;

    // Create the string representation
    function getStringRepresentation(traits) {
        return traits.map(a => {
            const displayText = a.isAbbreviated ?
                a.text.substring(0, 4) + "." :
                a.text;

            if (a.isLostByPreview)
                return `<span class='trait-lost'>${displayText}</span>`;
            else if (a.isFulfilled)
                return `<span class='trait-fulfilled'>${displayText}</span>`;
            else if (a.isFulfilledByPreview)
                return `<span class='trait-fulfilled preview'>${displayText}</span>`;

            return displayText;

        }).join(", ");
    }

    let result = getStringRepresentation(traitsArray);

    // If the pure text is too long, selectively abbreviate traits one by one
    while (getPureTextLength(result) > MAX_TEXT_LENGTH && traitsArray.some(a => !a.isAbbreviated)) {
        // Find the first non-abbreviated trait and abbreviate it
        const toAbbreviate = traitsArray.find(a => !a.isAbbreviated);
        if (toAbbreviate) {
            useTooltip = true;
            toAbbreviate.isAbbreviated = true;
        }

        // Rebuild the string with updated abbreviations
        result = getStringRepresentation(traitsArray);
    }

    if (useTooltip)
        return `<div data-tooltip="${tooltipText}">${result}</div>`;
    else
        return result;
}

function updateChanceDisplay(adventure, previewIds = null) {
    const chanceDisplay = document.querySelector('.adventure-modal .win-chance');
    if (!chanceDisplay)
        return;
    chanceDisplay.innerHTML = calculateChance(adventure, previewIds);
    if (Array.isArray(previewIds))
        chanceDisplay.classList.add('preview');
    else
        chanceDisplay.classList.remove('preview');
}

function getPointDistribution(threshold) {
    // Threshold between 1 and 20
    const p2 = 1 / 20;
    const p1 = Math.max(0, (20 - threshold)) / 20;
    const p0 = 1 - p1 - p2;

    return {0: p0, 1: p1, 2: p2};
}

function convolve(distA, distB) {
    const result = {};
    for (const [pointsA, probA] of Object.entries(distA)) {
        for (const [pointsB, probB] of Object.entries(distB)) {
            const totalPoints = Number(pointsA) + Number(pointsB);
            result[totalPoints] = (result[totalPoints] || 0) + probA * probB;
        }
    }
    return result;
}



// This displays a mathematically stochastic chance of winning.
// It is completely unrelated to the actual rolling of the dices when an adventure ends.
function calculateChance(adventure, previewIds = null) {
    const buildReq = adventure.skillRequirements.skillBuilder;
    const forageReq = adventure.skillRequirements.skillForager;
    const workReq = adventure.skillRequirements.skillWorker;
    const traits = getHelpfulTraitsInTheTeam(adventure, previewIds);

    const totalSkills = sumSkillsForIds(partyIds(adventure, previewIds));

    // Without any assigned persons, there is a zero percent chance of winning; displaying anything else seems weird
    if (totalSkills.skillBuilder + totalSkills.skillForager + totalSkills.skillWorker === 0)
        return 0;

    const extraOptionsBonus = (adventure.optionExtraAlbus ? 1 : 0) + (adventure.optionExtraFlorin ? 2 : 0);

    const builderThreshold = calculateAdventureOutcomeThreshold(totalSkills.skillBuilder, buildReq, traits, extraOptionsBonus);
    const foragerThreshold = calculateAdventureOutcomeThreshold(totalSkills.skillForager, forageReq, traits, extraOptionsBonus);
    const workerThreshold = calculateAdventureOutcomeThreshold(totalSkills.skillWorker, workReq, traits, extraOptionsBonus);

    const builderDist = getPointDistribution(builderThreshold);
    const foragerDist = getPointDistribution(foragerThreshold);
    const workerDist = getPointDistribution(workerThreshold);

    // Convolve all three roll distributions into a single distribution
    const combined1 = convolve(builderDist, foragerDist);
    const combinedAll = convolve(combined1, workerDist);

    // Sum probabilities where total points ≥ 2
    let successProb = 0;
    for (const [points, prob] of Object.entries(combinedAll)) {
        if (Number(points) >= 2) successProb += prob;
    }

    return Math.floor(successProb * 100);
}

let currentlyOpenedAdventure = null;
let currentlyOpenedAdventureId = null;
function initializeSVG(adventure, adventureId) {
    currentlyOpenedAdventure = adventure;
    currentlyOpenedAdventureId = adventureId;
    const svg = document.querySelector('.adventure-modal .adventure-details > svg');

    if (!svg)
        return;

    // svg.setAttribute('width', '18rem');
    // svg.setAttribute('height', '8rem');

    const buildReq = adventure.skillRequirements.skillBuilder || 0.01;
    const forageReq = adventure.skillRequirements.skillForager || 0.01;
    const workReq = adventure.skillRequirements.skillWorker || 0.01;

    // Find the maximum skill to use as 100%
    const maxValue = Math.max(buildReq, forageReq, workReq);

    const buildPercent = buildReq / maxValue;
    const foragePercent = forageReq / maxValue;
    const workPercent = workReq / maxValue;

    const buildBlockPattern = svg.querySelector('.bar-build .block-pattern');
    const forageBlockPattern = svg.querySelector('.bar-forage .block-pattern');
    const workBlockPattern = svg.querySelector('.bar-work .block-pattern');

    const buildThumb = svg.querySelector('.bar-build .thumb');
    const forageThumb = svg.querySelector('.bar-forage .thumb');
    const workThumb = svg.querySelector('.bar-work .thumb');

    // Get the total width of each bar (all bars share the same width)
    barWidth = buildBlockPattern.getBBox().width;
    const barParentWidth = buildBlockPattern.parentElement.getBBox().width;
    const barOffset = barParentWidth - barWidth + 0.7; // 0.7 = half the width of the outline

    // build
    const buildBlockWidth = barWidth * (1 - buildPercent);
    if (buildBlockWidth === 0) {
        buildBlockPattern.style.display = 'none';
    }
    else {
        buildBlockPattern.setAttribute('width', buildBlockWidth);
        buildBlockPattern.setAttribute('x', barWidth - buildBlockWidth + barOffset);
    }
    if (buildReq <= 0.01)
        buildThumb.style.display = 'none';
    else {
        buildThumb.style.display = 'unset';
        buildThumb.setAttribute('transform', `translate(${buildBlockWidth / -2 + +barOffset / 2}, 0)`);
    }

    // forage
    const forageBlockWidth = barWidth * (1 - foragePercent);
    if (forageBlockWidth === 0) {
        forageBlockPattern.style.display = 'none';
    }
    else {
        forageBlockPattern.setAttribute('width', forageBlockWidth);
        forageBlockPattern.setAttribute('x', barWidth - forageBlockWidth + barOffset);
    }
    if (forageReq <= 0.01)
        forageThumb.style.display = 'none';
    else {
        forageThumb.style.display = 'unset';
        forageThumb.setAttribute('transform', `translate(${forageBlockWidth / -2 + barOffset / 2}, 0)`);
    }


    // work
    const workBlockWidth = barWidth * (1 - workPercent);
    if (workBlockWidth === 0) {
        workBlockPattern.style.display = 'none';
    }
    else {
        workBlockPattern.setAttribute('width', workBlockWidth);
        workBlockPattern.setAttribute('x', barWidth - workBlockWidth + barOffset);
    }
    if (workReq <= 0.01)
        workThumb.style.display = 'none';
    else {
        workThumb.style.display = 'unset';
        workThumb.setAttribute('transform', `translate(${workBlockWidth / -2 + barOffset / 2}, 0)`);
    }

    updateSVG(adventure);
}

function partyIds(adventure, previewIds = null) {
    return previewIds ?? adventure.assignedPersonIds ?? [];
}

function sumSkillsForIds(personIds) {
    const total = {skillBuilder: 0, skillForager: 0, skillWorker: 0};
    for (const personId of personIds) {
        const person = Persons[personId];
        if (!person)
            continue;
        total.skillBuilder += Math.round(person.skillBuilder * 10) / 10;
        total.skillForager += Math.round(person.skillForager * 10) / 10;
        total.skillWorker += Math.round(person.skillWorker * 10) / 10;
    }
    return total;
}

function updateSVG(adventure, previewIds = null) {
    const svg = document.querySelector('.adventure-modal .adventure-details > svg');
    if (!svg)
        return;

    const previewActive = Array.isArray(previewIds);
    const currentSkills = sumSkillsForIds(adventure.assignedPersonIds);
    const nextSkills = previewActive ? sumSkillsForIds(previewIds) : currentSkills;

    const requirements = {
        skillBuilder: adventure.skillRequirements.skillBuilder || 0.01,
        skillForager: adventure.skillRequirements.skillForager || 0.01,
        skillWorker: adventure.skillRequirements.skillWorker || 0.01
    };

    // Find the maximum value to use as 100%
    const maxValue = Math.max(requirements.skillBuilder, requirements.skillForager, requirements.skillWorker);
    const percentOfBar = total => Math.min(total / maxValue / 2, 1);

    const bars = [
        {className: 'bar-build', skill: 'skillBuilder', label: t('ui.adventure.skillName.build')},
        {className: 'bar-forage', skill: 'skillForager', label: t('ui.adventure.skillName.forage')},
        {className: 'bar-work', skill: 'skillWorker', label: t('ui.adventure.skillName.work')}
    ];

    for (const bar of bars) {
        const current = currentSkills[bar.skill];
        const next = nextSkills[bar.skill];
        const changed = previewActive && Math.abs(next - current) > 0.0001;
        const isLoss = changed && next < current;
        const requirement = requirements[bar.skill];

        const currentWidth = barWidth * percentOfBar(current);
        const nextWidth = barWidth * percentOfBar(next);

        const fillBar = svg.querySelector(`.${bar.className} .fill-bar`);
        const fillBarPreview = svg.querySelector(`.${bar.className} .fill-bar-preview`);

        /* The preview rect is drawn behind the fill bar. A gain is therefore the
         * yellow extension beyond the current bar; a loss keeps the remaining
         * value blue and shows only the lost part in red beyond it. */
        if (isLoss) {
            fillBar.setAttribute('width', nextWidth.toString());
            fillBar.style.fill = '';
            fillBarPreview.setAttribute('width', currentWidth.toString());
            fillBarPreview.style.fill = '#c14444';
        }
        else {
            fillBar.setAttribute('width', currentWidth.toString());
            fillBar.style.fill = '';
            fillBarPreview.setAttribute('width', (changed ? nextWidth : 0).toString());
            fillBarPreview.style.fill = '#ffc957';
        }

        const initialCircle = svg.querySelector(`.${bar.className} .fill-initial-circle`);
        initialCircle.style.display = (current > 0 || (changed && next > 0)) ? 'inline' : 'none';
        initialCircle.style.fill = (current === 0 && next > 0) ? '#ffc957' : '#42b2bd';

        const fillThumb = svg.querySelector(`.${bar.className} .fill-thumb`);
        const thumbCheck = svg.querySelector(`.${bar.className} .check`);
        const thumbCross = svg.querySelector(`.${bar.className} .cross`);

        if (current >= requirement && next < requirement)
            fillThumb.style.fill = '#c14444';
        else if (current < requirement && next >= requirement)
            fillThumb.style.fill = '#ffc957';
        else
            fillThumb.style.fill = (next >= requirement) ? '#42b2bd' : '#000';

        thumbCheck.style.display = (next >= requirement) ? 'inline' : 'none';
        thumbCross.style.display = (next >= requirement) ? 'none' : 'inline';

        const skillText = changed ? `${current} → ${next}` : `${current}`;
        svg.querySelector(`.${bar.className}`).dataset.tooltip = t('ui.adventure.skillRequiredWithValues', {skill: bar.label, current: skillText, required: adventure.skillRequirements[bar.skill]});
    }

    document.dispatchEvent(new CustomEvent('OnAdventureModalUpdated', {detail: {adventureId: currentlyOpenedAdventureId}}));
}


let dragPreviewKey = '';

function renderAdventurePreview(adventure, previewIds) {
    updateSVG(adventure, previewIds);
    updateChanceDisplay(adventure, previewIds);
    updateTraitsDisplay(adventure, previewIds);
}

function adventurePreviewIds(adventure, personId, slotIndex) {
    if (!adventure || !canPersonJoinAdventure(personId, adventure))
        return null;

    const next = planAdventurePersonSlotAssignment(adventure, personId, slotIndex);
    return next.changed ? next.ids : null;
}

function pointerInside(rect, x, y) {
    return Number.isFinite(x) && Number.isFinite(y)
        && x >= rect.left && x <= rect.right && y >= rect.top && y <= rect.bottom;
}

document.addEventListener('OnPersonDragDropzoneEnter', function(event) {
    if (!event.detail.dropzoneElement.classList.contains('adventure-modal'))
        return;

    const adventureId = event.detail.dropzoneElement.dataset.dropZoneId;
    const adventure = Adventures[adventureId];
    const personId = event.detail.personElement?.dataset?.prefabId;

    if (!adventure || !personId)
        return;

    dragPreviewKey = `${adventureId}:${personId}:`;
    renderAdventurePreview(adventure, adventurePreviewIds(adventure, personId, undefined));
});

document.addEventListener('OnCursorDragMove', function(event) {
    if (!currentlyOpenedAdventure)
        return;

    const element = event.detail?.element;
    if (!element?.classList?.contains('person-assignment-token'))
        return;

    const modal = document.querySelector('.adventure-modal');
    if (!modal)
        return;

    const pointer = event.detail.event;
    const x = pointer?.clientX;
    const y = pointer?.clientY;
    const overModal = pointerInside(modal.getBoundingClientRect(), x, y);

    if (!overModal) {
        if (dragPreviewKey) {
            dragPreviewKey = '';
            renderAdventurePreview(currentlyOpenedAdventure, null);
        }
        return;
    }

    const personId = element.dataset.prefabId;
    const slotIndex = personSlotIndexAt(modal, x, y);
    const key = `${currentlyOpenedAdventureId}:${personId}:${slotIndex ?? ''}`;
    if (key === dragPreviewKey)
        return;

    dragPreviewKey = key;
    renderAdventurePreview(currentlyOpenedAdventure, adventurePreviewIds(currentlyOpenedAdventure, personId, slotIndex));
});

document.addEventListener('OnPersonHoverStart', function(event) {
    if (!currentlyOpenedAdventure)
        return;
    const personId = event.detail.personId;
    renderAdventurePreview(currentlyOpenedAdventure, adventurePreviewIds(currentlyOpenedAdventure, personId, undefined));
});
document.addEventListener('OnPersonHoverEnd', function() {
    if (!currentlyOpenedAdventure)
        return;
    renderAdventurePreview(currentlyOpenedAdventure, null);
});

document.addEventListener('OnPersonDragDropzoneLeave', function(event) {
    if (!event.detail.dropzoneElement.classList.contains('adventure-modal'))
        return;

    const adventureId = event.detail.dropzoneElement.dataset.dropZoneId;
    const adventure = Adventures[adventureId];
    if (!adventure)
        return;

    dragPreviewKey = '';
    renderAdventurePreview(adventure, null);
});

document.addEventListener('OnPersonDraggingEnd', function() {
    dragPreviewKey = '';
    if (!currentlyOpenedAdventure)
        return;
    renderAdventurePreview(currentlyOpenedAdventure, null);
});
