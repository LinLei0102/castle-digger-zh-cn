import {Adventures, CurrentRerollCount, CurrentResources, UnlockedFeatures} from './state.db96310d5d48.js';
import {isThereEnoughMoney} from './resource-system.877ce7ae0dc5.js';
import {UIElement, createUIElement, setSingletonUIElement, restorePinnedUIElements, getUIElementsOfType} from './ui-element.a3f954a294d3.js';
import { ObstructiveClouds } from './ui-element-adventure-clouds.c1292eb260f8.js';
import {PrefabOverworldStructures, Resources} from './_game-data.edf2159c5424.js';
import { UIHourglass } from './ui-component-hourglass.c996d528c9ce.js';
import './ui-element-adventure-modal.9feb0477e56d.js';
import './ui-element-adventure-party.dac46f7ba604.js';
import {createImage} from './ui-html.deb034b8b25e.js';
import {mountOverworldStructureUpgrade, unmountOverworldStructureUpgrade} from './overworld-structures-upgrade-control.0cea10137e2d.js';
import {getStage} from './overworld-structures-system.e3cb8dbafd8f.js';
import {t} from './i18n.8124385e0815.js';


const SVGREGIONS = `
<svg width="2048" height="1536" version="1.1" viewBox="0 0 541.87 406.4" xml:space="preserve" xmlns="http://www.w3.org/2000/svg" id ="adventure-map-regions-svg">

<path id="region-castle" data-clouds="false" fill="transparent" d="m197.48 308.82c-9.6551-20.687-55.197-14.751-44.663 11.386 12.104 18.711 52.868 15.223 44.663-11.386z"/>
<path id="region-south-east" fill="transparent" d="m249.7 318.29 33.563 17.815-43.3 43.246-72.377 17.597 5.9335-49.805 22.582-8.858 15.985-11.934z" />
<path id="region-south-west" fill="transparent" d="m167.82 348.2-19.131-13.005-8.7975-15.278-62.951 15.729 23.54 47.386 75.202 16.766z"/>
<path id="region-west" fill="transparent" d="m139.42 305.91 6.8692-11.191-29.677-31.999-43.18 24.936 2.9058 48.75 63.322-21.427" />
<path id="region-north" fill="transparent" d="m205.65 257.17-45.393-3.9532-44.389 8.9959 38.234 29.884 19.621-2.778 21.068 3.6287z" />
<path id="region-north-east" fill="transparent" d="m203.79 259.55 48.12 14.152 21.816 43.379-63.155 1.0756-12.967-22.94" />

<path id="outer-transition-se" fill="transparent" d="m 248.48842,405.78069 -10.60406,-44.18357 21.56158,-25.09627 104.27324,-25.44975 7.42285,96.49694 z"/>
<path id="outer-transition-ne" fill="transparent" d="m 262.27369,329.078 -6.7159,-33.57952 -39.94195,-27.57055 48.42519,-41.35582 104.62671,83.77207 z"/>
<path id="outer-transition-north" fill="transparent" d="m 214.90891,268.63487 -44.18358,-5.30202 -46.30439,4.94857 c 0,0 -29.691359,-58.32233 -27.217077,-58.32233 2.474279,0 137.145817,-1.76734 140.680497,0.70694 3.53469,2.47428 22.97546,25.09627 22.97546,25.09627 z"/>
<path id="outer-transition-nw" fill="transparent" d="M 122.30013,268.98834 96.496924,209.60562 -0.3534686,207.13134 v 102.15244 l 85.5393996,4.94855 10.957521,-28.98442 z"/>
<path id="outer-transition-sw" fill="transparent" d="m 83.772055,315.6462 6.715905,37.46766 25.09627,20.85465 L 94.022644,406.84109 0,406.13415 1.0604058,308.22335 Z"/>
<path id="outer-transition-south" fill="transparent" d="m 248.84189,405.78069 c -3.18122,-4.94856 -10.60407,-40.64889 -10.60407,-40.64889 0,0 -64.33128,25.44974 -67.86596,25.44974 -3.53469,0 -54.78764,-13.78528 -54.78764,-13.78528 l -20.854639,28.63097 z"/>

<path id="thick-mist" data-cloud-low-density="true" fill="transparent" d="M 0.70693717,1.4126243 0,208.54522 l 236.11702,7.77631 129.3695,97.55732 4.24162,92.60879 h 171.78573 l 0.70694,-406.48889 z" />
</svg>
<svg width="0" height="0" style="position:absolute">
  <defs>
    <clipPath id="pixelQuestPinClipOutline" clipPathUnits="objectBoundingBox">
      <polygon points="
        0.429,0.880 0.381,0.880 0.381,0.840 0.333,0.840 0.333,0.800 
        0.286,0.800 0.286,0.760 0.238,0.760 0.238,0.720 0.190,0.720 0.190,0.680
        0.143,0.680 0.143,0.600 0.095,0.600 0.095,0.520 0.048,0.520 
        0.048,0.320 0.095,0.320 0.095,0.240 0.143,0.240 0.143,0.160
        0.190,0.160 0.190,0.120 0.286,0.120 0.286,0.080 0.333,0.080 
        0.333,0.040 0.667,0.040 0.667,0.080 0.714,0.080 0.714,0.120
        0.810,0.120 0.810,0.160 0.857,0.160 0.857,0.240 0.905,0.240 
        0.905,0.320 0.952,0.320 0.952,0.520 0.905,0.520 0.905,0.600
        0.857,0.600 0.857,0.680 0.810,0.680 0.810,0.720 0.762,0.720 
        0.762,0.760 0.714,0.760 0.714,0.800 0.667,0.800 0.667,0.840
        0.619,0.840 0.619,0.880 0.571,0.880 0.571,0.920 0.429,0.920
      "/>
    </clipPath>
    <clipPath id="pixelMinorPinClip" clipPathUnits="objectBoundingBox">
      <polygon points="
        0.214 0.93, 0.144 0.93, 0.144 0.858, 0.072 0.858, 0.072 0.786, 0 0.786, 0 0.214, 
        0.072 0.214, 0.072 0.144, 0.144 0.144, 0.144 0.072, 0.214 0.072, 0.214 0, 0.786 0, 
        0.786 0.072, 0.858 0.072, 0.858 0.144, 0.93 0.144, 0.93 0.214, 1 0.214, 1 0.786, 
        0.93 0.786, 0.93 0.858, 0.858 0.858, 0.858 0.93, 0.786 0.93, 0.786 1, 0.214 1 
    "/>
    </clipPath>
    <clipPath id="pixelPartyClip" clipPathUnits="objectBoundingBox">
      <polygon points="
        0.33333 0, 0.66667 0, 0.66667 0.08333, 0.83333 0.08333, 0.83333 0.16667, 
        0.91667 0.16667, 0.91667 0.33333, 1 0.33333, 1 0.66667, 0.91667 0.66667,
        0.91667 0.83333, 0.83333 0.83333, 0.83333 0.91667, 0.66667 0.91667, 0.66667 1,
        0.33333 1, 0.33333 0.91667, 0.16667 0.91667, 0.16667 0.83333, 0.08333 0.83333,
        0.08333 0.66667, 0 0.66667, 0 0.33333, 0.08333 0.33333, 0.08333 0.16667,
        0.16667 0.16667, 0.16667 0.08333, 0.33333 0.08333"
      "/>
    </clipPath>
  </defs>
</svg>
`;

