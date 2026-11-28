import {UnlockedInnovations} from './state.db96310d5d48.js';
import {t} from './i18n.a04ffa4ca42e.js';
import {UIElement, createUIElement, setSingletonUIElement, restorePinnedUIElements, getUIElementsOfType} from './ui-element.f1830a9ffb6a.js';
import {PrefabBuildings, Innovations, Resources, UltimateBuilding, decodeGameDataText} from './_game-data.edf2159c5424.js';
import {createImage, resourceIcon} from './ui-html.deb034b8b25e.js';
import {mountOverworldStructureUpgrade, unmountOverworldStructureUpgrade} from './overworld-structures-upgrade-control.1a824f80dbbf.js';
import {getStage} from './overworld-structures-system.9917b8ca5b05.js';
import {
    canPurchaseUltimateInnovation,
    getUltimateBuildingEntry,
    getUltimateConditionProgress,
    getUltimateCost,
    getUltimateRequiredInnovations,
    isUltimateFeatureUnlocked,
    isUltimateInnovationUnlocked,
    purchaseUltimateInnovation,
    ULTIMATE_ARCHIVE_STRUCTURE_ID,
    ULTIMATE_MIN_STAGE
} from './ultimate-building-system.0e096116fa7b.js';


class UiElementProgress extends UIElement {
    constructor(options = {}) {
        super({
            width: 1280,
            minWidth: 500,
            minHeight: 150,
            draggable: true,
            resizable: true,
            minimizable: true,
            pinnable: true,
            closable: true,
            locatable: false,
            ...options
        });

        setSingletonUIElement('UiElementProgress');

        this.ultimateRefreshFrame = null;
        this.ultimateRows = [];

        this.onInnovationAdded = () => {
            this.setupContent();
        };
        document.addEventListener('OnInnovationAdded', this.onInnovationAdded);

        this.onUltimateRefresh = () => this.queueUltimateRefresh();
        document.addEventListener('OnResourceChanged', this.onUltimateRefresh);
        document.addEventListener('OnTick', this.onUltimateRefresh);
        document.addEventListener('OnTickFastForward', this.onUltimateRefresh);
        document.addEventListener('OnTrackerChanged', this.onUltimateRefresh);

        this.onUltimatePurchased = () => this.refreshUltimateList();
        document.addEventListener('OnUltimateInnovationPurchased', this.onUltimatePurchased);

        this.onOverworldStructureStateChanged = (event) => {
            if (event.detail?.structureId === ULTIMATE_ARCHIVE_STRUCTURE_ID)
                this.refreshUltimateList();
        };
        document.addEventListener('OnOverworldStructureStateChanged', this.onOverworldStructureStateChanged);

        this.onUltimateClick = (event) => {
            const unlockButton = event.target.closest('.btn-unlock-ultimate-knowledge');
            if (!unlockButton || unlockButton.disabled)
                return;
            const row = unlockButton.closest('.ultimate-innovation-row');
            if (row)
                purchaseUltimateInnovation(row.dataset.buildingId);
        };
        document.addEventListener('click', this.onUltimateClick);

        this.setupContent();
    }

    setupContent() {
        // Rebuilding the archive empties it for a moment, which would clamp the
        // scroll position to the top before the new list is mounted again.
        const scrollTop = this.contentArea.scrollTop;
        const scrollLeft = this.contentArea.scrollLeft;

        const {
            countAllTotal, countAll,
            countRuinTotal, countRuin,
            countVisitorTotal, countVisitor,
            countOverworldTotal, countOverworld,
            countUltimateTotal, countUltimate
        } = countInnovationProgress();
        const summary = `<h1>${t('ui.progress.heading', {done: countAll, total: countAllTotal})}</h1><small>${t('ui.progress.summary', {
            ruin: countRuin, ruinTotal: countRuinTotal,
            visitor: countVisitor, visitorTotal: countVisitorTotal,
            overworld: countOverworld, overworldTotal: countOverworldTotal,
            ultimate: countUltimate, ultimateTotal: countUltimateTotal
        })}</small>`;
        const text = summary + createUnlockedInnovationsWordCloud()
            + '<div id="overworld-structure-upgrade-archive"></div>'
            + '<div id="overworld-structure-ultimate-innovations"></div>';
        queueMicrotask(() => {
            setupWordCloudEvents();
        });

        this.replaceContent(text);

        mountOverworldStructureUpgrade(
            this.contentArea.querySelector('#overworld-structure-upgrade-archive'),
            'overworld-structure-archive'
        );

        this.refreshUltimateList();

        this.contentArea.scrollTop = scrollTop;
        this.contentArea.scrollLeft = scrollLeft;
    }

