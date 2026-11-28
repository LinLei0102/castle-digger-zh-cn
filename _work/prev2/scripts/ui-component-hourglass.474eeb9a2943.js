import { UIComponent } from './ui-component.569fb224d1b4.js';
import {t} from './i18n.a04ffa4ca42e.js';

/**
 * UIHourglass — pixel-style hourglass timer component.
 * Requires ui-hourglass.css to be loaded on the page.
 *
 * Frame: 34x62px. Inner glass (sand chamber): centered 22x36px.
 *
 * Options:
 *   progress     {number} initial elapsed seconds (default 0)
 *   duration     {number} total seconds until the hourglass ends (default 60)
 *   delay        {number} seconds of progress to wait before the sand starts
 *                moving (default 0). E.g. duration=60, delay=20, sandAmount=30:
 *                the sand sits still until progress=20, then drains and
 *                flips at progress=50.
 *   flippable    {boolean} whether the hourglass flips and keeps draining
 *                once a bulb empties (default true). If false, the sand
 *                drains once and then just stays empty — no pause-and-flip.
 *   sandAmount   {number} seconds one drain cycle takes — e.g. 10 means the
 *                sand finishes draining every 10 seconds, then flips (or
 *                stops, per `flippable`) (default 10)
 *   sandColor    {string} CSS color for the sand pixels (default '#d9a441')
 *   frameSrc     {string} path to the hourglass frame PNG, 34x62
 *                (default '/images/hourglass.png'). Only its wood border,
 *                which falls outside the 22x36 canvas box, ends up visible.
 *   sandAtlasSrc {string} path to the 60-frame sand sprite atlas (alpha-only,
 *                tinted at runtime with sandColor). Default
 *                '/images/hourglass-sand-atlas.png'. Shared/cached across
 *                all instances; loads async.
 *   sandFallAtlasSrc {string} path to a small tileable grayscale+alpha mask
 *                (default '/images/hourglass-sand-falling-atlas.png') used
 *                for the falling-sand-grains overlay in the neck. Tinted
 *                once per instance with sandColor and set as the overlay's
 *                background-image; actually animating it (background-
 *                position/@keyframes) is left to CSS. Shared/cached across
 *                all instances like sandAtlasSrc.
 *   onEnd        {function} called once when progress reaches duration
 *   startPaused  {boolean} start in a paused state (default false)
 *
 * Public methods:
 *   setProgress(seconds) — resync progress externally (e.g. server time)
 *   pause() — freeze progress and animation
 *   resume() — continue from wherever it was paused
 *
 */


function timeRemainingTooltip(seconds) {
    return t('ui.general.timeRemainingSeconds', {seconds, count: seconds});
}

export class UIHourglass extends UIComponent {
    static _instances = new Set();
    static _listening = false;
    static ATLAS_FRAMES = 60;
    static _atlasImg = null;
    static _atlasLoading = null;

    // Duration (ms) of the CSS flip transition on .ui-hourglass-frame /
    // .ui-hourglass-canvas. Kept as a plain timer instead of listening for
    // 'transitionend' — simpler, and avoids edge cases like the event not
    // firing on hidden elements or firing once per animated property.
    static FLIP_DURATION_MS = 350;

    static _loadAtlas(src) {
        if (UIHourglass._atlasImg) return Promise.resolve(UIHourglass._atlasImg);
        if (!UIHourglass._atlasLoading) {
            UIHourglass._atlasLoading = new Promise((resolve) => {
                const img = new Image();
                img.onload = () => { UIHourglass._atlasImg = img; resolve(img); };
                img.onerror = () => resolve(null); // fall back gracefully
                img.src = src;
            });
        }
        return UIHourglass._atlasLoading;
    }

    // Shared loader for the small falling-sand-grains overlay atlas (a
    // tileable grayscale+alpha mask, meant to be tinted per-instance and
    // animated via CSS background-position). Cached across instances just
    // like the main sand atlas.
    static _fallAtlasImg = null;
    static _fallAtlasLoading = null;