const MAP_VIEWBOX_WIDTH = 2048;
const MAP_VIEWBOX_HEIGHT = 1536;

class UiElementAdventures extends UIElement {
    constructor(options = {}) {
        super({
            width: Math.min(window.innerWidth * 0.9, window.innerHeight * 1.2),
            minWidth: 400,
            minHeight: 347,
            draggable: true,
            resizable: true,
            minimizable: true,
            pinnable: true,
            closable: true,
            locatable: false,
            contentClass: 'adventures',
            resizeHandles: true,
            ...options
        });

        this.contentState = options.contentState || {};
        this.clouds = null;
        this.hourglasses = new Map(); // adventure id -> UIHourglass instance
        this._arrowPool = new Map(); // adventure id -> arrow element
        setSingletonUIElement('UiElementAdventures');
        this.setupContent();

        this._updatePOIs = this._updatePOIs.bind(this);
        this._updateRerollButton = this._updateRerollButton.bind(this);
        this._checkForClicks = this._checkForClicks.bind(this);
        this._createHtmlForPOI = this._createHtmlForPOI.bind(this);
        this._updatePOIArrows = this._updatePOIArrows.bind(this);
        this._updateHourglassFlipsCounter = this._updateHourglassFlipsCounter.bind(this);
        this._updateAllHourglassFlipsCounters = this._updateAllHourglassFlipsCounters.bind(this);

        this._hourglassCounterIntervalId = setInterval(this._updateAllHourglassFlipsCounters, 1000);

        document.addEventListener('OnAdventureUnstaged',  this._updatePOIs);
        document.addEventListener('OnAdventureStaged', this._updatePOIs);
        document.addEventListener('OnAdventureStarted', this._updatePOIs);
        document.addEventListener('OnAdventureFinished', this._updatePOIs);
        document.addEventListener('OnAdventureClaimed', this._updatePOIs);
        document.addEventListener('OnAdventuresRegenerated', this._updatePOIs);
        document.addEventListener('OnAdventureRegionReveal', this._updatePOIs);
        document.addEventListener('OnResourceChangedLittleMoney', this._updateRerollButton);
        document.addEventListener('OnAdventureStarted', this._updateRerollButton);
        document.addEventListener('OnAdventuresRegenerated', this._updateRerollButton);
        document.addEventListener('OnAdventureMapPanChange', this._updatePOIArrows);
        document.addEventListener('OnAdventuresRegenerated', this._updatePOIArrows);
        document.addEventListener('OnNewUnlockedFeature', this._updateRerollButton);

        this._onCampStateChanged = (event) => {
            if (event.detail.structureId === 'overworld-structure-camp')
                this._updateTopWrap();
        };
        document.addEventListener('OnOverworldStructureStateChanged', this._onCampStateChanged);

        this.contentArea.addEventListener('click', this._checkForClicks);
    }

