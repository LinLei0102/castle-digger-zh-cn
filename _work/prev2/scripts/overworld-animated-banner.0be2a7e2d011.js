import {CastleColor, CastleName, Ticking} from './state.db96310d5d48.js';


const flagWrapper = document.getElementById('btn-open-castle-namer');
const flagCanvas = document.getElementById('castle-name-flag-canvas');

const fragments = 20;
const baseHeight = 200;
const leftPadding = 50;
const rightPadding = 70;
const tipWidth = -20;

const baseAmplitude = 18;
const amplitudeScaleThreshold = 800;  // full amplitude is reached when larger than this width
const frequency = 2;
const frequency2 = 3.6;
const speed = 19;
const speed2 = 25;
const animationSpeed = 0.24;

const canvasPaddingX = 10;
const canvasPaddingY = 32;
const flagCssHeight = 3;
const unitToRem = flagCssHeight / baseHeight;

const vertexSource = `#version 100
precision highp float;

attribute vec2 a_position;

uniform float u_time;
uniform float u_width;
uniform float u_canvas_width;
uniform float u_canvas_height;
uniform float u_padding_x;
uniform float u_padding_y;

varying vec2 v_uv;

float getWaveOffset(float x) {
    float normalizedX = x / u_width;
    float amplitudeScale = min(u_width / ${amplitudeScaleThreshold.toFixed(1)}, 1.0);
    float amplitude = ${baseAmplitude.toFixed(1)} * amplitudeScale * normalizedX * sqrt(normalizedX);
    return sin(normalizedX * 3.141592653589793 * ${frequency.toFixed(1)} - u_time * ${speed.toFixed(1)}) * amplitude
        + sin(normalizedX * 3.141592653589793 * ${frequency2.toFixed(1)} - u_time * ${speed2.toFixed(1)} + 1.5) * amplitude * 0.35;
}

void main() {
    float x = a_position.x * u_width;
    float y = a_position.y * ${baseHeight.toFixed(1)} + getWaveOffset(x);
    vec2 position = vec2(u_padding_x + x, u_padding_y + y);

    gl_Position = vec4(
        position.x / u_canvas_width * 2.0 - 1.0,
        1.0 - position.y / u_canvas_height * 2.0,
        0.0,
        1.0
    );
    v_uv = a_position;
}`;

const fragmentSource = `#version 100
precision mediump float;

uniform sampler2D u_texture;

varying vec2 v_uv;

void main() {
    gl_FragColor = texture2D(u_texture, v_uv);
}`;

let animationTime = 0;
let lastFrameTime = 0;
let animationRunning = false;
let offScreen = false;
let hovered = false;
let textureDirty = true;

let gl = null;
let program = null;
let texture = null;
let geometryBuffer = null;
let uniforms = null;

/* Set when no WebGL context could be had: the same flag is then drawn as a strip
 * of 2D quads, one per vertex column the shader would have used. */
let ctx2d = null;

let flagWidth = 0;
let measureContext = null;
let textureCanvas = null;

const vertexCount = (fragments + 1) * 2;


document.addEventListener('OnCastleNameChangeFinished', () => {
    textureDirty = true;
    tryStartAnimation();
});

document.addEventListener('OnCastleColorChangeFinished', () => {
    textureDirty = true;
    tryStartAnimation();
});

document.addEventListener('OnTogglePause', tryStartAnimation);

document.addEventListener('OnElementMovedOnScreen', (e) => {
    if (e.detail.element.id === 'overworld-castle-ruins') {
        offScreen = false;
        tryStartAnimation();
    }
});

document.addEventListener('OnElementMovedOffScreen', (e) => {
    if (e.detail.element.id === 'overworld-castle-ruins') {
        offScreen = true;
    }
});

flagWrapper.addEventListener('mouseenter', () => {
    if (hovered)
        return;
    hovered = true;
    textureDirty = true;
    tryStartAnimation();
});

flagWrapper.addEventListener('mouseleave', () => {
    if (!hovered)
        return;
    hovered = false;
    textureDirty = true;
    tryStartAnimation();
});

if (document.fonts?.ready) {
    document.fonts.ready.then(() => {
        textureDirty = true;
        tryStartAnimation();
    });
}


function tryStartAnimation() {
    if (
        animationRunning ||
        !Ticking ||
        offScreen ||
        flagWrapper.classList.contains('invisible')
    )
        return;
    animationRunning = true;
    requestAnimationFrame(animate);
}

function animate(frameTime) {
    if (!Ticking || offScreen || flagWrapper.classList.contains('invisible')) {
        animationRunning = false;
        lastFrameTime = 0;
        return;
    }

    if (!gl && !ctx2d && !initGl()) {
        animationRunning = false;
        lastFrameTime = 0;
        return;
    }

    if (textureDirty)
        buildTexture();

    const deltaTime = lastFrameTime ? Math.min((frameTime - lastFrameTime) / 1000, 0.1) : 0;
    lastFrameTime = frameTime;
    animationTime += animationSpeed * deltaTime;
    drawFrame();

    requestAnimationFrame(animate);
}