    static _loadFallAtlas(src) {
        if (UIHourglass._fallAtlasImg) return Promise.resolve(UIHourglass._fallAtlasImg);
        if (!UIHourglass._fallAtlasLoading) {
            UIHourglass._fallAtlasLoading = new Promise((resolve) => {
                const img = new Image();
                img.onload = () => { UIHourglass._fallAtlasImg = img; resolve(img); };
                img.onerror = () => resolve(null); // fall back gracefully, overlay just stays empty
                img.src = src;
            });
        }
        return UIHourglass._fallAtlasLoading;
    }

    // Shared handler for the global 'OnTick' event (fires once per second).
    static _onTick = () => {
        for (const inst of UIHourglass._instances) {
            try {
                inst._tick();
            } catch (err) {
                // Never let one broken instance break the tick for everyone else
                UIHourglass._instances.delete(inst);
                console.error('UIHourglass: removing instance after update error', err);
            }
        }
    };


    static _ensureListening() {
        if (!UIHourglass._listening) {
            document.addEventListener('OnTick', UIHourglass._onTick);
            UIHourglass._listening = true;
        }
    }

    constructor(options = {}) {
        super(options);
        this.progress = Math.round(options.progress ?? 0);
        this.duration = Math.round(options.duration ?? 60);
        this.delay = Math.round(options.delay ?? 0);
        this.flippable = options.flippable ?? true;
        this.sandAmount = Math.max(1, Math.round(options.sandAmount ?? 10));
        this.sandColor = options.sandColor ?? '#d9a441';
        this.frameSrc = options.frameSrc ?? '/images/hourglass.png';
        this.sandAtlasSrc = options.sandAtlasSrc ?? '/images/hourglass-sand-atlas.png';
        this.sandFallAtlasSrc = options.sandFallAtlasSrc ?? '/images/hourglass-sand-falling-atlas.png';

        this._ended = false;
        this._paused = options.startPaused ?? false;
        this._ctx = null;
        this._mask = this._buildBulbMask();
        this._lastDrawnFraction = null;
        this._lastTooltipSeconds = null;
        this._lastFlipped = null;
        this._currentFraction = 0;

        // True while the frame+canvas are mid-rotation for a flip. Sand
        // repainting is suspended during this window (see _render/_paint).
        this._flipping = false;
        // Cleanup for any pending transitionend listener / fallback timer,
        // so destroy() can't leave a dangling handler behind.
        this._flipCleanup = null;
    }

    // Per-row [xStart, width] within the 22-wide glass (local coords,
    // 36 rows), matching the actual interior shape of hourglass.png
    // (frame is 34x62, glass interior is rows 13-48, cols 6-27).
    _buildBulbMask() {
        return [
            [8, 2], [0, 22], [0, 22], [0, 22], [0, 22], [0, 22],
            [0, 22], [0, 22], [0, 22], [0, 22], [1, 20], [2, 18],
            [4, 14], [5, 12], [6, 10], [7, 8], [8, 6], [9, 4],
            [9, 4], [9, 5], [7, 8], [6, 10], [5, 12], [4, 14],
            [2, 18], [1, 20], [0, 22], [0, 22], [0, 22], [0, 22],
            [0, 22], [0, 22], [0, 22], [0, 22], [0, 22], [8, 2],
        ];
    }

    createDOM() {
        const el = document.createElement('div');
        el.className = 'ui-hourglass';

        if (this.frameSrc) {
            const frame = document.createElement('img');
            frame.src = this.frameSrc;
            frame.draggable = false;
            frame.alt = '';
            frame.className = 'ui-hourglass-frame';
            el.appendChild(frame);
            this._frameEl = frame;
        } else {
            console.error('no hourglass frame provided')
        }

        const canvas = document.createElement('canvas');
        canvas.width = 22;
        canvas.height = 36;
        canvas.className = 'ui-hourglass-canvas';
        el.appendChild(canvas);

        this._canvas = canvas;
        this._ctx = canvas.getContext('2d', { alpha: true });
        this._ctx.imageSmoothingEnabled = false;

        // Falling sand; the actual animation is handled on the CSS side.
        const fall = document.createElement('div');
        fall.className = 'ui-hourglass-sand-fall';
        el.appendChild(fall);
        this._fallEl = fall;

        // Offscreen buffer used to tint the atlas frame per-instance without
        this._sandBuffer = document.createElement('canvas');
        this._sandBuffer.width = 22;
        this._sandBuffer.height = 36;
        this._sandCtx = this._sandBuffer.getContext('2d', { alpha: true });
        this._sandCtx.imageSmoothingEnabled = false;

        el.dataset.tooltip = timeRemainingTooltip(this._remainingSeconds());
        return el;
    }