    setupContent() {
        // Build the static scaffold exactly once.
        this.contentArea.innerHTML = `
            <div id="adventure-map-wrap" class="ignore-ui-element-drag">
                <div id="adventure-map-inner">
                    <div id="adventure-map">
                        <img src="../images/eidolane-castle-digger.png" style="pointer-events:none; touch-action: none;"/>
                        <img src="../images/eidolane-castle-digger-thick-mist.png" style="pointer-events:none; touch-action: none;"/>
                    </div>
                    ${SVGREGIONS}
                    <div id="adventure-poi-wrap"></div>
                </div>
                <div id="adventure-poi-arrow-wrap"></div>
                <button id="adventure-modal-reroll" class="adventure-action adventure-action-reroll"></button>
            </div>
            <div id="adventure-top-wrap">${t('ui.adventure.loading')}</div>
        `;

        // Populate the dynamic areas for the first time.
        this._updatePOIs();
        this._updateRerollButton();

        requestAnimationFrame(() => {
            // The element can be closed again before this frame runs.
            if (!this.contentArea.isConnected) return;
            this._setupClouds();
            this._setupMapInteraction();
        });
    }

    _updatePOIs() {
        this.setTitle(t('ui.adventure.titleCount', {done: 0, total: 3}));

        this._destroyHourglasses();

        let poiButtonsHtml = '';
        const occupied = new Map();

        Object.entries(Adventures).forEach(([adventureId, adventure]) => {
            const nameIndex = adventure.names.indexOf(adventure.currentName);
            const coord = adventure.coordinates?.[nameIndex] ?? adventure.coordinates?.[0];
            const key = coord ? `${coord.x},${coord.y}` : 'castle';
            const duplicateIndex = occupied.get(key) ?? 0;
            occupied.set(key, duplicateIndex + 1);
            poiButtonsHtml += this._createHtmlForPOI(adventureId, adventure, duplicateIndex);
        });

        const poiWrap = this.contentArea.querySelector('#adventure-poi-wrap');
        if (poiWrap) poiWrap.innerHTML = poiButtonsHtml;

        this._mountHourglasses();
        this._updateTopWrap();
    }

    _createHtmlForMinorPoiOnMap(adventureId, minorAdventure, coord) {
        const firstReward = minorAdventure.possibleRewardsBase?.[0];
        const resource = firstReward && firstReward.type === 'resource' ? Resources[firstReward.id] : null;
        const imageName = resource ? resource.imageName : 'fallback';

        let leftPct = (coord.x / MAP_VIEWBOX_WIDTH) * 100;
        let topPct  = (coord.y / MAP_VIEWBOX_HEIGHT) * 100;
        const zIndex = Math.round(coord.y);

        let bgColor = '#998ac7';
        if (minorAdventure.state === 'completed')
            bgColor = '#ffd23f !important';
        if (minorAdventure.state === 'staged' || minorAdventure.state === 'started')
            bgColor = '#7EF3FF';


        return `
            <button style="left: ${leftPct}%; top: ${topPct}%; z-index: ${zIndex}" data-ideal-left="${leftPct}" data-ideal-top="${topPct}" class="adventure-poi minor-poi adventure-action adventure-action-poi" data-drop-zone-id="${adventureId}" data-prefab-id="${adventureId}" data-tooltip-keys="@adventure-minor-poi" data-tooltip-is-trivial="true" data-minor-poi-state="${minorAdventure.state}">
                <span class="minor-poi-icon-wrap" style="background-color:${bgColor}">
                    ${imageName === 'fallback'
                    ? '<svg class="adventure-poi-fallback" width="40" height="40" viewBox="0 -960 960 960" xmlns="http://www.w3.org/2000/svg"><path d="M440-40v-167l-44 43-56-56 140-140 140 140-56 56-44-43v167h-80ZM220-340l-56-56 43-44H40v-80h167l-43-44 56-56 140 140-140 140Zm520 0L600-480l140-140 56 56-43 44h167v80H753l43 44-56 56Zm-260-80q-25 0-42.5-17.5T420-480q0-25 17.5-42.5T480-540q25 0 42.5 17.5T540-480q0 25-17.5 42.5T480-420Zm0-180L340-740l56-56 44 43v-167h80v167l44-43 56 56-140 140Z" fill="#425074"/></svg>'
                    : `<img src="../${imageName}" alt="" />`}
                </span>
            </button>`;
    }

    _destroyHourglasses() {
        this.hourglasses.forEach((hourglass) => {
            if (hourglass && typeof hourglass.destroy === 'function')
                hourglass.destroy();
        });
        this.hourglasses.clear();
    }