function initGl() {
    const options = {alpha: true, premultipliedAlpha: true, antialias: false, depth: false};
    gl = flagCanvas.getContext('webgl', options) || flagCanvas.getContext('experimental-webgl', options);
    if (!gl) {
        /* No WebGL: a 2D context draws the same waving flag, see drawFrame2D. */
        ctx2d = flagCanvas.getContext('2d');
        if (!ctx2d) {
            console.warn('Castle flag animation is off, no canvas context is available');
            return false;
        }
        return true;
    }

    const vertexShader = compileShader(gl.VERTEX_SHADER, vertexSource);
    const fragmentShader = compileShader(gl.FRAGMENT_SHADER, fragmentSource);
    if (!vertexShader || !fragmentShader) {
        gl = null;
        return false;
    }

    program = gl.createProgram();
    gl.attachShader(program, vertexShader);
    gl.attachShader(program, fragmentShader);
    gl.linkProgram(program);
    gl.deleteShader(vertexShader);
    gl.deleteShader(fragmentShader);

    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
        console.error('Castle flag shader failed:', gl.getProgramInfoLog(program));
        gl.deleteProgram(program);
        gl = null;
        return false;
    }

    gl.useProgram(program);

    uniforms = {
        time: gl.getUniformLocation(program, 'u_time'),
        width: gl.getUniformLocation(program, 'u_width'),
        canvasWidth: gl.getUniformLocation(program, 'u_canvas_width'),
        canvasHeight: gl.getUniformLocation(program, 'u_canvas_height'),
        paddingX: gl.getUniformLocation(program, 'u_padding_x'),
        paddingY: gl.getUniformLocation(program, 'u_padding_y'),
        texture: gl.getUniformLocation(program, 'u_texture'),
    };

    geometryBuffer = gl.createBuffer();
    const vertexData = new Float32Array(vertexCount * 2);
    let p = 0;
    for (let i = 0; i <= fragments; i++) {
        const x = i / fragments;
        vertexData[p++] = x;
        vertexData[p++] = 0;
        vertexData[p++] = x;
        vertexData[p++] = 1;
    }

    const positionLocation = gl.getAttribLocation(program, 'a_position');
    gl.bindBuffer(gl.ARRAY_BUFFER, geometryBuffer);
    gl.bufferData(gl.ARRAY_BUFFER, vertexData, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(positionLocation);
    gl.vertexAttribPointer(positionLocation, 2, gl.FLOAT, false, 0, 0);

    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.clearColor(0, 0, 0, 0);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);

    return true;
}

function compileShader(type, source) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
        console.error('Castle flag shader failed:', gl.getShaderInfoLog(shader));
        gl.deleteShader(shader);
        return null;
    }
    return shader;
}

function getMeasureContext() {
    if (!measureContext) {
        measureContext = document.createElement('canvas').getContext('2d');
    }
    return measureContext;
}

function getFlagFont() {
    const style = getComputedStyle(flagWrapper);
    return `${style.fontStyle} ${style.fontWeight} 80px ${style.fontFamily || 'sans-serif'}`;
}

function getTextColor(color) {
    const c = color.replace('#', '');
    const r = parseInt(c.slice(0, 2), 16);
    const g = parseInt(c.slice(2, 4), 16);
    const b = parseInt(c.slice(4, 6), 16);
    const luminance = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
    return luminance > 0.8 ? '#000000' : '#ffffff';
}

function buildTexture() {
    const name = CastleName || '';
    const color = CastleColor || '#42b2bd';
    const font = getFlagFont();

    const measure = getMeasureContext();
    measure.font = font;
    const textLength = name ? measure.measureText(name).width : 0;
    const width = Math.max(100, leftPadding + textLength + rightPadding);

    /* The 2D path samples the canvas directly, so only the WebGL upload is
     * bounded by the context's texture limit. */
    const maxTextureSize = gl ? gl.getParameter(gl.MAX_TEXTURE_SIZE) : 4096;
    const textureScale = Math.min(1, maxTextureSize / Math.max(width, 1));
    const textureWidth = Math.max(1, Math.ceil(width * textureScale));
    const textureHeight = Math.max(1, Math.ceil(baseHeight * textureScale));

    if (!textureCanvas)
        textureCanvas = document.createElement('canvas');
    textureCanvas.width = textureWidth;
    textureCanvas.height = textureHeight;

    const ctx = textureCanvas.getContext('2d');
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, textureWidth, textureHeight);
    ctx.setTransform(textureScale, 0, 0, textureScale, 0, 0);

    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(width, 0);
    ctx.lineTo(width + tipWidth, baseHeight / 2);
    ctx.lineTo(width, baseHeight);
    ctx.lineTo(0, baseHeight);
    ctx.closePath();
    ctx.fillStyle = color;
    ctx.fill();

    if (hovered) {
        ctx.strokeStyle = '#42b2bd';
        if (color === ctx.strokeStyle)
            ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 20;
        ctx.lineJoin = 'round';
        ctx.stroke();
    }

    if (name) {
        ctx.font = font;
        ctx.textAlign = 'left';
        ctx.textBaseline = 'alphabetic';
        ctx.fillStyle = getTextColor(color);
        ctx.fillText(name, leftPadding, 125);
    }

    if (width !== flagWidth) {
        flagWidth = width;
        updateCanvasSize();
    }

    uploadTexture();
    textureDirty = false;
}

