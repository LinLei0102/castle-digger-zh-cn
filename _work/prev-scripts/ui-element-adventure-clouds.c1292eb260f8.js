import {Ticking, UnlockedRegions} from './state.db96310d5d48.js';
import {isTouchDevice} from './input-device.8992f38ec72a.js';


// ---------------------------------------------------------------------------
// WebGL Obstructive Clouds
// ---------------------------------------------------------------------------

const ATLAS_SRC = '../images/clouds_updownscale.png';
const ATLAS_COLS = 4;
const ATLAS_ROWS = 8;
const SPRITE_W = 128;
const SPRITE_H = 64;

// Atlas size in texels, used to turn sprite positions into UV coordinates.
const TEX_W = ATLAS_COLS * SPRITE_W;
const TEX_H = ATLAS_ROWS * SPRITE_H;

const CLOUD_SPACING = 32;
const CLOUD_ORBIT_RADIUS = 16;
const CLOUD_SPEED_MIN = 0.00004;
const CLOUD_SPEED_MAX = 0.00010;

// Smaller clouds at the edges of regions
const EDGE_FALLOFF_DISTANCE = 50;
const EDGE_MIN_SCALE = 0.5;

// Spring tuning (juicy feel)
const SPRING_STIFFNESS = 0.003;
const SPRING_DAMPING = 0.85;
const REMOVE_THRESHOLD = 0.01;

const SHADER_CAPACITY = 12;

// ---------------------------------------------------------------------------
// Parallax helper
// ---------------------------------------------------------------------------
function normalizeAndEase(value, inMin, inMax, outMin, outMax) {
    let t = (value - inMin) / (inMax - inMin);
    t = Math.min(Math.max(t, 0), 1);
    t = t * t * (3 - 2 * t);
    return t * (outMax - outMin) + outMin;
}

// ---------------------------------------------------------------------------
// Cloud
// ---------------------------------------------------------------------------
class Cloud {
    constructor(cx, cy, orbit, edgeFactor = 1) {
        this.cx = cx;
        this.cy = cy;
        this.rx = orbit.rx;
        this.ry = orbit.ry;
        this.edgeFactor = edgeFactor;

        this.phase = Math.random() * Math.PI * 2;
        this.speed =
            CLOUD_SPEED_MIN +
            Math.random() * (CLOUD_SPEED_MAX - CLOUD_SPEED_MIN);

        this.sx = Math.floor(Math.random() * ATLAS_COLS) * SPRITE_W;
        this.sy = Math.floor(Math.random() * ATLAS_ROWS) * SPRITE_H;

        // The sprite never changes after creation, so its UV rectangle is
        // computed once here instead of four divisions per cloud and frame.
        this.u0 = this.sx / TEX_W;
        this.v0 = this.sy / TEX_H;
        this.u1 = (this.sx + SPRITE_W) / TEX_W;
        this.v1 = (this.sy + SPRITE_H) / TEX_H;
    }
}

// ---------------------------------------------------------------------------
// Region
// ---------------------------------------------------------------------------
class CloudsRegion {
    constructor(id) {
        this.id = id;
        this.clouds = [];

        this.scale = 1;
        this.targetScale = 1;
        this.velocity = 0;

        this.bbox = null;
    }

    tick() {
        if (this.targetScale === this.scale && Math.abs(this.velocity) < 0.0001)
            return false;

        const force = (this.targetScale - this.scale) * SPRING_STIFFNESS;
        this.velocity = Math.max(-5, Math.min(5, (this.velocity + force) * SPRING_DAMPING));
        this.scale += this.velocity;

        if (this.scale < REMOVE_THRESHOLD && this.targetScale === 0) {
            this.clouds = [];
            this.scale = 0;
            this.velocity = 0;
            return false;
        }

        return true;
    }
}