    _mountHourglasses() {
        Object.entries(Adventures).forEach(([adventureId, adventure]) => {
            if (adventure.state !== 'started')
                return;

            const poiButton = this.contentArea.querySelector(`.adventure-poi[data-prefab-id="${adventureId}"]`);
            if (!poiButton) return;
            const parent = poiButton.querySelector('.adventure-poi-pin');
            if (!parent) return;

            const rationsExtraProgress = (adventure.investedRations ?? 0) * 300 / 2 / adventure.requiredPersons;
            const cap = Math.floor(adventure.duration / 2);
            const progressOffset = Math.min(rationsExtraProgress, cap);

            const hourglass = this.mountComponent(UIHourglass, parent, {
                progress: adventure.timeProgress - progressOffset,
                sandAmount: 60,
                duration: adventure.duration - progressOffset,
                flippable: true,
                sandColor: (adventure.optionExtraRations ? '#42b2bd' : '#e8c168'),
                frameSrc: '/images/hourglass.png'
            });

            this.hourglasses.set(adventureId, hourglass);
            this._updateHourglassFlipsCounter(adventureId, adventure);
        });
    }

    _updateHourglassFlipsCounter(adventureId, adventure) {
        const poiButton = this.contentArea.querySelector(`.adventure-poi[data-prefab-id="${adventureId}"]`);
        if (!poiButton) return;
        const counter = poiButton.querySelector('.adventure-hourglass-flips-remaining');
        if (!counter) return;
        const rationsExtraProgress = (adventure.investedRations ?? 0) * 300 / 2 / adventure.requiredPersons;
        const cap = Math.floor(adventure.duration / 2);
        const progressOffset = Math.min(rationsExtraProgress, cap);
        const visibleDuration = adventure.duration - progressOffset;
        const visibleProgress = adventure.timeProgress - progressOffset;
        let remainingFlips = Math.ceil((visibleDuration - visibleProgress) / 60);
        counter.innerText = (remainingFlips > 0) ? remainingFlips + '×' : '';
    }

    _updateAllHourglassFlipsCounters() {
        this.hourglasses.forEach((hourglass, adventureId) => {
            const adventure = Adventures[adventureId];
            if (adventure)
                this._updateHourglassFlipsCounter(adventureId, adventure);
        });
    }

    _updateTopWrap() {
        const topWrap = this.contentArea.querySelector('#adventure-top-wrap');
        if (!topWrap) return;

        const camp = PrefabOverworldStructures['overworld-structure-camp'];
        if (camp && getStage(camp.id) >= camp.stageMax) {
            unmountOverworldStructureUpgrade(topWrap.querySelector('#overworld-structure-upgrade-camp'));
            topWrap.innerHTML = '';
            topWrap.style.display = 'none';
            return;
        }

        topWrap.style.display = '';
        let container = topWrap.querySelector('#overworld-structure-upgrade-camp');
        if (!container) {
            topWrap.innerHTML = `
                <div id="adventure-upgrades">
                    <details id="adventure-upgrades-details">
                        <summary class="adventure-upgrades-toggle">${t('ui.adventure.campUpgrade')}</summary>
                        <div id="overworld-structure-upgrade-camp"></div>
                    </details>
                </div>
            `;
            container = topWrap.querySelector('#overworld-structure-upgrade-camp');
        }

        mountOverworldStructureUpgrade(container, 'overworld-structure-camp');
    }

    _updateRerollButton() {
        const btn = this.contentArea.querySelector('#adventure-modal-reroll');
        if (!btn) return;

        const hasMoneyForReroll = isThereEnoughMoney(0, 0, CurrentRerollCount);

        let btnTooltip = t(hasMoneyForReroll ? 'ui.adventure.rerollPay' : 'ui.adventure.rerollRequires', {count: CurrentRerollCount});

        const notYetStartedCount = Object.values(Adventures).filter(a => a.type !== 'minor' && (a?.state === "unstaged" || a?.state === "staged")).length;
        if (notYetStartedCount === 0){
            btnTooltip = t('ui.adventure.rerollUnavailable');
        }

        btn.className = `adventure-action adventure-action-reroll${hasMoneyForReroll ? '' : ' not-enough-coin'}`;
        btn.innerHTML = `
        <div class="denar-explanation">
            ${btnTooltip}
        </div>
        <svg width="48px" height="48px" version="1.1" viewBox="0 0 92.849 101.55" xml:space="preserve" xmlns="http://www.w3.org/2000/svg"><g transform="translate(-24.588 -5.1431)"><path d="m79.337 13.56v12.7h8.4667v4.2333h8.4667v4.2333h4.2333v8.4667h4.2333v8.4667h4.2333v8.4667h-4.2333v8.4667h-4.2333v8.4667h-4.2333v4.2333h-8.4667v4.2333h-8.4667v-4.2333h-4.2333v4.2333h-4.2333v4.2333h-4.2333v8.4667h4.2333v4.2333h4.2333v4.2333h4.2333v-8.4667h4.2333v-4.2333h8.4667v-4.2333h8.4667v-4.2333h4.2333v-4.2333h4.2333v-8.4667h4.2333v-8.4667h4.2333v-16.933h-4.2333v-8.4667h-4.2333v-8.4667h-4.2333v-4.2333h-4.2333v-4.2333h-8.4667v-4.2333h-8.4667v-4.2333z"/><path d="m62.688 98.276v-12.7h-8.4667v-4.2333h-8.4667v-4.2333h-4.2333v-8.4667h-4.2333v-8.4667h-4.2333v-8.4667h4.2333v-8.4667h4.2333v-8.4667h4.2333v-4.2333h8.4667v-4.2333h8.4667v4.2333h4.2333v-4.2333h4.2333v-4.2333h4.2333v-8.4667h-4.2333v-4.2333h-4.2333v-4.2333h-4.2333v8.4667h-4.2333v4.2333h-8.4667v4.2333h-8.4667v4.2333h-4.2333v4.2333h-4.2333v8.4667h-4.2333v8.4667h-4.2333v16.933h4.2333v8.4667h4.2333v8.4667h4.2333v4.2333h4.2333v4.2333h8.4667v4.2333h8.4667v4.2333z"/></g></svg>
        `;

        if (!UnlockedFeatures.includes('adventure-reroll'))
            btn.innerHTML = '';
    }