    mount(container) {
        const el = super.mount(container);
        UIHourglass._loadAtlas(this.sandAtlasSrc).then(() => {
            this._lastDrawnFraction = null; // force a repaint now that the atlas is ready
            if (!this._flipping) this._paint(this._currentFraction);
        });
        UIHourglass._loadFallAtlas(this.sandFallAtlasSrc).then((img) => {
            this._applySandFallTint(img);
        });
        this._render();
        UIHourglass._instances.add(this);
        UIHourglass._ensureListening();
        return el;
    }

    // Tints the shared grayscale+alpha falling-grains mask with this
    // instance's sandColor (same source-in trick as the main sand atlas)
    // and sets the result as the overlay's background-image. Runs once per
    // instance — sandColor is fixed at construction, there's no setter for
    // it, so there's nothing to re-tint later.
    _applySandFallTint(img) {
        if (!img || !this._fallEl) return; // atlas failed to load, or unmounted since
        const w = img.naturalWidth || img.width;
        const h = img.naturalHeight || img.height;
        if (!w || !h) return;

        const buf = document.createElement('canvas');
        buf.width = w;
        buf.height = h;
        const bctx = buf.getContext('2d', { alpha: true });
        bctx.imageSmoothingEnabled = false;
        bctx.drawImage(img, 0, 0, w, h);
        bctx.globalCompositeOperation = 'source-in';
        bctx.fillStyle = this.sandColor;
        bctx.fillRect(0, 0, w, h);
        bctx.globalCompositeOperation = 'source-over';

        this._fallEl.style.backgroundImage = `url(${buf.toDataURL()})`;
    }

    // Called once per second by the shared OnTick handler.
    _tick() {
        if (this._ended) return;
        if (this._paused) return;

        if (this.progress + 1 >= this.duration) {
            this.element.classList.remove('animation-active');
            this.progress = this.duration;
            this._render();
            this._end();
            return;
        }
        this.element.classList.add('animation-active');
        this.progress += 1;
        this._render();
    }

    setProgress(seconds) {
        this.progress = Math.max(0, Math.min(Math.round(seconds), this.duration));
        this._ended = false;
        this._render();
        UIHourglass._instances.add(this);
        UIHourglass._ensureListening();
    }

    pause() {
        this._paused = true;
        this.element.classList.remove('animation-active');
    }

    resume() {
        this._paused = false;
        UIHourglass._instances.add(this);
        UIHourglass._ensureListening();
        this.element.classList.add('animation-active');
    }

    _end() {
        this._ended = true;
        UIHourglass._instances.delete(this);
        this.element.dataset.tooltip = timeRemainingTooltip(0);
        this.element.classList.remove('animation-active');
        this.element.classList.add('ui-hourglass-ended');
        if (typeof this.options.onEnd === 'function') this.options.onEnd();
    }

    _remainingSeconds() {
        return Math.max(0, this.duration - this.progress - 1);
    }

    _render() {
        // Sand doesn't move until `delay` seconds of progress have passed.
        const elapsed = Math.max(0, this.progress - this.delay);
        const effectiveDuration = Math.max(0, this.duration - this.delay);

        let drainedFraction;
        let flipped;

        if (!this.flippable) {
            // Drains once and stays empty — no pause-and-flip cycle.
            drainedFraction = Math.min(1, elapsed / this.sandAmount);
            flipped = false;
        } else if (elapsed === 0) {
            drainedFraction = 0;
            flipped = false;
        } else {
            // Check how many full cycles fit into the duration.
            // To prevent the sand getting stuck mid-animation on flippable hourglasses, the last cycle can be faster.

            const numFullCycles = Math.floor(effectiveDuration / this.sandAmount);
            const remainder = effectiveDuration % this.sandAmount;

            // Same shifted indexing as before (see comment below), computed
            // against the normal cycle length first.
            let cycleIndex = Math.floor((elapsed - 1) / this.sandAmount);
            let posInCycle = ((elapsed - 1) % this.sandAmount) + 1;
            let cycleLength = this.sandAmount;

            if (remainder > 0 && cycleIndex >= numFullCycles) {
                // Final, shortened cycle
                cycleIndex = numFullCycles;
                posInCycle = elapsed - numFullCycles * this.sandAmount;
                cycleLength = remainder;
            }

            drainedFraction = Math.min(1, posInCycle / cycleLength);
            flipped = cycleIndex % 2 === 1;
        }

        // Track the latest fraction even while a flip transition is
        // suspending repaints, so we can catch up the instant it ends.
        this._currentFraction = drainedFraction;

        if (flipped !== this._lastFlipped) {
            const isFirstRender = this._lastFlipped === null;
            this._lastFlipped = flipped;
            this._setFlipRotation(flipped, !isFirstRender);
        }

        if (!this._flipping && drainedFraction !== this._lastDrawnFraction) {
            this._lastDrawnFraction = drainedFraction;
            this._paint(drainedFraction);
        }

        const remainingSeconds = this._remainingSeconds();
        if (this.element && remainingSeconds !== this._lastTooltipSeconds) {
            this._lastTooltipSeconds = remainingSeconds;
            this.element.dataset.tooltip = timeRemainingTooltip(remainingSeconds);
        }
    }

