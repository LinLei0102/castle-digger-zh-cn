import {Adventures, Persons} from './state.db96310d5d48.js';
import {timeFormatDisplay} from './utils.147fef576016.js';
import {t} from './i18n.a04ffa4ca42e.js';


// Renders a round "party" marker on the adventure map, walking a wiggly path
// between the castle and the adventure's POI while the adventure state is "started".


const MAP_VIEWBOX_WIDTH = 2048;
const MAP_VIEWBOX_HEIGHT = 1536;

// Same fallback coordinate used for POIs without explicit coordinates in
// ui-element-adventure.js - this *is* the castle position.
const CASTLE_COORD = { x: 641, y: 1203 };

const WIGGLE_SEGMENT_COUNT = 5;
// How fast the displayed position catches up to the adventure's true progress.
// This is used as a catch-up feature when utilizing travel rations.
const PROGRESS_CATCHUP_RATE = 0.0015;

function getPersonImageSrc(person) {
    if (!person?.imageName)
        return '';
    return `${person.imageName}`;
}

function hashString(str) {
    let hash = 0;
    for (let i = 0; i < str.length; i++) {
        hash = (hash << 5) - hash + str.charCodeAt(i);
        hash |= 0;
    }
    return hash;
}

function quadraticBezierPoint(p0, p1, p2, progress) {
    const mt = 1 - progress;
    return {
        x: mt * mt * p0.x + 2 * mt * progress * p1.x + progress * progress * p2.x,
        y: mt * mt * p0.y + 2 * mt * progress * p1.y + progress * progress * p2.y
    };
}

function buildWiggleSegments(entity) {
    const start = CASTLE_COORD;
    const end = entity.currentCoordinate ?? entity.coordinates?.[0] ?? CASTLE_COORD;
    const dx = end.x - start.x;
    const dy = end.y - start.y;

    const waypoints = [];
    for (let i = 0; i <= WIGGLE_SEGMENT_COUNT; i++) {
        const ratio = i / WIGGLE_SEGMENT_COUNT;
        waypoints.push({ x: start.x + dx * ratio, y: start.y + dy * ratio });
    }

    const segments = [];
    for (let i = 0; i < WIGGLE_SEGMENT_COUNT; i++) {
        const segStart = waypoints[i];
        const segEnd = waypoints[i + 1];
        const segDx = segEnd.x - segStart.x;
        const segDy = segEnd.y - segStart.y;
        const segDist = Math.hypot(segDx, segDy) || 1;
        const nx = -segDy / segDist;
        const ny = segDx / segDist;

        const sign = (i % 2 === 0) ? 1 : -1;
        const hash = hashString(`${entity.id}-wiggle-${i}`);
        const magnitude = 0.45 + (Math.abs(hash) % 100) / 100 * 0.4;
        const offset = segDist * magnitude * sign;

        const midX = (segStart.x + segEnd.x) / 2;
        const midY = (segStart.y + segEnd.y) / 2;
        const control = { x: midX + nx * offset, y: midY + ny * offset };

        segments.push({ start: segStart, control, end: segEnd });
    }
    return segments;
}

function buildPathD(segments) {
    let d = `M ${segments[0].start.x},${segments[0].start.y}`;
    for (const seg of segments)
        d += ` Q ${seg.control.x},${seg.control.y} ${seg.end.x},${seg.end.y}`;
    return d;
}

function getPointOnSegments(segments, globalT) {
    if (!segments || segments.length === 0)
        return CASTLE_COORD;

    const count = segments.length;
    const safeT = Number.isFinite(globalT) ? globalT : 0;
    const clamped = Math.min(0.999999999, Math.max(0, safeT));
    const scaled = clamped * count;
    const index = Math.min(count - 1, Math.max(0, Math.floor(scaled)));
    const seg = segments[index];
    if (!seg)
        return CASTLE_COORD;

    const localT = scaled - index;
    return quadraticBezierPoint(seg.start, seg.control, seg.end, localT);
}

function getPathT(progressRatio) {
    const r = Math.min(1, Math.max(0, progressRatio));
    if (r <= 0.3) return r / 0.3;
    if (r <= 0.6) return 1;
    if (r <= 0.9) return 1 - (r - 0.6) / 0.3;
    return 0;
}

export {
    buildWiggleSegments,
    buildPathD,
    getPointOnSegments,
    getPathT,
    getPersonImageSrc
};

class AdventurePartyManager {
    constructor() {
        this.entries = new Map(); // adventureId -> { marker, hoverEl, path, segments, displayedProgress }
        this._overlaySize = { width: 0, height: 0 };

        this._onStarted = this._onStarted.bind(this);
        this._onRemoveEvent = this._onRemoveEvent.bind(this);
        this._frame = this._frame.bind(this);

        document.addEventListener('OnAdventureStarted', this._onStarted);
        document.addEventListener('OnAdventureClaimed', this._onRemoveEvent);
        document.addEventListener('OnAdventureStaged', this._onRemoveEvent);
        document.addEventListener('OnAdventureUnstaged', this._onRemoveEvent);

        this._rafId = requestAnimationFrame(this._frame);
    }