function updateCanvasSize() {
    const logicalWidth = flagWidth + canvasPaddingX * 2;
    const logicalHeight = baseHeight + canvasPaddingY * 2;
    const rootFontSize = parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
    const cssWidth = logicalWidth * unitToRem * rootFontSize;
    const cssHeight = logicalHeight * unitToRem * rootFontSize;
    const pixelRatio = Math.min(window.devicePixelRatio || 1, 2);

    flagCanvas.style.width = `${cssWidth}px`;
    flagCanvas.style.height = `${cssHeight}px`;
    flagCanvas.width = Math.max(1, Math.round(cssWidth * pixelRatio));
    flagCanvas.height = Math.max(1, Math.round(cssHeight * pixelRatio));

    if (gl)
        gl.viewport(0, 0, flagCanvas.width, flagCanvas.height);
}

function uploadTexture() {
    if (ctx2d) {
        return;
    }

    if (!texture) {
        texture = gl.createTexture();
        gl.bindTexture(gl.TEXTURE_2D, texture);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    }
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, textureCanvas);
}

function drawFrame() {
    if (ctx2d) {
        drawFrame2D();
        return;
    }

    gl.viewport(0, 0, flagCanvas.width, flagCanvas.height);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.useProgram(program);

    gl.uniform1f(uniforms.time, animationTime);
    gl.uniform1f(uniforms.width, flagWidth);
    gl.uniform1f(uniforms.canvasWidth, flagWidth + canvasPaddingX * 2);
    gl.uniform1f(uniforms.canvasHeight, baseHeight + canvasPaddingY * 2);
    gl.uniform1f(uniforms.paddingX, canvasPaddingX);
    gl.uniform1f(uniforms.paddingY, canvasPaddingY);

    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.uniform1i(uniforms.texture, 0);

    gl.bindBuffer(gl.ARRAY_BUFFER, geometryBuffer);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, vertexCount);
}/* The shader's wave, in the same logical units the canvas is drawn in. */
function waveOffset(x) {
    const normalizedX = x / flagWidth;
    const amplitudeScale = Math.min(flagWidth / amplitudeScaleThreshold, 1);
    const amplitude = baseAmplitude * amplitudeScale * normalizedX * Math.sqrt(normalizedX);
    return Math.sin(normalizedX * Math.PI * frequency - animationTime * speed) * amplitude
        + Math.sin(normalizedX * Math.PI * frequency2 - animationTime * speed2 + 1.5) * amplitude * 0.35;
}

/**
 * Draw the flag on a 2D canvas.
 *
 * The shader displaces every column of the flag vertically by the wave, so a 2D
 * context can reproduce it with one sheared strip per column pair: each strip is
 * the same slice of the texture, moved to its wave height and sheared by the
 * difference between the two column heights. Fragments matches the vertex strip
 * the shader was built from, so the two paths bend the flag the same way.
 */
function drawFrame2D() {
    if (!ctx2d || !textureCanvas || flagWidth <= 0) {
        return;
    }

    const logicalWidth = flagWidth + canvasPaddingX * 2;
    const logicalHeight = baseHeight + canvasPaddingY * 2;

    ctx2d.setTransform(1, 0, 0, 1, 0, 0);
    ctx2d.clearRect(0, 0, flagCanvas.width, flagCanvas.height);

    const scaleX = flagCanvas.width / logicalWidth;
    const scaleY = flagCanvas.height / logicalHeight;
    ctx2d.setTransform(scaleX, 0, 0, scaleY, 0, 0);
    ctx2d.imageSmoothingEnabled = true;

    const textureScale = textureCanvas.width / flagWidth;
    const strip = flagWidth / fragments;

    /* Neighbouring strips share an edge, and an edge drawn by two antialiased
     * parallelograms is half-covered by each - which reads as a thin dark stripe
     * down every join. Each strip therefore reaches one device pixel past its own
     * edge, underneath the next one, so the seam is covered instead of split. The
     * last strip has nothing to reach under. */
    const overlap = 1 / scaleX;

    for (let i = 0; i < fragments; i++) {
        const x0 = i * strip;
        const x1 = x0 + strip;
        const y0 = waveOffset(x0);
        const y1 = waveOffset(x1);
        const shear = (y1 - y0) / strip;

        const sourceLeft = x0 * textureScale;
        const wanted = strip + (i === fragments - 1 ? 0 : overlap);
        const sourceWidth = Math.min(textureCanvas.width - sourceLeft, wanted * textureScale);

        ctx2d.save();
        ctx2d.transform(1, shear, 0, 1, canvasPaddingX + x0, canvasPaddingY + y0);
        ctx2d.drawImage(
            textureCanvas,
            sourceLeft, 0, sourceWidth, textureCanvas.height,
            0, 0, sourceWidth / textureScale, baseHeight
        );
        ctx2d.restore();
    }
}

tryStartAnimation();