    _createHtmlForPOI(adventureId, adventure, duplicateIndex = 0) {
        const nameIndex = adventure.names.indexOf(adventure.currentName);
        const coord = adventure.coordinates?.[nameIndex] ?? adventure.coordinates?.[0];

        let leftPct = coord ? (coord.x / MAP_VIEWBOX_WIDTH) * 100 : (641 / MAP_VIEWBOX_WIDTH) * 100;
        let topPct  = coord ? (coord.y / MAP_VIEWBOX_HEIGHT) * 100 : (1203 / MAP_VIEWBOX_HEIGHT) * 100;

        const offsetX = (duplicateIndex % 2 === 0 ? 1 : -1) * 12 * duplicateIndex;
        const offsetY = 12 * duplicateIndex;

        if (duplicateIndex > 0) {
            leftPct += (offsetX / MAP_VIEWBOX_WIDTH) * 100;
            topPct  += (offsetY / MAP_VIEWBOX_HEIGHT) * 100;
        }

        const zIndex = (coord ? Math.round(coord.y) : 1203) + offsetY;

        if (adventure.type === 'minor') {
            return this._createHtmlForMinorPoiOnMap(adventureId, adventure, coord);
        }

        return `
            <button style="left: ${leftPct}%; top: ${topPct}%; z-index: ${zIndex}" data-ideal-left="${leftPct}" data-ideal-top="${topPct}" class="adventure-poi adventure-action adventure-action-poi adventure-state-${adventure.state} ${adventure.reportDesign}" data-drop-zone-id="${adventureId}" data-prefab-id="${adventureId}" data-tooltip-keys="@adventure-poi" data-tooltip-title="${adventure.currentName}" data-adventure-state="${adventure.state}">
                <span class="adventure-poi-pin">
                    <svg class="adventure-poi-pin-outline" viewBox="0 0 1 1" preserveAspectRatio="none" aria-hidden="true" focusable="false">
                        <polygon points="
                            0.476,0.960 0.429,0.960 0.429,0.920 0.381,0.920 0.381,0.880
                            0.333,0.880 0.333,0.840 0.286,0.840 0.286,0.800 0.238,0.800
                            0.238,0.760 0.190,0.760 0.190,0.720 0.143,0.720 0.143,0.680
                            0.095,0.680 0.095,0.600 0.048,0.600 0.048,0.520 0,0.520
                            0,0.320 0.048,0.320 0.048,0.240 0.095,0.240 0.095,0.160
                            0.143,0.160 0.143,0.120 0.190,0.120 0.190,0.080 0.286,0.080
                            0.286,0.040 0.333,0.040 0.333,0 0.667,0 0.667,0.040
                            0.714,0.040 0.714,0.080 0.810,0.080 0.810,0.120 0.857,0.120
                            0.857,0.160 0.905,0.160 0.905,0.240 0.952,0.240 0.952,0.320
                            1,0.320 1,0.520 0.952,0.520 0.952,0.600 0.905,0.600
                            0.905,0.680 0.857,0.680 0.857,0.720 0.810,0.720 0.810,0.760
                            0.762,0.760 0.762,0.800 0.714,0.800 0.714,0.840 0.667,0.840
                            0.667,0.880 0.619,0.880 0.619,0.920 0.571,0.920 0.571,0.960
                            0.524,0.960 0.524,1 0.476,1
                        "/>
                    </svg>
                    <span class="adventure-poi-image-wrap">
                        ${createImage(adventure.currentPreviewImage, "adventure-poi-image", "")}
                    </span>
                    <span class="adventure-hourglass-flips-remaining"></span>
                </span>
            </button>`;
    }