// ---------------------------------------------------------------------------
// Main
// ---------------------------------------------------------------------------
export class ObstructiveClouds {
    constructor(mapSvg) {
        this.mapSvg = mapSvg;
        this._t0 = performance.now();

        this._destroyed = false;

        this.regions = [];
        this.mapScaleFactor = 1;

        this._ready = false;

        this.instanceCapacity = 0;
        this.instanceArray = null;

        this._cachedParallax = 1;
        this._parallaxDirty = true;

        this._instancesDirty = true;
        this._lastInstanceCount = 0;

        this._cullRect = {x0: 0, y0: 0, x1: 0, y1: 0};

        this._pausedAt = 0;
        this._tabHidden = false;
        this._manualPaused = false;
        this._frozenT = null;

        // WebGL2 when the device offers it, a plain 2D canvas otherwise. The
        // 2D path draws the same atlas sprites from the same instance data, so
        // the map keeps its clouds on machines that cannot create a WebGL
        // context at all. Without either context there are simply no clouds -
        // never an exception, because the map's own pan/zoom setup runs after
        // this constructor in the same frame.
        if (this._setupGL()) {
            this.mode = 'webgl';
        } else if (this._setup2D()) {
            this.mode = '2d';
        } else {
            this._destroyed = true;
            return;
        }

        if (this.mode === 'webgl') this._initGL();
        this._loadTexture();

        setTimeout(() => {
            this._buildRegions();
            if (this.mode === 'webgl') {
                this._initInstanceBuffer();
                this._setupVAO();
                this._uploadStaticUniforms();
            }
            this._ready = true;
            this._instancesDirty = true;
        }, 0);

        this._canvasRectDirty = true;

        this._onAdventureRegionReveal = this._handleRegionVisibilityChange.bind(this);
        this._onAdventureMapScaleChange = (e) => {
            this.mapScaleFactor = e.detail.newScale;
            this._parallaxDirty = true;
            this._instancesDirty = true;
            this._canvasRectDirty = true;
        }
        this._onAdventureMapPanChange = () => {
            this._canvasRectDirty = true;
            this._instancesDirty = true;
        }
        this._canvasRect = this.canvas.getBoundingClientRect();


        document.addEventListener(
            'OnAdventureRegionReveal',
            this._onAdventureRegionReveal
        );

        document.addEventListener(
            'OnAdventureMapScaleChange',
            this._onAdventureMapScaleChange
        );

        document.addEventListener(
            'OnAdventureMapPanChange',
            this._onAdventureMapPanChange
        );

        this._onVisibilityChange = () => {
            this._tabHidden = document.hidden;
            if (this._tabHidden) {
                this._stopLoop();
            } else {
                this._startLoop();
            }
        };
        document.addEventListener('visibilitychange', this._onVisibilityChange);

        this._onTogglePause = () => {
            if (Ticking) this.resume();
            else this.pause();
        };
        document.addEventListener('OnTogglePause', this._onTogglePause);


        this._loop = this._loop.bind(this);
        requestAnimationFrame(this._loop);
    }

    _initInstanceBuffer() {
        const gl = this.gl;

        this.instanceBuffer = gl.createBuffer();
        gl.bindBuffer(gl.ARRAY_BUFFER, this.instanceBuffer);

        gl.bufferData(
            gl.ARRAY_BUFFER,
            this.instanceCapacity * SHADER_CAPACITY * 4,
            gl.DYNAMIC_DRAW
        );
    }

    // -----------------------------------------------------------------------
    // Setup WebGL
    // -----------------------------------------------------------------------
    _setupGL() {
        if (!this._createCanvas()) return false;

        this.gl = this.canvas.getContext('webgl2', {
            alpha: true,
            desynchronized: false, // setting this to true will make the clouds blurry in Chromium based browsers
            antialias: false,
            depth: false
        });

        const gl = this.gl;
        if (!gl) {
            this.canvas.remove();
            this.canvas = null;
            return false;
        }

        gl.enable(gl.BLEND);
        gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

        gl.viewport(0, 0, this.canvas.width, this.canvas.height);

        return true;
    }

    _setup2D() {
        if (!this._createCanvas()) return false;

        this.ctx2d = this.canvas.getContext('2d', {alpha: true});
        if (!this.ctx2d) {
            this.canvas.remove();
            this.canvas = null;
            return false;
        }

        // Same crisp, unpadded look the WebGL path gets from NEAREST filtering.
        this.ctx2d.imageSmoothingEnabled = false;

        return true;
    }

    _createCanvas() {
        const parent = this.mapSvg?.parentElement;
        if (!parent) return false;

        this.canvas = document.createElement('canvas');
        this.canvas.className = 'obstructive-clouds-canvas';
        this.canvas.style.cssText = `
            position:absolute;
            inset:0;
            pointer-events:none;
            image-rendering: pixelated;
        `;

        parent.insertBefore(this.canvas, this.mapSvg);

        const rect = parent.getBoundingClientRect();

        this.canvas.width = rect.width;
        this.canvas.height = rect.height;

        this.canvas.style.width = rect.width + "px";
        this.canvas.style.height = rect.height + "px";

        return true;
    }

