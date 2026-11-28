import {CurrentTime, SecondsPerDay, Ticking, TileSizeCurrent, TileSizeDefault} from './state.db96310d5d48.js';


class OverworldClouds {
    constructor(containerId = 'overworld-fog') {
        this.container = document.getElementById(containerId);
        if (!this.container) return;

        this.skyElement = document.getElementById('overworld-castle-ruins');
        this.cloudCount = 200;
        this.cloudBaseScale = 2;
        this.cloudMinDistance = 128;
        this.lastTime = 0;
        this._time0 = performance.now();
        this._frameInterval = 1000 / 30; // 30 fps is enough for some pixel art background movement

        this._initCanvas();
        if (!this.gl && !this.ctx) {
            return;
        }
        if (this.gl) {
            this._initShader();
            this._initGeometry();
        }
        this._initInstances();
        if (this.gl) {
            this._initVAO();
        }
        this._loadTexture();

        this._pendingPixelScale = null;
        this._renderPixelScale = null;
        this._updatePixelScale();
        document.addEventListener('OnCameraZoomChanged', () => this._updatePixelScale());

        this._paused = false;
        this._pauseTime = 0;
        this._offscreen = false;

        this._loop = this._loop.bind(this);
        requestAnimationFrame(this._loop);
    }

    // ─────────────────────────────
    // Day/night cycle
    // ─────────────────────────────

    // Keyframes matching the CSS animation.
    // Each entry: [position 0-1, bottomColor, topColor]
    static SKY_KEYFRAMES = [
        [0.00, [0x1a, 0x15, 0x35], [0x28, 0x31, 0x5e]], // midnight
        [0.15, [0x35, 0x2b, 0x65], [0x25, 0x29, 0x53]], // deep night
        [0.28, [0xc4, 0x84, 0x3a], [0x4a, 0x3f, 0x6b]], // dawn
        [0.45, [0x9b, 0x8a, 0xaf], [0x76, 0x89, 0xa6]], // day
        [0.6, [0x9b, 0x8a, 0xaf], [0x76, 0x89, 0xa6]], // day hold
        [0.75, [0xc4, 0x50, 0x30], [0x5a, 0x45, 0x70]], // dusk
        [0.9, [0x35, 0x2b, 0x65], [0x25, 0x29, 0x53]], // deep night
        [1.00, [0x1a, 0x15, 0x35], [0x28, 0x31, 0x5e]], // midnight
    ];


    _getSkyColors() {
        const skyKeyFrames = OverworldClouds.SKY_KEYFRAMES;
        const subSecond = this._getTime() / 1000;
        const skyTime = ((CurrentTime + subSecond) % SecondsPerDay) / SecondsPerDay;

        let a = skyKeyFrames[0], b = skyKeyFrames[1];
        for (let i = 0; i < skyKeyFrames.length - 1; i++) {
            if (skyTime >= skyKeyFrames[i][0] && skyTime <= skyKeyFrames[i + 1][0]) {
                a = skyKeyFrames[i];
                b = skyKeyFrames[i + 1];
                break;
            }
        }

        const span = b[0] - a[0];
        const mix  = span < 0.0001 ? 0 : (skyTime - a[0]) / span;

        const lerp = (ca, cb) => [
            (ca[0] + (cb[0] - ca[0]) * mix) / 255,
            (ca[1] + (cb[1] - ca[1]) * mix) / 255,
            (ca[2] + (cb[2] - ca[2]) * mix) / 255,
        ];

        return {
            bottom: lerp(a[1], b[1]),
            top:    lerp(a[2], b[2]),
        };
    }

    // ─────────────────────────────
    // Canvas / GL
    // ─────────────────────────────

    _initCanvas() {
        this.canvas = document.createElement('canvas');

        this.canvas.style.cssText = `
            position:absolute;
            bottom: 0;
            width: 100%;
            height: auto;
            pointer-events:none;
            image-rendering: pixelated;
        `;

        this.container.appendChild(this.canvas);

        this._cssWidth  = window.innerWidth;
        this._cssHeight = 600;

        this.canvas.width  = this._cssWidth;
        this.canvas.height = this._cssHeight;

        this.gl = this.canvas.getContext('webgl2', {
            alpha: true,
            desynchronized: false,
            antialias: false,
            depth: false
        });

        const gl = this.gl;
        if (gl) {
            gl.enable(gl.BLEND);
            gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
            return;
        }

        /* No WebGL2: the same clouds are drawn with a 2D context, see _draw2D. */
        this.ctx = this.canvas.getContext('2d');
        if (this.ctx) {
            this.ctx.imageSmoothingEnabled = false;
        }
    }