    refreshUltimateList() {
        const container = this.contentArea?.querySelector('#overworld-structure-ultimate-innovations');
        if (!container)
            return;
        container.innerHTML = ultimateListHtml(getStage(ULTIMATE_ARCHIVE_STRUCTURE_ID));
        this.cacheUltimateRows(container);
    }

    // The per-frame refresh must not query the DOM for every row again, so the
    // elements it updates are kept once per rebuild.
    cacheUltimateRows(container) {
        this.ultimateRows = [...container.querySelectorAll('.ultimate-innovation-row')].map((row) => ({
            row,
            buildingId: row.dataset.buildingId,
            condition: row.querySelector('.ultimate-innovation-condition'),
            unlockBtn: row.querySelector('.btn-unlock-ultimate-knowledge'),
            label: row.querySelector('.ultimate-unlock-label')
        }));
    }

    queueUltimateRefresh() {
        if (this.ultimateRefreshFrame !== null)
            return;
        this.ultimateRefreshFrame = requestAnimationFrame(() => {
            this.ultimateRefreshFrame = null;
            this.refreshUltimateRowStates();
        });
    }

    // Resource changes and tracker ticks fire several times per second in the late
    // game. Rebuilding the whole list each time is wasteful, so only the changing
    // text and the disabled state are refreshed, coalesced to one pass per frame.
    refreshUltimateRowStates() {
        for (const {row, buildingId, condition, unlockBtn, label} of this.ultimateRows) {
            const entry = getUltimateBuildingEntry(buildingId);
            if (!entry)
                continue;

            if (condition)
                condition.textContent = ultimateConditionText(entry, getUltimateConditionProgress(buildingId));

            row.dataset.tooltip = ultimateTooltipText(buildingId);

            if (unlockBtn && !row.classList.contains('is-unlocked')) {
                const canBuy = canPurchaseUltimateInnovation(buildingId);
                const state = canBuy ? 'buyable' : 'locked';
                // Replacing the label markup would restart the ultimate-word-pulse
                // animation, so only touch it when the state actually changes.
                if (unlockBtn.dataset.unlockState !== state) {
                    unlockBtn.dataset.unlockState = state;
                    unlockBtn.disabled = !canBuy;
                    if (label)
                        label.innerHTML = canBuy ? ultimateUnlockLabel() : t('ui.progress.stillLocked');
                }
            }
        }
    }

    onDestroy() {
        unmountOverworldStructureUpgrade(this.contentArea.querySelector('#overworld-structure-upgrade-archive'));
        document.removeEventListener('OnInnovationAdded', this.onInnovationAdded);
        document.removeEventListener('OnResourceChanged', this.onUltimateRefresh);
        document.removeEventListener('OnTick', this.onUltimateRefresh);
        document.removeEventListener('OnTickFastForward', this.onUltimateRefresh);
        document.removeEventListener('OnTrackerChanged', this.onUltimateRefresh);
        document.removeEventListener('OnUltimateInnovationPurchased', this.onUltimatePurchased);
        document.removeEventListener('OnOverworldStructureStateChanged', this.onOverworldStructureStateChanged);
        document.removeEventListener('click', this.onUltimateClick);
        this.ultimateRows = [];
        if (this.ultimateRefreshFrame !== null) {
            cancelAnimationFrame(this.ultimateRefreshFrame);
            this.ultimateRefreshFrame = null;
        }
    }

    getTitle() {
        return t('ui.progress.title');
    }
}