    _setupMapInteraction() {
        const wrap = this.contentArea.querySelector('#adventure-map-wrap');
        const map = this.contentArea.querySelector('#adventure-map-inner');
        if (!wrap || !map) return;

        let scale = this.contentState.mapStateScale ?? 2;
        let panX  = this.contentState.mapStatePanX ?? null;
        let panY  = this.contentState.mapStatePanY ?? null;

        let isDragging = false, startX = 0, startY = 0, pointerId = null;
        let currentPinchDist = null;
        this._lastInverseScale = null;
        let lastDispatchedScale = null;

        // Pointer/wheel/touch events can fire far more often than the screen repaints (high-poll-rate mice, trackpads).
        // Rather than recomputing and re-dispatching on every single input event, we just mark the transform dirty and apply it at most once per frame.
        let transformDirty = false;
        this._panRafStopped = false;
        const requestApplyTransform = () => { transformDirty = true; };
        const panRafTick = () => {
            if (transformDirty) {
                transformDirty = false;
                applyTransform();
            }
            if (!this._panRafStopped) requestAnimationFrame(panRafTick);
        };
        requestAnimationFrame(panRafTick);

        const mapImg = map.querySelector('#adventure-map img');
        let naturalW = 0, naturalH = 0;

        const maxScale = 3;
        const getMinScale = () => {
            if (!naturalW || !naturalH) return 1;
            return Math.max(wrap.clientWidth / naturalW, wrap.clientHeight / naturalH);
        };

        const captureNaturalSize = () => {
            naturalW = mapImg.offsetWidth;
            if (mapImg && mapImg.offsetHeight > 0) {
                naturalH = mapImg.offsetHeight;
            } else if (mapImg && mapImg.naturalWidth > 0) {
                naturalH = naturalW * (mapImg.naturalHeight / mapImg.naturalWidth);
            }
            if (!naturalH) naturalH = wrap.clientHeight;
        };

        captureNaturalSize();
        // dimensions may not be available until the image has loaded
        if (!mapImg.complete || !naturalH) {
            mapImg.addEventListener('load', () => {
                captureNaturalSize();
                snapToCastlePositionOnOpen();
                applyTransform();
            }, { once: true });
        } else {
            requestAnimationFrame(() => {
                captureNaturalSize(); // re-capture after layout has settled
                snapToCastlePositionOnOpen();
                applyTransform();
            });
        }

        const clampPan = () => {
            if (!naturalW || !naturalH) return;
            const scaledW = naturalW * scale;
            const scaledH = naturalH * scale;
            panX = Math.min(0, Math.max(wrap.clientWidth  - scaledW, panX));
            panY = Math.min(0, Math.max(wrap.clientHeight - scaledH, panY));
        };

        const savePanState = () => {
            this.contentState.mapStateScale = scale;
            this.contentState.mapStatePanX = panX;
            this.contentState.mapStatePanY = panY;
        };

        const applyTransform = () => {
            clampPan();
            map.style.transform = `translate3d(${panX}px, ${panY}px, 0) scale(${scale})`;
            const inverseScale = 1 / scale;
            if (this._lastInverseScale !== inverseScale) {
                this._lastInverseScale = inverseScale;
                map.style.setProperty('--poi-inverse-scale', inverseScale);
            }
            savePanState();
            this.mapScale = scale;
            this.mapPanX = panX;
            this.mapPanY = panY;
            // Dispatch here rather than only on wheel/pinch so the initial scale
            // is announced too; otherwise clouds keep their default parallax
            // until the player zooms for the first time.
            if (lastDispatchedScale !== scale) {
                lastDispatchedScale = scale;
                document.dispatchEvent(new CustomEvent('OnAdventureMapScaleChange', {detail: {newScale: scale}}));
            }
            document.dispatchEvent(new CustomEvent('OnAdventureMapPanChange'));
        };

        const snapToCastlePositionOnOpen = () => {
            if (this.isPinned)
                return;
            // center on the castle which is positioned at roughly 1/3 of the image width and near the bottom
            panX = Math.round(wrap.clientWidth / 2 - naturalW * scale * 0.33);
            panY = Math.round(wrap.clientHeight - naturalH * scale * 0.9);
        };

        const zoomAt = (clientX, clientY, factor) => {
            if (this.isPinned)
                return;
            const rect = wrap.getBoundingClientRect();
            const mouseX = clientX - rect.left;
            const mouseY = clientY - rect.top;
            const newScale = Math.min(Math.max(scale * factor, getMinScale()), maxScale);
            panX = mouseX - (mouseX - panX) * (newScale / scale);
            panY = mouseY - (mouseY - panY) * (newScale / scale);
            scale = newScale;
            requestApplyTransform();
        };

        const stopDrag = () => { isDragging = false; wrap.style.cursor = 'unset'; };
        const stopPinch = () => { currentPinchDist = null; };

        wrap.addEventListener('wheel', (e) => {
            e.preventDefault();
            zoomAt(e.clientX, e.clientY, e.deltaY < 0 ? 1.1 : 0.9);
        }, { passive: false });

        wrap.addEventListener('pointerdown', (e) => {
            if (this.isPinned)
                return;
            if (e.pointerType === 'touch' && currentPinchDist !== null) return;
            isDragging = true;
            pointerId = e.pointerId;
            startX = e.clientX - panX;
            startY = e.clientY - panY;
            wrap.style.cursor = 'grabbing';
        });

        wrap.addEventListener('pointermove', (e) => {
            if (!isDragging) return;
            if (!wrap.hasPointerCapture(pointerId)) wrap.setPointerCapture(pointerId);
            panX = e.clientX - startX;
            panY = e.clientY - startY;
            requestApplyTransform();
        });

        wrap.addEventListener('pointerup',     stopDrag);
        wrap.addEventListener('pointercancel', stopDrag);

        wrap.addEventListener('touchstart', (e) => {
            if (e.touches.length !== 2) return;
            e.preventDefault();
            isDragging = false;
            currentPinchDist = Math.hypot(e.touches[0].clientX - e.touches[1].clientX, e.touches[0].clientY - e.touches[1].clientY);
        }, { passive: false });

        wrap.addEventListener('touchmove', (e) => {
            if (e.touches.length !== 2 || currentPinchDist === null) return;
            e.preventDefault();
            const newDist = Math.hypot(e.touches[0].clientX - e.touches[1].clientX, e.touches[0].clientY - e.touches[1].clientY);
            zoomAt((e.touches[0].clientX + e.touches[1].clientX) / 2, (e.touches[0].clientY + e.touches[1].clientY) / 2, newDist / currentPinchDist);
            currentPinchDist = newDist;
        }, { passive: false });

        wrap.addEventListener('touchend',    stopPinch);
        wrap.addEventListener('touchcancel', stopPinch);

        // When the UI element is resized, bump scale up to the new minimum if the
        // current zoom would leave gaps, then re-clamp pan.
        this.element.addEventListener('OnUIElementResized', () => {
            const min = getMinScale();
            if (scale < min) scale = min;
            requestApplyTransform();
        });
    }