    _updatePixelScale() {
        if (this._offscreen)
            return;
        const zoomFactor = TileSizeCurrent / TileSizeDefault;
        const dpr = window.devicePixelRatio || 1;
        this._pendingPixelScale = Math.max(1, Math.min(zoomFactor * dpr, 2));
    }

    // ─────────────────────────────
    // Shader
    // ─────────────────────────────

    _initShader() {
        const gl = this.gl;

        const vs = `#version 300 es
precision highp float;

in vec2 a_pos;
in vec2 a_offset;
in vec2 a_uv0;
in vec2 a_uv1;
in float a_phase;
in float a_speed;
in float a_hue;

uniform float u_baseScale;
uniform highp vec2 u_resolution;
uniform float u_time;

out vec2  v_uv;
flat out mediump mat3 v_hueRot;

mat3 hueRotate(float a) {
    float s = sin(a), c = cos(a);
    return mat3(
        0.299 + 0.701*c + 0.168*s,
        0.587 - 0.587*c + 0.330*s,
        0.114 - 0.114*c - 0.497*s,

        0.299 - 0.299*c - 0.328*s,
        0.587 + 0.413*c + 0.035*s,
        0.114 - 0.114*c + 0.292*s,

        0.299 - 0.300*c + 1.25*s,
        0.587 - 0.588*c - 1.05*s,
        0.114 + 0.886*c - 0.203*s
    );
}

void main() {
    const float PADDING = 256.0;
    
    float minX = -PADDING;
    float maxX = u_resolution.x + PADDING;
    float worldWidth = maxX - minX;
    
    vec2 pos = a_offset;
    
    float height = pos.y / u_resolution.y;
    float speedFactor = mix(0.5, 1.5, height);
    
    float t = u_time * a_speed * speedFactor + a_phase;
    
    pos.x += t * 60.0;
    
    // Ring-world wrap (moving only from left to right)
    pos.x = mod(pos.x - minX, worldWidth) + minX;

    float breathe    = mix(0.75, 1.25, sin(t) * 0.5 + 0.5);
    float sizeFactor = mix(1.0, 0.25, height);
    float scale      = breathe * sizeFactor * u_baseScale;

    vec2 spriteSize = vec2(128.0, 64.0) * scale;
    vec2 world      = pos + a_pos * spriteSize;
    vec2 clip       = (world / u_resolution) * 2.0 - 1.0;
    clip.y *= -1.0;

    gl_Position = vec4(clip, 0.0, 1.0);

    v_uv     = mix(a_uv0, a_uv1, a_pos);
    v_hueRot = hueRotate(a_hue);
}
`;

        const fs = `#version 300 es
precision mediump float;

uniform sampler2D u_tex;
uniform highp vec2 u_resolution;
uniform vec3  u_sky_bottom;
uniform vec3  u_sky_top;

in highp vec2 v_uv;
flat in mediump mat3 v_hueRot;

out vec4 outColor;

// Overlay blend: cloud is src, sky gradient is dst
vec3 overlay(vec3 src, vec3 dst) {
    return mix(
        2.0 * src * dst,
        1.0 - 2.0 * (1.0 - src) * (1.0 - dst),
        step(0.5, dst)
    );
}

void main() {
    vec4 c = texture(u_tex, v_uv);
    if (c.a < 0.5) {
        discard;
    }

    vec3 rgb = v_hueRot * c.rgb;

    // Reconstruct sky background at this fragment.
    // gl_FragCoord.y is bottom-up; sky gradient goes top-down so flip it.
    float t  = 1.0 - (gl_FragCoord.y / u_resolution.y);
    vec3  bg = mix(u_sky_top, u_sky_bottom, t);

    vec3 blended = overlay(rgb, bg);

    outColor = vec4(blended * c.a, c.a);
}
`;

        const compile = (type, src) => {
            const s = gl.createShader(type);
            gl.shaderSource(s, src);
            gl.compileShader(s);
            if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
                console.error('Shader compile error:', gl.getShaderInfoLog(s));
            }
            return s;
        };