function ultimateConditionText(entry, progress) {
    const condition = entry.condition;
    const target = condition.target;
    let label;
    if (condition.tracker === 'building-built')
        label = target === 'any' ? t('ui.progress.condition.buildAny') : t('ui.progress.condition.build', {name: decodeGameDataText(PrefabBuildings[target]?.name || target)});
    else if (condition.tracker === 'resource-earned')
        label = target === 'any' ? t('ui.progress.condition.earnAny') : t('ui.progress.condition.earn', {name: decodeGameDataText(Resources[target]?.name || target)});
    else if (condition.tracker === 'adventure-completed')
        label = target === 'any' ? t('ui.progress.condition.completeAnyAdventure') : t('ui.progress.condition.completeAdventure', {name: target});
    else if (condition.tracker === 'person-arrived')
        label = target === 'any' ? t('ui.progress.condition.welcomeAny') : t('ui.progress.condition.welcome', {name: target});
    else if (condition.tracker === 'school-lessons')
        label = t('ui.progress.condition.teachLessons');
    else if (condition.tracker === 'resource-at-once')
        label = target === 'bedsCapacity'
            ? t('ui.progress.condition.bedsAtOnce')
            : t('ui.progress.condition.haveAtOnce', {name: decodeGameDataText(Resources[target]?.name || target)});
    else if (condition.tracker === 'lifter-collected')
        label = t('ui.progress.condition.lifters');
    else if (condition.tracker === 'resource-produced')
        label = t('ui.progress.condition.produce', {name: decodeGameDataText(Resources[target]?.name || target)});
    else if (condition.tracker === 'ore-smelted')
        label = t('ui.progress.condition.smelt');
    else if (condition.tracker === 'production-storage-at-once')
        label = t('ui.progress.condition.storageAtOnce');
    else if (condition.tracker === 'production-resource-used')
        label = t('ui.progress.condition.useInProduction', {name: decodeGameDataText(Resources[target]?.name || target)});
    else
        label = `${condition.tracker} ${target}`;
    return t('ui.progress.condition.prefix', {label, current: Math.min(progress.current, progress.amount), amount: progress.amount});
}