    _setupClouds() {
        const mapSvg = this.contentArea.querySelector('#adventure-map-regions-svg');
        if (!mapSvg) return;
        this.clouds = new ObstructiveClouds(mapSvg);
    }

    _checkForClicks(event) {
        const btn = event.target.tagName === 'button' || event.target.closest('button');
        if (btn) {
            document.dispatchEvent(new CustomEvent('OnUIElementBtn', {detail: {target: btn}}));
        }
    }

    _updatePOIArrows(event) {
        const wrap = this.contentArea.querySelector('#adventure-map-wrap');
        const mapInner = this.contentArea.querySelector('#adventure-map-inner');
        const arrowWrap = this.contentArea.querySelector('#adventure-poi-arrow-wrap');
        const poiWrap = this.contentArea.querySelector('#adventure-poi-wrap');

        if (!wrap || !mapInner || !arrowWrap || !poiWrap || !event)
            return;

        const wrapW = wrap.clientWidth;
        const wrapH = wrap.clientHeight;
        const mapW = mapInner.offsetWidth;
        const mapH = mapInner.offsetHeight;
        const centerX = wrapW / 2;
        const centerY = wrapH / 2;
        const edgeMargin = 24;

        // Reuse pooled arrow elements
        const seen = new Set();

        poiWrap.querySelectorAll('.adventure-poi').forEach((poi) => {

            const idealLeft = parseFloat(poi.dataset.idealLeft);
            const idealTop = parseFloat(poi.dataset.idealTop);

            if (isNaN(idealLeft) || isNaN(idealTop))
                return;

            // Position in transformed screen space
            const poiX = idealLeft / 100 * mapW * this.mapScale + this.mapPanX;
            const poiY = idealTop / 100 * mapH * this.mapScale + this.mapPanY;

            // POI is currently visible
            if (poiX >= 0 && poiX <= wrapW && poiY >= 0 && poiY <= wrapH)
                return;

            // Direction from screen center to POI
            let dx = poiX - centerX;
            let dy = poiY - centerY;

            const length = Math.hypot(dx, dy);
            if (length === 0)
                return;

            dx /= length;
            dy /= length;

            // Find intersection with viewport rectangle
            const maxX = centerX - edgeMargin;
            const maxY = centerY - edgeMargin;
            const tx = Math.abs(maxX / dx);
            const ty = Math.abs(maxY / dy);
            const distance = Math.min(tx, ty);
            const arrowX = centerX + dx * distance;
            const arrowY = centerY + dy * distance;
            const angle = Math.atan2(dy, dx) * 180 / Math.PI + 90;

            const prefabId = poi.dataset.prefabId;
            seen.add(prefabId);

            let arrow = this._arrowPool.get(prefabId);
            if (!arrow) {
                arrow = document.createElement('div');
                arrow.className = 'adventure-poi-arrow';
                arrow.innerHTML = `
                    <svg width="36" height="18" version="1.1" viewBox="0 0 9.6 6.4" xml:space="preserve" xmlns="http://www.w3.org/2000/svg"><path d="m0.808 6.4v-0.792h-0.808v-1.6h0.808v-0.8h0.8v-0.8h0.8v-0.8h0.8v-0.8h0.8v-0.808h1.6v0.808h0.8v0.8h0.8v0.8h0.8v0.8h0.8v0.8h0.792v1.6h-0.792v0.792h-0.8v-0.792h-0.8v0.792h-0.8v-0.792h-0.8v-0.8h-1.6v0.8h-0.8v0.792h-0.8v-0.792h-0.8v0.792zm2.4-0.792v-0.8h0.8v-0.8h1.6v0.8h0.8v0.8h0.8v-0.8h-0.8v-0.8h-0.8v-0.8h-1.6v0.8h-0.8v0.8h-0.8v0.8z" fill="#fff"/><path d="m4.008 0v0.808h-0.8v0.8h-0.8v0.8h-0.8v0.8h-0.8v0.8h-0.808v0.8h0.808v-0.8h0.8v-0.8h0.8v-0.8h0.8v-0.8h0.8v-0.8h1.6v0.8h0.8v0.8h0.8v0.8h0.8v0.8h0.8v0.8h0.792v-0.8h-0.792v-0.8h-0.8v-0.8h-0.8v-0.8h-0.8v-0.8h-0.8v-0.808z" fill="#9989c7"/></svg>
                `;
                arrowWrap.appendChild(arrow);
                this._arrowPool.set(prefabId, arrow);
            }

            arrow.style.display = '';
            arrow.style.transform = `translate(${arrowX}px, ${arrowY}px)`;
            arrow.firstElementChild.style.transform = `rotate(${angle}deg)`;
        });

        // Hide (but keep, for reuse) any pooled arrows that are no longer needed
        this._arrowPool.forEach((arrow, prefabId) => {
            if (!seen.has(prefabId))
                arrow.style.display = 'none';
        });
    }