        this.program = gl.createProgram();
        gl.attachShader(this.program, compile(gl.VERTEX_SHADER,   vs));
        gl.attachShader(this.program, compile(gl.FRAGMENT_SHADER, fs));
        gl.linkProgram(this.program);

        if (!gl.getProgramParameter(this.program, gl.LINK_STATUS)) {
            console.error('Program link error:', gl.getProgramInfoLog(this.program));
        }

        gl.useProgram(this.program);

        this.loc = {
            a_pos:    gl.getAttribLocation(this.program, 'a_pos'),
            a_offset: gl.getAttribLocation(this.program, 'a_offset'),
            a_uv0:    gl.getAttribLocation(this.program, 'a_uv0'),
            a_uv1:    gl.getAttribLocation(this.program, 'a_uv1'),
            a_phase:  gl.getAttribLocation(this.program, 'a_phase'),
            a_speed:  gl.getAttribLocation(this.program, 'a_speed'),
            a_hue:    gl.getAttribLocation(this.program, 'a_hue'),

            u_baseScale:  gl.getUniformLocation(this.program, 'u_baseScale'),
            u_resolution: gl.getUniformLocation(this.program, 'u_resolution'),
            u_time:       gl.getUniformLocation(this.program, 'u_time'),
            u_sky_bottom: gl.getUniformLocation(this.program, 'u_sky_bottom'),
            u_sky_top:    gl.getUniformLocation(this.program, 'u_sky_top'),
        };