// The tooltip value is HTML (it contains resource icons), so it has to be escaped
// for the attribute it is written into. The browser decodes the entities again when
// reading dataset.tooltip, which then gets assigned to innerHTML by the tooltip system.
function escapeTooltipAttribute(text) {
    return text
        .replace(/&/g, '&amp;')
        .replace(/"/g, '&quot;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;');
}

function starImg(unlocked) {
    return `<img class="ultimate-star${unlocked ? ' ultimate-star-filled' : ''}" src="../images/icon-star-${unlocked ? 'filled' : 'empty'}.svg" alt="" width="24" height="24">`;
}

function ultimateRewardText(buildingId) {
    const entry = getUltimateBuildingEntry(buildingId);
    const reward = Innovations[entry.innovationId];
    const rewardName = decodeGameDataText(reward?.name || entry.innovationId);
    const rewardDescription = decodeGameDataText(reward?.effectDescription || '');
    return t('ui.progress.reward', {reward: `${rewardName}${rewardDescription ? ` — ${rewardDescription}` : ''}`});
}

// Uses the shared resource label so a cost can name any resource, not just florin.
function ultimateCostHtml(buildingId) {
    return getUltimateCost(buildingId)
        .map(({resource, value}) => resourceIcon(Resources[resource], value))
        .join('');
}

function ultimateTooltipText(buildingId) {
    // An unlocked building shows only its reward; condition and cost are done.
    if (isUltimateInnovationUnlocked(buildingId))
        return ultimateRewardText(buildingId);

    const entry = getUltimateBuildingEntry(buildingId);
    const progress = getUltimateConditionProgress(buildingId);
    const required = getUltimateRequiredInnovations(buildingId);
    const unlockedCount = required.filter((id) => UnlockedInnovations.includes(id)).length;
    const stillNeeded = required.length - unlockedCount;
    const cost = ultimateCostHtml(buildingId);

    const parts = [
        ultimateConditionText(entry, progress),
        stillNeeded > 0
            ? t('ui.progress.innovationsNeeded', {unlocked: unlockedCount, total: required.length, needed: stillNeeded})
            : t('ui.progress.innovations', {unlocked: unlockedCount, total: required.length})
    ];
    if (cost)
        parts.push(t('ui.progress.cost', {cost}));
    return parts.join('<br>');
}

function ultimateUnlockLabel() {
    return t('ui.progress.unlock');
}

function ultimateListHtml(stage) {
    if (stage < ULTIMATE_MIN_STAGE || !isUltimateFeatureUnlocked())
        return '';

    const buildingIds = Object.keys(UltimateBuilding)
        .filter((buildingId) => PrefabBuildings[buildingId])
        .sort((a, b) => decodeGameDataText(PrefabBuildings[a].name || a)
            .localeCompare(decodeGameDataText(PrefabBuildings[b].name || b)));

    const rows = buildingIds.map((buildingId) => {
        const entry = getUltimateBuildingEntry(buildingId);
        if (!entry)
            return '';
        const prefab = PrefabBuildings[buildingId];
        const buildingName = decodeGameDataText(prefab.name || buildingId);
        const required = getUltimateRequiredInnovations(buildingId);
        const unlocked = isUltimateInnovationUnlocked(buildingId);
        const canBuy = canPurchaseUltimateInnovation(buildingId);
        const progress = getUltimateConditionProgress(buildingId);

        const rewardText = ultimateRewardText(buildingId);
        const cost = ultimateCostHtml(buildingId);

        const imageName = Array.isArray(prefab.imageName) ? prefab.imageName[0] : prefab.imageName;
        const buildingImage = imageName ? createImage(imageName, 'ultimate-building-image', 'alt="" draggable="false"') : '';
        const stars = required.map((id) => starImg(UnlockedInnovations.includes(id))).join('') || '—';

        const action = unlocked
            ? `<span class="ultimate-innovation-unlocked-label">${t('ui.progress.unlocked')}</span>`
            : `<button class="btn-unlock-ultimate-knowledge" data-unlock-state="${canBuy ? 'buyable' : 'locked'}"${canBuy ? '' : ' disabled'}>
                   <span class="ultimate-unlock-label">${canBuy ? ultimateUnlockLabel() : t('ui.progress.stillLocked')}</span>
                   ${cost ? `<span class="ultimate-unlock-cost">${cost}</span>` : ''}
               </button>`;

        return `
            <div class="ultimate-innovation-row${unlocked ? ' is-unlocked' : ''}" data-building-id="${buildingId}" data-tooltip="${escapeTooltipAttribute(ultimateTooltipText(buildingId))}" data-tooltip-title="${escapeTooltipAttribute(buildingName)}">
                ${buildingImage}
                <div class="ultimate-innovation-info">
                    <span class="ultimate-innovation-name">${buildingName}</span>
                    ${unlocked ? '' : `<span class="ultimate-innovation-innovations-line">${t('ui.progress.innovationsLabel')} <span class="ultimate-innovation-stars">${stars}</span></span>`}
                    ${unlocked ? '' : `<span class="ultimate-innovation-condition">${ultimateConditionText(entry, progress)}</span>`}
                    <span class="ultimate-innovation-reward${unlocked ? ' ultimate-innovation-reward-unlocked' : ''}">${rewardText}</span>
                </div>
                <div class="ultimate-innovation-action">${action}</div>
            </div>
        `;
    }).filter(Boolean).join('');

    return `
        <div class="overworld-structure-ultimate-list">
            <h1>${t('ui.progress.ultimateHeading')}</h1>
            <p class="ultimate-innovation-explanation">${t('ui.progress.ultimateExplanation')}</p>
            ${rows}
        </div>
    `;
}


document.addEventListener('OnOverworldStructureUiRequested', (event) => {
    if (event.detail.ui !== 'progress')
        return;

    const existing = Array.from(getUIElementsOfType('UiElementProgress'));
    if (existing.length) {
        if (existing[0].isMinimized)
            existing[0].behaviors.get('minimize').toggleMinimize();
        existing[0].focus();
        return;
    }

    createUIElement(UiElementProgress, {id: 'ui-element-progress'});
});



// Restore pinned UI elements of this class on initialization
document.addEventListener('OnGameStartLate', function() {
    restorePinnedUIElements(UiElementProgress);
}, { once: true });


function countInnovationProgress() {
    return Object.entries(Innovations).reduce((acc, [key, innovation]) => {
        acc.countAllTotal++;

        if (innovation.source === 'dungeon-ruin') {
            acc.countRuinTotal++;
        }

        if (innovation.source === 'visitor-drifter') {
            acc.countVisitorTotal++;
        }

        if (innovation.source === 'overworld-structure') {
            acc.countOverworldTotal++;
        }

        if (innovation.source === 'ultimate-building') {
            acc.countUltimateTotal++;
        }

        if (UnlockedInnovations.includes(key)) {
            acc.countAll++;

            if (innovation.source === 'dungeon-ruin') {
                acc.countRuin++;
            }

            if (innovation.source === 'visitor-drifter') {
                acc.countVisitor++;
            }

            if (innovation.source === 'overworld-structure') {
                acc.countOverworld++;
            }

            if (innovation.source === 'ultimate-building') {
                acc.countUltimate++;
            }
        }

        return acc;
    }, {
        countAllTotal: 0,
        countAll: 0,
        countRuinTotal: 0,
        countRuin: 0,
        countVisitorTotal: 0,
        countVisitor: 0,
        countOverworldTotal: 0,
        countOverworld: 0,
        countUltimateTotal: 0,
        countUltimate: 0
    });
}


function createUnlockedInnovationsWordCloud() {
    // Create the main container with word-cloud class
    let html = '<div class="word-cloud" id="unlocked-innovations-cloud">';

    html += '<div id="menu-innovations-stars-wrap">';
    const allInnovationIds = Object.keys(Innovations);
    const unlockedInnovationIds = UnlockedInnovations.filter(id => Innovations[id]);
    for (let i=0; i < unlockedInnovationIds.length; i++) {
        html += '<img class="menu-innovations-star" src="../images/icon-star-filled.svg">';
    }
    for (let i=unlockedInnovationIds.length; i < allInnovationIds.length; i++) {
        html += '<img class="menu-innovations-star-empty" src="../images/icon-star-empty.svg">';
    }
    html += '</div>';


    // Create a map to count occurrences of building names
    const innovationTypeCount = {};
    const innovationMap = {};

    // First pass: count buildings and map buildings to innovations
    UnlockedInnovations.forEach(innovationId => {
        const innovation = Innovations[innovationId];

        if (innovation.source === 'ultimate-building')
            return;

        if (innovation.target !== 'building') {
            const categoryName = innovation.category[0];
            innovationTypeCount[categoryName] = (innovationTypeCount[categoryName] || 0) + 1;
            if (!innovationMap[categoryName]) {
                innovationMap[categoryName] = [];
            }
            innovationMap[categoryName].push(innovation.name);
            return;
        }

        innovation.affectedBuildings.forEach(buildingId => {
            const buildingName = PrefabBuildings[buildingId].name;
            innovationTypeCount[buildingName] = (innovationTypeCount[buildingName] || 0) + 1;
            if (!innovationMap[buildingName]) {
                innovationMap[buildingName] = [];
            }
            innovationMap[buildingName].push(innovation.name);
        });
    });

    // Calculate font sizes based on counts
    const minCount = Math.min(...Object.values(innovationTypeCount));
    const maxCount = Math.max(...Object.values(innovationTypeCount));
    const minFontSize = 1;
    const maxFontSize = 3;

    // Generate a unique ID for this word cloud instance
    const cloudId = 'cloud-innovations';

    // Second pass: create word cloud items with varying sizes
    Object.keys(innovationTypeCount).forEach((buildingName, index) => {
        const count = innovationTypeCount[buildingName];
        // Calculate font size between minFontSize and maxFontSize based on count
        let fontSize;
        if (maxCount === minCount) {
            fontSize = minFontSize + (maxFontSize - minFontSize) / 2;
        } else {
            fontSize = minFontSize + ((count - minCount) / (maxCount - minCount)) * (maxFontSize - minFontSize);
        }

        // Generate tooltip content with all innovations for this building
        const innovations = innovationMap[buildingName].join(',<br/> ');
        const itemId = `item-${cloudId}-${index}`;
        const tooltipId = `tooltip-${cloudId}-${index}`;

        // Add the word cloud item with appropriate size and custom tooltip
        html += `<div class="word-cloud-item-container">
                    <span id="${itemId}" 
                          class="word-cloud-item" 
                          style="font-size: ${fontSize}em;"
                          data-menu-cloud-id="${tooltipId}">
                        ${buildingName}
                    </span>
                    <div id="${tooltipId}" class="word-cloud-tooltip">
                        <strong>${buildingName}</strong>:<br/> ${innovations}
                    </div>
                 </div>`;
    });
    html += '</div>';

    return html;
}

// Separate function to set up the event handlers
function setupWordCloudEvents() {
    // Set up event listeners for all word cloud items
    document.querySelectorAll('.word-cloud-item').forEach(item => {
        const tooltipId = item.getAttribute('data-menu-cloud-id');
        const tooltip = document.getElementById(tooltipId);

        // Touch and click handler
        item.addEventListener('click', function(e) {
            e.preventDefault();

            // Hide all other tooltips first
            document.querySelectorAll('.word-cloud-tooltip.active').forEach(activeTooltip => {
                if (activeTooltip.id !== tooltipId) {
                    activeTooltip.classList.remove('active');
                }
            });

            // Toggle this tooltip
            tooltip.classList.toggle('active');
        });

    });

    // Close all tooltips when clicking outside
    document.addEventListener('click', function(e) {
        if (!e.target.closest('.word-cloud-item') && !e.target.closest('.word-cloud-tooltip')) {
            document.querySelectorAll('.word-cloud-tooltip.active').forEach(tooltip => {
                tooltip.classList.remove('active');
            });
        }
    });

    // // Set up close button event
    // document.getElementById('btn-unlocked-innovations-close').addEventListener('click', function() {
    //     // Add your close functionality here
    //     const container = document.getElementById('unlocked-innovations-cloud').closest('.window-container');
    //     if (container) {
    //         container.remove();
    //     }
    // });
}