    _getMapInner() {
        const poiWrap = document.querySelector('#adventure-poi-wrap');
        return poiWrap ? poiWrap.parentElement : null;
    }

    _ensureOverlays(mapInner) {
        let svg = mapInner.querySelector('#adventure-party-path-svg');
        if (!svg || !svg.isConnected) {
            svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
            svg.id = 'adventure-party-path-svg';
            svg.setAttribute('viewBox', `0 0 ${MAP_VIEWBOX_WIDTH} ${MAP_VIEWBOX_HEIGHT}`);
            svg.setAttribute('preserveAspectRatio', 'none');
            const poiWrap = mapInner.querySelector('#adventure-poi-wrap');
            mapInner.insertBefore(svg, poiWrap);
            this._overlaySize = { width: 0, height: 0 }; // force a resize pass below
        }

        let wrap = mapInner.querySelector('#adventure-party-wrap');
        if (!wrap || !wrap.isConnected) {
            wrap = document.createElement('div');
            wrap.id = 'adventure-party-wrap';
            // Rendered above the path line, below the POI pins.
            const poiWrap = mapInner.querySelector('#adventure-poi-wrap');
            mapInner.insertBefore(wrap, poiWrap);
            this._overlaySize = { width: 0, height: 0 };
        }

        const width = mapInner.offsetWidth;
        const height = mapInner.offsetHeight;
        if (width !== this._overlaySize.width || height !== this._overlaySize.height) {
            this._overlaySize = { width, height };
            [svg, wrap].forEach((el) => {
                el.style.width = `${width}px`;
                el.style.height = `${height}px`;
            });
        }

        return { svg, wrap };
    }

    _createEntry(adventureId, adventure, initialProgress = 0) {
        const mapInner = this._getMapInner();
        if (!mapInner)
            return null;

        const { svg, wrap } = this._ensureOverlays(mapInner);
        const segments = buildWiggleSegments(adventure);

        const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
        path.dataset.adventureId = adventureId;
        path.setAttribute('d', buildPathD(segments));
        path.setAttribute('fill', 'none');
        path.setAttribute('stroke', '#7EF3FF');
        path.setAttribute('stroke-width', '2');
        path.setAttribute('stroke-linecap', 'square');
        path.setAttribute('stroke-dasharray', '4 5');
        svg.appendChild(path);

        const personId = adventure.assignedPersonIds?.[0];
        const person = personId != null ? Persons[personId] : null;
        const imageSrc = getPersonImageSrc(person);

        const marker = document.createElement('button');
        marker.type = 'button';
        marker.className = 'adventure-party adventure-action adventure-action-poi';
        marker.dataset.prefabId = adventureId;
        marker.dataset.adventureId = adventureId;
        marker.dataset.tooltipIsTrivial = 'true';

        const imageWrap = document.createElement('span');
        imageWrap.className = 'adventure-party-image-wrap';
        imageWrap.style.background = person?.bgColor || '#3a2f52';

        if (imageSrc) {
            const img = document.createElement('img');
            img.className = 'adventure-party-image';
            img.src = imageSrc;
            img.alt = '';
            imageWrap.appendChild(img);
        }
        marker.appendChild(imageWrap);

        const outline = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
        outline.setAttribute('class', 'adventure-party-outline');
        outline.setAttribute('viewBox', '0 0 1 1');
        outline.setAttribute('preserveAspectRatio', 'none');
        outline.setAttribute('aria-hidden', 'true');
        outline.setAttribute('focusable', 'false');
        const outlinePolygon = document.createElementNS('http://www.w3.org/2000/svg', 'path');
        outlinePolygon.setAttribute('d', 'M 0.286,0.93 H 0.144 V 0.858 H 0.072 V 0.714 H 0 V 0.286 H 0.072 V 0.144 H 0.144 V 0.072 H 0.286 V 0 H 0.714 V 0.072 H 0.858 V 0.144 H 0.93 V 0.286 H 1 V 0.714 H 0.93 V 0.858 H 0.858 V 0.93 H 0.714 V 1 H 0.286 Z M 0.644,0.858 H 0.786 V 0.786 H 0.858 V 0.644 H 0.93 V 0.358 H 0.858 V 0.214 H 0.786 V 0.144 H 0.644 V 0.072 H 0.358 V 0.144 H 0.214 v 0.07 H 0.144 V 0.358 H 0.072 v 0.286 h 0.072 v 0.142 h 0.07 V 0.858 H 0.358 V 0.93 h 0.286 z');        outline.appendChild(outlinePolygon);
        marker.appendChild(outline);

        wrap.appendChild(marker);

        // Only used the very first time this entry is created - see the two
        // call sites (_onStarted vs _frame's reopen/self-heal path) for how
        // this is chosen: 0 for a real departure, the true ratio for a snap.
        const entry = { marker, path, segments, displayedProgress: initialProgress };
        this.entries.set(adventureId, entry);
        return entry;
    }