        gl.uniform1f(this.loc.u_baseScale, this.cloudBaseScale);
        gl.uniform2f(this.loc.u_resolution, this._cssWidth, this._cssHeight);
    }

    // ─────────────────────────────
    // Geometry
    // ─────────────────────────────

    _initGeometry() {
        const gl = this.gl;

        this.quad = gl.createBuffer();
        gl.bindBuffer(gl.ARRAY_BUFFER, this.quad);

        gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([
            0,0, 1,0, 0,1,
            0,1, 1,0, 1,1,
        ]), gl.STATIC_DRAW);
    }

    // ─────────────────────────────
    // Instances
    // ─────────────────────────────

    _initInstances() {
        const gl = this.gl;

        const data = new Float32Array(this.cloudCount * 9);

        const cellSize = this.cloudMinDistance;

        const cols = Math.ceil(this.canvas.width / cellSize);
        const rows = Math.ceil(this.canvas.height / cellSize);

        const cells = [];
        for (let y = 0; y < rows; y++) {
            for (let x = 0; x < cols; x++) {
                cells.push({ x, y });
            }
        }

        // Shuffle cells (Fisher-Yates)
        for (let i = cells.length - 1; i > 0; i--) {
            const j = (Math.random() * (i + 1)) | 0;
            [cells[i], cells[j]] = [cells[j], cells[i]];
        }

        for (let i = 0; i < this.cloudCount; i++) {

            const cell = cells[i % cells.length];

            const padding = 256;

            // base cell position
            const baseX = cell.x * cellSize;
            const baseY = cell.y * cellSize;

            // jitter inside cell (prevents grid look)
            const x = baseX + Math.random() * cellSize - padding;
            const y = baseY + Math.random() * cellSize;

            const phase = Math.random() * Math.PI * 2;
            const speed = 0.00003 + Math.random() * 0.00007;
            const sx = Math.floor(Math.random() * 4);
            const sy = Math.floor(Math.random() * 8);
            const hue = (Math.random() * 5 - 2.5) * Math.PI / 180;

            const i9 = i * 9;

            data[i9 + 0] = x;
            data[i9 + 1] = y;
            data[i9 + 2] = sx / 4;
            data[i9 + 3] = sy / 8;
            data[i9 + 4] = (sx + 1) / 4;
            data[i9 + 5] = (sy + 1) / 8;
            data[i9 + 6] = phase;
            data[i9 + 7] = speed;
            data[i9 + 8] = hue;
        }

        /* The 2D fallback walks the same data; WebGL uploads it as instances. */
        this.cloudData = data;

        if (!gl) {
            return;
        }

        this.instance = gl.createBuffer();
        gl.bindBuffer(gl.ARRAY_BUFFER, this.instance);
        gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
    }


    _initVAO() {
        const gl = this.gl;

        this.vao = gl.createVertexArray();
        gl.bindVertexArray(this.vao);

        gl.bindBuffer(gl.ARRAY_BUFFER, this.quad);
        gl.enableVertexAttribArray(this.loc.a_pos);
        gl.vertexAttribPointer(this.loc.a_pos, 2, gl.FLOAT, false, 0, 0);

        const stride = 9 * 4;
        const bind = (loc, size, offset) => {
            gl.enableVertexAttribArray(loc);
            gl.vertexAttribPointer(loc, size, gl.FLOAT, false, stride, offset);
            gl.vertexAttribDivisor(loc, 1);
        };

        gl.bindBuffer(gl.ARRAY_BUFFER, this.instance);
        bind(this.loc.a_offset, 2, 0);
        bind(this.loc.a_uv0,    2, 8);
        bind(this.loc.a_uv1,    2, 16);
        bind(this.loc.a_phase,  1, 24);
        bind(this.loc.a_speed,  1, 28);
        bind(this.loc.a_hue,    1, 32);

        gl.bindVertexArray(null);
    }

    // ─────────────────────────────
    // Texture
    // ─────────────────────────────

    _loadTexture() {
        const gl = this.gl;

        const img = new Image();
        img.src = '../images/clouds_upscale.png';

        img.onload = () => {
            this.atlasImage = img;
            if (!gl) {
                return;
            }

            this.tex = gl.createTexture();
            gl.activeTexture(gl.TEXTURE0);
            gl.bindTexture(gl.TEXTURE_2D, this.tex);

            gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA,
                gl.RGBA, gl.UNSIGNED_BYTE, img);

            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);

            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        };
    }

    // ─────────────────────────────
    // Time
    // ─────────────────────────────

    _getTime() {
        if (this._paused) return this._pauseTime - this._time0;
        return performance.now() - this._time0;
    }

    // ─────────────────────────────
    // Loop
    // ─────────────────────────────

    _loop() {
        requestAnimationFrame(this._loop);

        if (this.gl ? !this.tex : !this.atlasImage)
            return;

        const now = this._getTime();
        const gl = this.gl;

        // limit fps
        if (now - this.lastTime < this._frameInterval) {
            return;
        }
        const t  = (this._paused) ? this.lastTime : now;
        this.lastTime = t;

        // Sky colors for this frame
        // sync CSS background to the same clock
        const sky = this._getSkyColors();
        if (gl) {
            gl.uniform3f(this.loc.u_sky_bottom, ...sky.bottom);
            gl.uniform3f(this.loc.u_sky_top, ...sky.top);
        }

        const toCSS = ([r, g, b]) => `rgb(${Math.round(r*255)},${Math.round(g*255)},${Math.round(b*255)})`;
        if (this.skyElement) {
            this.skyElement.style.setProperty('--sky-b', toCSS(sky.bottom));
            this.skyElement.style.setProperty('--sky-t', toCSS(sky.top));
        }


        if (this._pendingPixelScale !== null) {
            if (this._pendingPixelScale !== this._renderPixelScale) {

                this._renderPixelScale = this._pendingPixelScale;

                this.canvas.width  = Math.floor(this._cssWidth  * this._renderPixelScale);
                this.canvas.height = Math.floor(this._cssHeight * this._renderPixelScale);

                if (this.gl) {
                    this.gl.viewport(0, 0, this.canvas.width, this.canvas.height);
                }
            }

            this._pendingPixelScale = null;
        }

        if (!gl) {
            this._draw2D(t, sky);
            return;
        }

        gl.clear(gl.COLOR_BUFFER_BIT);

        gl.uniform1f(this.loc.u_time, t);

        gl.bindVertexArray(this.vao);

        gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, this.cloudCount);
    }

    // ─────────────────────────────
    // 2D fallback
    // ─────────────────────────────

    /**
     * Draw the clouds on a 2D canvas.
     *
     * The instance data the shader reads is the same list walked here, so the
     * drift, the ring-world wrap, the breathing and the size falloff towards the
     * top all come out identical. Two things the shader does per fragment cannot
     * be done per sprite: the hue rotation (at most 2.5 degrees, so it is
     * dropped) and the overlay blend against the sky, which is approximated by
     * tinting the whole atlas towards the sky colour once per frame.
     */
    _draw2D(t, sky) {
        const ctx = this.ctx;
        const image = this.atlasImage;
        if (!ctx || !image)
            return;

        const tinted = this._tintedAtlas(sky);

        const pixelScale = this._renderPixelScale || 1;
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
        ctx.setTransform(pixelScale, 0, 0, pixelScale, 0, 0);
        ctx.imageSmoothingEnabled = false;

        const data = this.cloudData;
        const resolutionX = this._cssWidth;
        const resolutionY = this._cssHeight;
        const padding = 256;
        const worldWidth = resolutionX + padding * 2;

        for (let i = 0; i < this.cloudCount; i++) {
            const i9 = i * 9;

            const baseX = data[i9 + 0];
            const baseY = data[i9 + 1];
            const u0 = data[i9 + 2];
            const v0 = data[i9 + 3];
            const u1 = data[i9 + 4];
            const v1 = data[i9 + 5];
            const phase = data[i9 + 6];
            const speed = data[i9 + 7];

            const height = baseY / resolutionY;
            const speedFactor = 0.5 + (1.5 - 0.5) * height;
            const localTime = t * speed * speedFactor + phase;

            let x = baseX + localTime * 60;
            x = ((x + padding) % worldWidth + worldWidth) % worldWidth - padding;

            const breathe = 0.75 + (1.25 - 0.75) * (Math.sin(localTime) * 0.5 + 0.5);
            const sizeFactor = 1 - 0.75 * height;
            const scale = breathe * sizeFactor * this.cloudBaseScale;

            const width = 128 * scale;
            const heightPx = 64 * scale;

            if (x > resolutionX || x + width < 0 || baseY > resolutionY || baseY + heightPx < 0)
                continue;

            ctx.drawImage(
                tinted,
                u0 * image.width, v0 * image.height,
                (u1 - u0) * image.width, (v1 - v0) * image.height,
                x, baseY, width, heightPx
            );
        }
    }

    /** The atlas blended towards the sky colour, rebuilt once per frame. */
    _tintedAtlas(sky) {
        const image = this.atlasImage;
        if (!this.tintCanvas) {
            this.tintCanvas = document.createElement('canvas');
            this.tintContext = this.tintCanvas.getContext('2d');
        }

        const canvas = this.tintCanvas;
        if (canvas.width !== image.width || canvas.height !== image.height) {
            canvas.width = image.width;
            canvas.height = image.height;
        }

        const ctx = this.tintContext;
        ctx.globalCompositeOperation = 'source-over';
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(image, 0, 0);

        const mid = sky.bottom.map((value, index) => (value + sky.top[index]) / 2);
        const toByte = (value) => Math.round(Math.min(Math.max(value, 0), 1) * 255);

        ctx.globalCompositeOperation = 'source-atop';
        ctx.globalAlpha = 0.5;
        ctx.fillStyle = `rgb(${toByte(mid[0])},${toByte(mid[1])},${toByte(mid[2])})`;
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.globalAlpha = 1;
        ctx.globalCompositeOperation = 'source-over';

        return canvas;
    }

    // ─────────────────────────────
    // Pause / Resume
    // ─────────────────────────────

    pause() {
        if (this._paused) return;
        this._paused    = true;
        this._pauseTime = performance.now();
    }

    resume() {
        if (!this._paused) return;
        this._paused = false;
        const pausedDuration = performance.now() - this._pauseTime;
        this._time0 += pausedDuration;
    }
}

// ─────────────────────────────
// Init
// ─────────────────────────────

let overworldClouds = null;

document.addEventListener('OnBaseInitialization', () => {
    overworldClouds = new OverworldClouds();
}, { once: true });

document.addEventListener('OnTogglePause', () => {
    if (Ticking) overworldClouds.resume();
    else                overworldClouds.pause();
});

document.addEventListener('OnElementMovedOnScreen', (e) => {
    if (!overworldClouds)
        return;
    if (e.detail.element.id === 'overworld-castle-ruins')
        overworldClouds._offscreen = false;
});

document.addEventListener('OnElementMovedOffScreen', (e) => {
    if (!overworldClouds)
        return;
    if (e.detail.element.id === 'overworld-castle-ruins')
        overworldClouds._offscreen = true;
});