    // Frame and canvas rotate together, visually.
    // But they are NOT really synced in a technical sense.
    // The wooden frame is upside down afterwards and stays that way.
    // The canvas is quickly snapped back into the initial position so the same animation atlas can be used twice.
    _setFlipRotation(flipped, animate) {
        const frame = this._frameEl;
        const canvas = this._canvas;

        if (this._flipCleanup) {
            this._flipCleanup();
            this._flipCleanup = null;
        }

        if (!animate) {
            this.element.classList.remove('animation-active');
            frame.style.transition = 'none';
            canvas.style.transition = 'none';
            frame.classList.toggle('ui-hourglass-frame-flipped', flipped);
            canvas.classList.remove('ui-hourglass-canvas-flipped');
            canvas.style.transform = '';
            void frame.offsetHeight; // force reflow
            void canvas.offsetHeight;
            frame.style.transition = '';
            canvas.style.transition = '';
            return;
        }

        this._flipping = true;
        this.element.classList.add('animation-active');
        frame.classList.toggle('ui-hourglass-frame-flipped', flipped);
        canvas.classList.add('ui-hourglass-canvas-flipped');
        canvas.style.transform = `rotate(${flipped ? 180 : -180}deg)`;

        // Snap the canvas back to its resting rotation instantly after the flip transition
        const timer = setTimeout(() => {
            this._flipCleanup = null;
            canvas.style.transition = 'none';
            canvas.classList.remove('ui-hourglass-canvas-flipped');
            canvas.style.transform = '';
            void canvas.offsetHeight; // force reflow
            canvas.style.transition = '';
            this._flipping = false;
            this._lastDrawnFraction = null; // force a resync repaint
            this._paint(this._currentFraction);
        }, UIHourglass.FLIP_DURATION_MS);

        this._flipCleanup = () => clearTimeout(timer);
    }


    _paint(drainedFraction) {
        this._currentFraction = drainedFraction;
        const ctx = this._ctx;
        const mask = this._mask;
        const H = mask.length;

        ctx.clearRect(0, 0, 22, H);

        const atlas = UIHourglass._atlasImg;
        if (!atlas) return;

        // Sand shape comes from a pre-baked 60-frame atlas strip covering one full drain arc (0..1).
        // The artwork is point-symmetric, so the same sand shape atlas can be used even when flipped.
        const frameIndex = Math.min(
            UIHourglass.ATLAS_FRAMES - 1,
            Math.round(drainedFraction * (UIHourglass.ATLAS_FRAMES - 1))
        );

        const bufCtx = this._sandCtx;
        bufCtx.clearRect(0, 0, 22, 36);
        bufCtx.globalCompositeOperation = 'source-over';
        bufCtx.drawImage(atlas, frameIndex * 22, 0, 22, 36, 0, 0, 22, 36);
        bufCtx.globalCompositeOperation = 'source-in';
        bufCtx.fillStyle = this.sandColor;
        bufCtx.fillRect(0, 0, 22, 36);
        bufCtx.globalCompositeOperation = 'source-over';

        ctx.drawImage(this._sandBuffer, 0, 0);
    }

    destroy() {
        UIHourglass._instances.delete(this);
        super.destroy();
    }
}