    // -----------------------------------------------------------------------
    // Shaders
    // -----------------------------------------------------------------------
    _initGL() {
        const gl = this.gl;

        const vs = `#version 300 es
precision highp float;

in vec2 a_quad;
in vec2 a_uv0;
in vec2 a_uv1;
in float a_scale;
in float a_edgeScale;

in vec2 a_pos;
in vec2 a_radius;
in float a_phase;
in float a_speed;

uniform vec2 u_resolution;
uniform vec2 u_spriteSize;
uniform float u_parallax;
uniform float u_time;

out vec2 v_uv;
out float v_scale;

void main() {
    float scale = a_scale / u_parallax;
    vec2 halfSize = u_spriteSize * 0.5;
    vec2 local = (a_quad * u_spriteSize - halfSize) * scale * a_edgeScale;
    float a = u_time * a_speed + a_phase;
    
    vec2 orbitOffset = vec2(
        cos(a),
        sin(a * 0.71)
    ) * a_radius;
    
    vec2 parallaxOffset = vec2(
        25.0 * (1.0 - u_parallax),
        -50.0 * (1.0 - u_parallax)
    );
    
    vec2 posBase = a_pos + orbitOffset + parallaxOffset;
    vec2 pos = posBase + local;

    vec2 clip = (pos / u_resolution) * 2.0 - 1.0;
    clip.y *= -1.0;

    gl_Position = vec4(clip, 0.0, 1.0);

    v_uv = mix(a_uv0, a_uv1, a_quad);
    v_scale = a_scale;
}`;

        const fs = `#version 300 es
precision mediump float;

uniform sampler2D u_tex;

in vec2 v_uv;
in float v_scale;

out vec4 outColor;

void main() {
    vec4 c = texture(u_tex, v_uv);

    // Sprite alpha is strictly binary (no soft/antialiased edges), so a hard
    // discard is exact: a pixel is either fully opaque or fully transparent,
    // with no risk of clipping a partially-transparent edge. A good portion
    // of each sprite's rectangular quad is transparent padding.
    if (c.a < 0.5) discard;

    // c.a is effectively 1.0 here (we already rejected the alternative).
    // blending is still needed for a smooth reveal/hide transition.
    float a = v_scale;
    outColor = vec4(c.rgb * a, a);
}`;

        const compile = (type, src) => {
            const s = gl.createShader(type);
            gl.shaderSource(s, src);
            gl.compileShader(s);
            return s;
        };

        const prog = gl.createProgram();
        gl.attachShader(prog, compile(gl.VERTEX_SHADER, vs));
        gl.attachShader(prog, compile(gl.FRAGMENT_SHADER, fs));
        gl.linkProgram(prog);

        this.prog = prog;

        this._loc = {
            a_quad:        gl.getAttribLocation(prog, 'a_quad'),
            a_pos:         gl.getAttribLocation(prog, 'a_pos'),
            a_radius:      gl.getAttribLocation(prog, 'a_radius'),
            a_phase:       gl.getAttribLocation(prog, 'a_phase'),
            a_speed:       gl.getAttribLocation(prog, 'a_speed'),
            a_uv0:         gl.getAttribLocation(prog, 'a_uv0'),
            a_uv1:         gl.getAttribLocation(prog, 'a_uv1'),
            a_scale:       gl.getAttribLocation(prog, 'a_scale'),
            a_edgeScale:   gl.getAttribLocation(prog, 'a_edgeScale'),
            u_resolution:  gl.getUniformLocation(prog, 'u_resolution'),
            u_spriteSize:  gl.getUniformLocation(prog, 'u_spriteSize'),
            u_parallax:    gl.getUniformLocation(prog, 'u_parallax'),
            u_time:        gl.getUniformLocation(prog, 'u_time'),
            u_tex:         gl.getUniformLocation(prog, 'u_tex'),
        };

        this.quad = gl.createBuffer();
        gl.bindBuffer(gl.ARRAY_BUFFER, this.quad);
        gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([
            0,0, 1,0, 0,1,
            0,1, 1,0, 1,1
        ]), gl.STATIC_DRAW);
    }

    // -----------------------------------------------------------------------
    // VAO — bake all vertex attribute state once; zero per-frame overhead
    // -----------------------------------------------------------------------
    _setupVAO() {
        const gl = this.gl;
        const loc = this._loc;
        const stride = SHADER_CAPACITY * 4; // now 48 bytes

        this.vao = gl.createVertexArray();
        gl.bindVertexArray(this.vao);

        gl.bindBuffer(gl.ARRAY_BUFFER, this.quad);
        gl.enableVertexAttribArray(loc.a_quad);
        gl.vertexAttribPointer(loc.a_quad, 2, gl.FLOAT, false, 0, 0);

        gl.bindBuffer(gl.ARRAY_BUFFER, this.instanceBuffer);

        const bindInst = (location, size, byteOffset) => {
            gl.enableVertexAttribArray(location);
            gl.vertexAttribPointer(location, size, gl.FLOAT, false, stride, byteOffset);
            gl.vertexAttribDivisor(location, 1);
        };

        bindInst(loc.a_pos,       2, 0);
        bindInst(loc.a_radius,    2, 8);
        bindInst(loc.a_phase,     1, 16);
        bindInst(loc.a_speed,     1, 20);
        bindInst(loc.a_uv0,       2, 24);
        bindInst(loc.a_uv1,       2, 32);
        bindInst(loc.a_scale,     1, 40);
        bindInst(loc.a_edgeScale, 1, 44);
    }

    // -----------------------------------------------------------------------
    // Upload uniforms that never change after init
    // -----------------------------------------------------------------------
    _uploadStaticUniforms() {
        const gl = this.gl;
        const loc = this._loc;

        gl.useProgram(this.prog);
        gl.uniform2f(loc.u_resolution, this.canvas.width, this.canvas.height);
        gl.uniform2f(loc.u_spriteSize, SPRITE_W, SPRITE_H);
        gl.uniform1i(loc.u_tex, 0); // texture atlas is always bound to unit 0

        // the canvas never resizes, and the clear color is always
        gl.clearColor(0, 0, 0, 0);
        gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    }

    // -----------------------------------------------------------------------
    // Texture
    // -----------------------------------------------------------------------
    _loadTexture() {
        const img = new Image();
        img.src = ATLAS_SRC;

        img.onload = () => {
            this.atlasImage = img;

            if (this.mode === 'webgl') {
                const gl = this.gl;
                this.tex = gl.createTexture();
                gl.bindTexture(gl.TEXTURE_2D, this.tex);

                gl.texImage2D(
                    gl.TEXTURE_2D, 0,
                    gl.RGBA, gl.RGBA,
                    gl.UNSIGNED_BYTE,
                    img
                );

                gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
                gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
                gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
                gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
            }

            this._instancesDirty = true;
        };
    }

    // -----------------------------------------------------------------------
    // Region reveal
    // -----------------------------------------------------------------------
    _handleRegionVisibilityChange(e) {
        if (!e.detail.regionId) return;
        this.revealRegion(e.detail.regionId);
    }

    revealRegion(regionId) {
        const region = this.regions.find(r => r.id === regionId);
        if (!region) return;
        region.targetScale = 0;
        this._instancesDirty = true;
    }

    // -----------------------------------------------------------------------
    // Loop pause / resume
    // -----------------------------------------------------------------------
    // Internal: actually stop/start requestAnimationFrame. Only the
    // tab-hidden source uses these — when nothing is visible there's no
    // point redrawing at all.
    _stopLoop() {
        if (this._rafId) {
            cancelAnimationFrame(this._rafId);
            this._rafId = null;
            this._pausedAt = performance.now();
        }
    }

    _startLoop() {
        if (this._rafId || this._destroyed) return;
        if (this._tabHidden) return;

        // Shift t0 forward by the hidden duration so u_time doesn't jump
        if (this._pausedAt) {
            this._t0 += performance.now() - this._pausedAt;
            this._pausedAt = 0;
        }
        this._instancesDirty = true;
        this._rafId = requestAnimationFrame(this._loop);
    }

    // Public: pause/resume the cloud *animation* in response to the game
    // pausing. Unlike tab-hidden, this does NOT stop the render loop —
    // the player can still pan/zoom the camera while paused, and the
    // clouds need to keep tracking that. It only freezes the animation
    // clock so orbiting and reveal springs hold still.
    pause() {
        if (this._manualPaused) return;
        this._manualPaused = true;
        this._frozenT = performance.now() - this._t0;
    }

    resume() {
        if (!this._manualPaused) return;
        this._manualPaused = false;
        if (this._frozenT !== null) {
            // Re-anchor t0 so u_time picks up from where it was frozen,
            // rather than jumping forward by the paused duration.
            this._t0 = performance.now() - this._frozenT;
            this._frozenT = null;
        }
        this._instancesDirty = true;
    }

    // -----------------------------------------------------------------------
    // Region building
    // -----------------------------------------------------------------------
    _buildRegions() {

        const paths = this.mapSvg.querySelectorAll(
            'path[id]:not([data-clouds="false"])'
        );

        let totalClouds = 0;

        const unlocked = UnlockedRegions;
        const isUnlocked = (id) => unlocked && (unlocked.has ? unlocked.has(id) : unlocked.includes(id));

        paths.forEach(pathEl => {
            const id = pathEl.id;
            if (!id) return;

            const region = new CloudsRegion(id);

            // Already-unlocked regions should never have clouds generated for them
            if (isUnlocked(id)) {
                region.scale = 0;
                region.targetScale = 0;
                region.bbox = null;
                this.regions.push(region);
                return;
            }

            const bbox = this._bbox(pathEl);

            const orbit = {
                rx: CLOUD_ORBIT_RADIUS,
                ry: CLOUD_ORBIT_RADIUS
            };

            // Some areas don't need full density
            // Users are less likely to zoom in as much on narrow screens, so this is hardly noticed.
            const spacingFactor = isTouchDevice() ? 1.25 : 1;
            const spacing =
                pathEl.getAttribute('data-cloud-low-density') === 'true'
                    ? CLOUD_SPACING * 4 * spacingFactor
                    : CLOUD_SPACING * spacingFactor;

            const targetClouds = Math.max(
                1,
                Math.round((bbox.width * bbox.height) / (spacing * spacing))
            );

            totalClouds += targetClouds;

            this._generateClouds(region, pathEl, bbox, orbit, targetClouds);
            this._computeRegionBBox(region);

            this.regions.push(region);
        });

        this.instanceCapacity = Math.max(4096, totalClouds);
        this.instanceArray = new Float32Array(this.instanceCapacity * SHADER_CAPACITY);
    }

    _computeRegionBBox(region) {
        const clouds = region.clouds;
        if (clouds.length === 0) {
            region.bbox = null;
            return;
        }

        let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
        for (let i = 0; i < clouds.length; i++) {
            const c = clouds[i];
            if (c.cx < x0) x0 = c.cx;
            if (c.cy < y0) y0 = c.cy;
            if (c.cx > x1) x1 = c.cx;
            if (c.cy > y1) y1 = c.cy;
        }

        x0 -= CLOUD_ORBIT_RADIUS;
        y0 -= CLOUD_ORBIT_RADIUS;
        x1 += CLOUD_ORBIT_RADIUS;
        y1 += CLOUD_ORBIT_RADIUS;

        region.bbox = { x0, y0, x1, y1 };
    }

    _generateClouds(region, pathEl, bbox, orbit, targetClouds) {
        const svg = pathEl.ownerSVGElement;
        const invCTM = pathEl.getCTM()?.inverse() ?? null;
        const pt = svg.createSVGPoint();
        const isInFill = pathEl.isPointInFill.bind(pathEl);

        let attempts = 0;
        const maxAttempts = targetClouds * 8;

        while (
            region.clouds.length < targetClouds &&
            attempts < maxAttempts
            ) {
            const cx = bbox.x + Math.random() * bbox.width;
            const cy = bbox.y + Math.random() * bbox.height;

            pt.x = cx;
            pt.y = cy;

            const local = invCTM ? pt.matrixTransform(invCTM) : pt;

            if (isInFill(local)) {
                const distX = Math.min(cx - bbox.x, (bbox.x + bbox.width) - cx);
                const distY = Math.min(cy - bbox.y, (bbox.y + bbox.height) - cy);
                const edgeDist = Math.min(distX, distY);

                const edgeFactor = normalizeAndEase(
                    edgeDist, 0, EDGE_FALLOFF_DISTANCE,
                    EDGE_MIN_SCALE, 1
                );

                region.clouds.push(new Cloud(cx, cy, orbit, edgeFactor));
            }

            attempts++;
        }
    }

    // -----------------------------------------------------------------------
    // bbox
    // -----------------------------------------------------------------------
    _bbox(pathEl) {
        const raw = pathEl.getBBox();
        const ctm = pathEl.getCTM();
        if (!ctm) return raw;

        const corners = [
            [raw.x, raw.y],
            [raw.x + raw.width, raw.y],
            [raw.x, raw.y + raw.height],
            [raw.x + raw.width, raw.y + raw.height]
        ];

        const svg = pathEl.ownerSVGElement;

        const transformed = corners.map(([x, y]) => {
            const pt = svg.createSVGPoint();
            pt.x = x;
            pt.y = y;
            return pt.matrixTransform(ctm);
        });

        const xs = transformed.map(p => p.x);
        const ys = transformed.map(p => p.y);

        return {
            x: Math.min(...xs),
            y: Math.min(...ys),
            width: Math.max(...xs) - Math.min(...xs),
            height: Math.max(...ys) - Math.min(...ys)
        };
    }

    // -----------------------------------------------------------------------
    // Frustum culling — derive visible rect in canvas/map coordinate space
    // -----------------------------------------------------------------------
    _updateVisibleRect() {
        const cr = this._canvasRect;
        const scaleX = cr.width  / this.canvas.width;
        const scaleY = cr.height / this.canvas.height;
        const padX = (SPRITE_W + CLOUD_ORBIT_RADIUS + 25) / scaleX;
        const padY = (SPRITE_H + CLOUD_ORBIT_RADIUS + 50) / scaleY;

        const cull = this._cullRect;
        cull.x0 = -cr.left / scaleX - padX;
        cull.y0 = -cr.top  / scaleY - padY;
        cull.x1 = (window.innerWidth  - cr.left) / scaleX + padX;
        cull.y1 = (window.innerHeight - cr.top)  / scaleY + padY;
    }

    // -----------------------------------------------------------------------
    // Instances — skips invisible regions; returns populated element count
    // -----------------------------------------------------------------------
    _buildInstances() {
        const out = this.instanceArray;
        const regions = this.regions;
        const stride = SHADER_CAPACITY;
        const cull = this._cullRect;
        const x0 = cull.x0;
        const y0 = cull.y0;
        const x1 = cull.x1;
        const y1 = cull.y1;
        let i = 0;

        for (let ri = 0; ri < regions.length; ri++) {
            const r = regions[ri];
            const clouds = r.clouds;
            const n = clouds.length;
            if (n === 0) continue;

            const b = r.bbox;
            if (b && (b.x1 < x0 || b.x0 > x1 || b.y1 < y0 || b.y0 > y1)) continue;

            const scale = r.scale;

            for (let ci = 0; ci < n; ci++) {
                const c = clouds[ci];
                const cx = c.cx;
                const cy = c.cy;
                if (cx < x0 || cx > x1 || cy < y0 || cy > y1) continue;

                out[i]      = cx;
                out[i + 1]  = cy;
                out[i + 2]  = c.rx;
                out[i + 3]  = c.ry;
                out[i + 4]  = c.phase;
                out[i + 5]  = c.speed;
                out[i + 6]  = c.u0;
                out[i + 7]  = c.v0;
                out[i + 8]  = c.u1;
                out[i + 9]  = c.v1;
                out[i + 10] = scale;
                out[i + 11] = c.edgeFactor;
                i += stride;
            }
        }

        return i / stride;
    }

    // -----------------------------------------------------------------------
    // Loop
    // -----------------------------------------------------------------------
    _loop() {
        if (this._destroyed)
            return;

        if (!this._ready) {
            this._rafId = requestAnimationFrame(this._loop);
            return;
        }

        this._rafId = requestAnimationFrame(this._loop);

        // While manually paused, hold the animation clock still (orbiting and reveal springs freeze)
        // but keep everything canvas rect tracking, culling, drawing live so panning/zooming the camera still moves the clouds correctly.
        const t = this._manualPaused ? this._frozenT : performance.now() - this._t0;

        if (this._canvasRectDirty) {
            this._canvasRect = this.canvas.getBoundingClientRect();
            this._canvasRectDirty = false;
        }

        let anySpringActive = false;
        if (!this._manualPaused) {
            const regions = this.regions;
            for (let ri = 0; ri < regions.length; ri++) {
                if (regions[ri].tick()) anySpringActive = true;
            }
            if (anySpringActive) this._instancesDirty = true;
        }

        if (this._instancesDirty) {
            this._updateVisibleRect();
            this._lastInstanceCount = this._buildInstances();
            if (this.mode === 'webgl') this._uploadInstances(this._lastInstanceCount);
            this._instancesDirty = anySpringActive;
        }

        this._draw(this._lastInstanceCount, t);
    }

    // -----------------------------------------------------------------------
    // Draw
    // -----------------------------------------------------------------------
    _uploadInstances(instances) {
        const gl = this.gl;
        gl.bindBuffer(gl.ARRAY_BUFFER, this.instanceBuffer);
        gl.bufferSubData(
            gl.ARRAY_BUFFER,
            0,
            this.instanceArray,
            0,
            instances * SHADER_CAPACITY
        );
    }

    _currentParallax() {
        if (this._parallaxDirty) {
            this._cachedParallax = Math.min(Math.max(normalizeAndEase(this.mapScaleFactor, 0.5, 2.5, 0.5, 1), 0.5), 1);
            this._parallaxDirty = false;
        }
        return this._cachedParallax;
    }

    _draw(instances, t) {
        if (this.mode === '2d') {
            this._draw2D(instances, t);
            return;
        }

        const gl = this.gl;
        if (!gl) return;

        gl.clear(gl.COLOR_BUFFER_BIT);

        const parallaxDirty = this._parallaxDirty;
        const parallax = this._currentParallax();
        if (parallaxDirty) gl.uniform1f(this._loc.u_parallax, parallax);

        gl.uniform1f(this._loc.u_time, t);

        // already bound/set and never change — no need to touch them here.
        gl.drawArraysInstanced(
            gl.TRIANGLES,
            0,
            6,
            instances
        );
    }

    // The 2D fallback walks the same instance array the shader would have
    // read, so orbiting, parallax, edge falloff and the reveal spring all
    // behave identically; only the per-sprite draw call differs.
    _draw2D(instances, t) {
        const ctx = this.ctx2d;
        const img = this.atlasImage;
        if (!ctx) return;

        ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
        if (!img || !img.complete || instances === 0) return;

        const parallax = this._currentParallax();
        const px = 25 * (1 - parallax);
        const py = -50 * (1 - parallax);

        const arr = this.instanceArray;
        const stride = SHADER_CAPACITY;
        const end = instances * stride;

        for (let i = 0; i < end; i += stride) {
            const cx     = arr[i];
            const cy     = arr[i + 1];
            const rx     = arr[i + 2];
            const ry     = arr[i + 3];
            const phase  = arr[i + 4];
            const speed  = arr[i + 5];
            const u0     = arr[i + 6];
            const v0     = arr[i + 7];
            const scale  = arr[i + 10];
            const edge   = arr[i + 11];

            const s = (scale / parallax) * edge;
            const dw = SPRITE_W * s;
            const dh = SPRITE_H * s;
            if (dw <= 0 || dh <= 0) continue;

            const a = t * speed + phase;
            const x = cx + Math.cos(a) * rx + px - dw * 0.5;
            const y = cy + Math.sin(a * 0.71) * ry + py - dh * 0.5;

            ctx.globalAlpha = scale > 1 ? 1 : scale;
            ctx.drawImage(
                img,
                u0 * TEX_W, v0 * TEX_H, SPRITE_W, SPRITE_H,
                x, y, dw, dh
            );
        }

        ctx.globalAlpha = 1;
    }

    destroy() {
        this._destroyed = true;
        this._stopLoop();

        document.removeEventListener(
            'OnAdventureRegionReveal',
            this._onAdventureRegionReveal
        );

        document.removeEventListener(
            'OnAdventureMapScaleChange',
            this._onAdventureMapScaleChange
        );

        document.removeEventListener(
            'OnAdventureMapPanChange',
            this._onAdventureMapPanChange
        );

        document.removeEventListener(
            'visibilitychange',
            this._onVisibilityChange
        );

        document.removeEventListener(
            'OnTogglePause',
            this._onTogglePause
        );


        const gl = this.gl;
        if (gl) {
            try {
                if (this.prog)           gl.deleteProgram(this.prog);
                if (this.quad)           gl.deleteBuffer(this.quad);
                if (this.instanceBuffer) gl.deleteBuffer(this.instanceBuffer);
                if (this.vao)            gl.deleteVertexArray(this.vao);
                if (this.tex)            gl.deleteTexture(this.tex);
            } catch {}
        }

        this.canvas?.remove();
    }
}