    _getOrCreateEntry(adventureId, adventure, initialProgress) {
        let entry = this.entries.get(adventureId);
        if (entry && (!entry.marker.isConnected || !entry.path.isConnected)) {
            this._removeAdventure(adventureId);
            entry = null;
        }
        return entry || this._createEntry(adventureId, adventure, initialProgress);
    }

    _getTrueProgressRatio(adventure) {
        const duration = Number(adventure.duration);
        const timeProgress = Number(adventure.timeProgress);
        return Math.min(1, Math.max(0, timeProgress / duration));
    }

    _advanceProgress(entry, adventure) {
        const target = this._getTrueProgressRatio(adventure);
        if (!Number.isFinite(entry.displayedProgress))
            entry.displayedProgress = 0;

        const diff = target - entry.displayedProgress;
        entry.displayedProgress = Math.abs(diff) < 0.0005 ? target : entry.displayedProgress + diff * PROGRESS_CATCHUP_RATE;
    }

    _applyPosition(entry) {
        const pathT = getPathT(entry.displayedProgress);
        const point = getPointOnSegments(entry.segments, pathT);
        entry.marker.style.left = `${(point.x / MAP_VIEWBOX_WIDTH) * 100}%`;
        entry.marker.style.top = `${(point.y / MAP_VIEWBOX_HEIGHT) * 100}%`;
        entry.marker.style.zIndex = Math.round(point.y);
    }

    _updateAdventurePartyTooltip(marker, adventure) {
        const remainingTime = Math.max(0, Number(adventure.duration) - Number(adventure.timeProgress));
        const unit = document.createElement('span');
        const value = timeFormatDisplay(remainingTime, unit, 60);
        const unitLabel = unit.classList.contains('hours') ? t('ui.adventure.unit.hours') : unit.classList.contains('min') ? t('ui.adventure.unit.minutes') : t('ui.adventure.unit.seconds');
        marker.dataset.tooltip = t('ui.general.timeRemaining', {time: `${value} ${unitLabel}`});
    }

    _removeAdventure(adventureId) {
        const entry = this.entries.get(adventureId);
        if (!entry)
            return;
        entry.marker.remove();
        entry.path.remove();
        this.entries.delete(adventureId);
    }

    _onStarted(event) {
        const adventureId = event.detail?.adventureId;
        const adventure = Adventures[adventureId];
        if (!adventure)
            return;

        // A real departure should always visibly leave from the castle, even if timeProgress is already non-zero
        // (e.g. rations applied before this event fired) - the catch-up easing sweeps it to the true position quickly.
        // If the map isn't open right now, this is skipped.
        // _frame will place the marker correctly (with no sweep) once it opens.
        const entry = this._getOrCreateEntry(adventureId, adventure, 0);
        if (!entry)
            return;

        this._advanceProgress(entry, adventure);
        this._updateAdventurePartyTooltip(entry.marker, adventure);
        this._applyPosition(entry);
    }

    _onRemoveEvent(event) {
        // OnAdventureFinished is dispatched with `id`, not `adventureId`.
        const adventureId = event.detail?.adventureId ?? event.detail?.id;
        if (adventureId != null)
            this._removeAdventure(adventureId);
    }

    // Runs every animation frame: creates entries that should exist but don't
    // (e.g. the map UI was just reopened), advances/applies their positions,
    // and drops anything that no longer corresponds to a `started` adventure.
    _frame() {
        const mapInner = this._getMapInner();
        if (mapInner) {
            for (const adventureId in Adventures) {
                const adventure = Adventures[adventureId];
                if (!adventure || !['started'].includes(adventure.state))
                    continue;

                // Snap straight to the true position when opening the map.
                // A real departure already got its entry (with a 0 start) from _onStarted, so this only ever applies to genuinely new ones.
                const entry = this._getOrCreateEntry(adventureId, adventure, this._getTrueProgressRatio(adventure));
                if (!entry)
                    continue;

                this._advanceProgress(entry, adventure);
                this._updateAdventurePartyTooltip(entry.marker, adventure);
                this._applyPosition(entry);
            }

            for (const adventureId of Array.from(this.entries.keys())) {
                const adventure = Adventures[adventureId];
                const entry = this.entries.get(adventureId);
                const stillValid = adventure && ['started'].includes(adventure.state) && entry.marker.isConnected;
                if (!stillValid)
                    this._removeAdventure(adventureId);
            }
        }

        this._rafId = requestAnimationFrame(this._frame);
    }

    destroy() {
        if (this._rafId)
            cancelAnimationFrame(this._rafId);
        document.removeEventListener('OnAdventureStarted', this._onStarted);
        document.removeEventListener('OnAdventureClaimed', this._onRemoveEvent);
        document.removeEventListener('OnAdventureStaged', this._onRemoveEvent);
        document.removeEventListener('OnAdventureUnstaged', this._onRemoveEvent);
        this.entries.forEach((entry) => {
            entry.marker.remove();
            entry.path.remove();
        });
        this.entries.clear();
    }
}

let adventurePartyManagerInstance = null;
document.addEventListener('OnGameStart', () => {
    if (!adventurePartyManagerInstance)
        adventurePartyManagerInstance = new AdventurePartyManager();
}, { once: true });

export { AdventurePartyManager };