    getTitle() {
        return t('ui.adventure.title');
    }

    onDestroy() {
        unmountOverworldStructureUpgrade(this.contentArea.querySelector('#overworld-structure-upgrade-camp'));
        this._panRafStopped = true;
        if (this.clouds)
            this.clouds.destroy();
        this._destroyHourglasses();
        clearInterval(this._hourglassCounterIntervalId);
        this.contentArea.removeEventListener('click', this._checkForClicks);
        document.removeEventListener('OnAdventureUnstaged', this._updatePOIs);
        document.removeEventListener('OnAdventureStaged', this._updatePOIs);
        document.removeEventListener('OnAdventureStarted', this._updatePOIs);
        document.removeEventListener('OnAdventureFinished', this._updatePOIs);
        document.removeEventListener('OnAdventureClaimed', this._updatePOIs);
        document.removeEventListener('OnAdventuresRegenerated', this._updatePOIs);
        document.removeEventListener('OnAdventureRegionReveal', this._updatePOIs);
        document.removeEventListener('OnResourceChangedLittleMoney', this._updateRerollButton);
        document.removeEventListener('OnAdventureStarted', this._updateRerollButton);
        document.removeEventListener('OnAdventuresRegenerated', this._updateRerollButton);
        document.removeEventListener('OnAdventureMapPanChange', this._updatePOIArrows);
        document.removeEventListener('OnAdventuresRegenerated', this._updatePOIArrows);
        document.removeEventListener('OnNewUnlockedFeature', this._updateRerollButton);
        document.removeEventListener('OnOverworldStructureStateChanged', this._onCampStateChanged);

    }

}

document.addEventListener('OnUIElementBtn', (event) => {
    const action = event.detail.target.closest('.adventure-action') || event.detail.target.closest('.adventure-action');
    if (!action)
        return;

    const notYetStartedCount = Object.values(Adventures).filter(a => a?.state === "unstaged" || a?.state === "staged").length;
    if (notYetStartedCount === 0)
        return;

    if (action.classList.contains('adventure-action-reroll'))
        document.dispatchEvent(new CustomEvent('OnAdventureRequestReroll', {detail: {}}));
});

document.addEventListener('OnResourceChanged', (event) => {
    if (!event.detail.resourceId.includes('money'))
        return;

    if (CurrentResources[event.detail.resourceId] < 5)
        document.dispatchEvent(new CustomEvent('OnResourceChangedLittleMoney'));
});


document.addEventListener('OnOverworldStructureUiRequested', (event) => {
    if (event.detail.ui !== 'adventures')
        return;

    const existing = Array.from(getUIElementsOfType('UiElementAdventures'));
    if (existing.length) {
        if (existing[0].isMinimized)
            existing[0].behaviors.get('minimize').toggleMinimize();
        existing[0].focus();
        return;
    }

    createUIElement(UiElementAdventures, {id: 'ui-element-adventure'});
});


// Restore pinned UI elements of this class on initialization
document.addEventListener('OnGameStartLate', function() {
    restorePinnedUIElements(UiElementAdventures);
}, { once: true });