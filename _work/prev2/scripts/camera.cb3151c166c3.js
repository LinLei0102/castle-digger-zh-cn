import {Buildings, TileSizeCurrent, TileSizeDefault} from './state.db96310d5d48.js';
import {isTouchDevice} from './input-device.8992f38ec72a.js';


const INERTIA_EPSILON = 0.1;
const FRAME_MS = 1000 / 60;
const MAX_FRAME_MS = 100;
/* Pointer travel below this is still a click on whatever is underneath, above
 * it the release ends a camera pan and must not also activate that element. */
const PAN_CLICK_SUPPRESS_DISTANCE = 5;

const cameraSettings = {
    speed: 20, // Keyboard movement speed (pixels per frame)
    dragEnabled: true,
    keyboardEnabled: true,
    smoothing: 0.8, // Smoothing factor (0 = no smoothing, 1 = maximum smoothing)
};

const camera = {
    isDragging: false,
    velocityX: 0,
    velocityY: 0,
    lastMoveX: 0,
    lastMoveY: 0,
    lastMoveTime: 0,
    keysPressed: {
        up: false,
        down: false,
        left: false,
        right: false,
    },
    // Add control flags
    isActive: false,
    animationId: null,
    lastFrameTime: 0,
    // Single-touch panning. The document no longer scrolls, so touch panning is
    // applied to the camera transform directly.
    touchPanId: null,
    lastTouchX: 0,
    lastTouchY: 0,
    // Pointer travel of the current drag, and whether the click that follows a
    // pan must be swallowed instead of reaching the element under the pointer.
    panDragDistance: 0,
    suppressClickAfterPan: false
};

const gameContainer = document.getElementById('game-container');
const worldSpace = document.getElementById('world-space');
const overworld = document.getElementById('overworld-castle-ruins');
const gridArea = document.getElementById('grid-area');

/* The camera is a transform, not document scroll. (x, y) is the top-left of the
 * viewport in world-layout pixels; zoom is the scale applied to the whole world.
 * A world point p appears at (p - position) * zoom. */
let cameraX = 0;
let cameraY = 0;
let cameraZoom = TileSizeCurrent / TileSizeDefault;

export function currentCameraPosition() {
    return {x: cameraX, y: cameraY};
}

export function currentCameraZoom() {
    return cameraZoom;
}

/** A viewport point in world-layout pixels. */
export function screenToWorldLayout(screenX, screenY) {
    return {
        x: cameraX + screenX / cameraZoom,
        y: cameraY + screenY / cameraZoom
    };
}

/* The world's layout size, measured when it can have changed rather than on
 * every pan frame: offsetWidth/offsetHeight flush layout if anything dirtied it
 * earlier in the frame, which is exactly the cost the transform camera removes. */
let worldWidth = 0;
let worldHeight = 0;

function refreshCameraBounds() {
    if (!overworld || !gridArea) {
        return;
    }
    /* Both are in normal flow inside the transformed container: the grid sits
     * directly below the overworld, and both are as wide as the world. */
    worldWidth = Math.max(overworld.offsetWidth, gridArea.offsetLeft + gridArea.offsetWidth);
    worldHeight = gridArea.offsetTop + gridArea.offsetHeight;
}

/* The size-changing events fire before the CSS that changes the world's height
 * has been applied (another listener writes it), so the measurement waits for
 * the next frame instead of reading the old layout. */
let boundsRefreshScheduled = false;
function scheduleCameraBoundsRefresh() {
    if (boundsRefreshScheduled) {
        return;
    }
    boundsRefreshScheduled = true;
    requestAnimationFrame(() => {
        boundsRefreshScheduled = false;
        refreshCameraBounds();
        clampCamera();
        applyCameraTransform();
    });
}

function clampCamera() {
    if (!gameContainer) {
        return;
    }

    /* Before the first measurement (a zoom can arrive before the world has
     * been sized), take one; after that the cached size is used. */
    if (worldWidth === 0 || worldHeight === 0) {
        refreshCameraBounds();
    }

    const viewWidth = window.innerWidth / cameraZoom;
    const viewHeight = window.innerHeight / cameraZoom;

    cameraX = worldWidth <= viewWidth
        ? (worldWidth - viewWidth) / 2
        : Math.min(Math.max(cameraX, 0), worldWidth - viewWidth);
    cameraY = worldHeight <= viewHeight
        ? (worldHeight - viewHeight) / 2
        : Math.min(Math.max(cameraY, 0), worldHeight - viewHeight);
}

function applyCameraTransform() {
    if (!worldSpace) {
        return;
    }

    worldSpace.style.transform =
        `translate3d(${-cameraX * cameraZoom}px, ${-cameraY * cameraZoom}px, 0) scale(${cameraZoom})`;

    /* The renderer samples the camera once per animation frame; this event is
     * what tells it that the sample changed. */
    document.dispatchEvent(new CustomEvent('OnCameraMove'));
}

/** Move the camera by a viewport-pixel delta. */
export function panCameraBy(dx, dy) {
    cameraX += dx / cameraZoom;
    cameraY += dy / cameraZoom;
    clampCamera();
    applyCameraTransform();
}

/** Change the zoom while keeping a viewport point over the same world point. */
export function setCameraZoom(newZoom, anchorX = window.innerWidth / 2, anchorY = window.innerHeight / 2) {
    camera.velocityX = 0;
    camera.velocityY = 0;
    const anchor = screenToWorldLayout(anchorX, anchorY);
    cameraZoom = newZoom;
    cameraX = anchor.x - anchorX / cameraZoom;
    cameraY = anchor.y - anchorY / cameraZoom;
    clampCamera();
    applyCameraTransform();
}

/** Put a world-layout point in the middle of the viewport. */
export function centerCameraOn(layoutX, layoutY) {
    cameraX = layoutX - (window.innerWidth / 2) / cameraZoom;
    cameraY = layoutY - (window.innerHeight / 2) / cameraZoom;
    clampCamera();
    applyCameraTransform();
}

function handleCameraResize() {
    refreshCameraBounds();
    clampCamera();
    applyCameraTransform();
}

function initCameraController() {
    // Only initialize if not already active
    if (camera.isActive)
        return;

    camera.isActive = true;
    cameraZoom = TileSizeCurrent / TileSizeDefault;
    refreshCameraBounds();
    applyCameraTransform();

    gameContainer.addEventListener('mousedown', handleMouseDown);
    gameContainer.addEventListener('mousemove', handleMouseMove);
    gameContainer.addEventListener('mouseup', handleDraggingEnd);
    gameContainer.addEventListener('mouseleave', handleDraggingEnd);
    /* A pan ends with a click on the tile under the pointer. That click would
     * otherwise open the building tooltip, so a completed pan swallows it. */
    document.addEventListener('click', suppressClickAfterPan, true);
    /* Every new gesture clears a pending suppression, so a pan that ended
     * without a click cannot swallow the next one. */
    document.addEventListener('pointerdown', () => {
        camera.suppressClickAfterPan = false;
    }, true);
    gameContainer.addEventListener('touchstart', handleTouchStart, { passive: true });
    gameContainer.addEventListener('touchmove', handleTouchMove, { passive: false });
    gameContainer.addEventListener('touchend', handleTouchEnd);
    gameContainer.addEventListener('touchcancel', handleTouchEnd);
    gameContainer.addEventListener('wheel', handleWheelPan, { passive: false });
    document.addEventListener('keydown', handleKeyDown);
    document.addEventListener('keyup', handleKeyUp);
    document.addEventListener('blur', handleKeyUpAll);
    window.addEventListener('blur', handleDraggingEnd);
    window.addEventListener('resize', handleCameraResize);

    // Add cleanup listeners
    window.addEventListener('beforeunload', cleanup);
    document.addEventListener('visibilitychange', handleVisibilityChange);

    startCameraLoop();
}

function cleanup() {
    camera.isActive = false;
    if (camera.animationId) {
        cancelAnimationFrame(camera.animationId);
        camera.animationId = null;
    }

    // Reset camera state
    camera.isDragging = false;
    camera.velocityX = 0;
    camera.velocityY = 0;
    camera.lastFrameTime = 0;
    handleKeyUpAll();
}

function handleVisibilityChange() {
    if (document.hidden) {
        // Page is hidden, pause the camera loop
        camera.isActive = false;
        camera.lastFrameTime = 0;
        if (camera.animationId) {
            cancelAnimationFrame(camera.animationId);
            camera.animationId = null;
        }
    } else {
        // Page is visible again, restart the camera loop
        if (!camera.isActive) {
            camera.isActive = true;
            startCameraLoop();
        }
    }
}

function hasActiveInput() {
    return camera.isDragging ||
        camera.keysPressed.up ||
        camera.keysPressed.down ||
        camera.keysPressed.left ||
        camera.keysPressed.right;
}

function hasInertia() {
    return Math.abs(camera.velocityX) > INERTIA_EPSILON || Math.abs(camera.velocityY) > INERTIA_EPSILON;
}


function startCameraLoop() {
    if (!camera.isActive) return;
    if (camera.animationId) return;
    if (!hasActiveInput() && !hasInertia()) return;

    camera.animationId = requestAnimationFrame(updateCamera);
}

function handleMouseDown(e) {
    if (!cameraSettings.dragEnabled) return;
    if (isTouchDevice()) return;

    // Ignore dragging when clicking on UI elements
    if (e.target.closest('.ui-element')) return;

    const targetElement = e.target;
    const onControl = targetElement.tagName.toLowerCase() === 'button' || targetElement.closest('button');
    if (targetElement.classList.contains('person-assignment-token') ||
        targetElement.classList.contains('inventory-item') ||
        targetElement.classList.contains('inventory') ||
        targetElement.closest('.person-assignment-token') ||
        (onControl && !targetElement.closest('.overworld-structure'))) {
        return;
    }

    if (e.button === 0) {
        camera.isDragging = true;
        gameContainer.style.cursor = 'move';
        camera.lastMoveX = e.clientX;
        camera.lastMoveY = e.clientY;
        camera.lastMoveTime = performance.now();
        camera.velocityX = 0;
        camera.velocityY = 0;
        camera.panDragDistance = 0;
        camera.suppressClickAfterPan = false;
        // The camera move by dragging is applied in updateCamera
        camera.pendingDragX = 0;
        camera.pendingDragY = 0;
        e.preventDefault();
        startCameraLoop();
    }
}

function handleMouseMove(e) {
    if (!cameraSettings.dragEnabled || !camera.isDragging) return;

    // Ignore mouse movement when over UI elements
    if (e.target.closest('.ui-element')) return;

    const currentTime = performance.now();

    const dx = e.clientX - camera.lastMoveX;
    const dy = e.clientY - camera.lastMoveY;

    if (camera.lastMoveTime !== 0) {
        const dt = currentTime - camera.lastMoveTime;
        if (dt > 0) {
            camera.velocityX = -dx / dt * 16.67;
            camera.velocityY = -dy / dt * 16.67;
        }
    }

    // Instead of scrolling here, just accumulate desired velocity
    camera.pendingDragX = (camera.pendingDragX || 0) - dx;
    camera.pendingDragY = (camera.pendingDragY || 0) - dy;
    camera.panDragDistance += Math.abs(dx) + Math.abs(dy);

    camera.lastMoveX = e.clientX;
    camera.lastMoveY = e.clientY;
    camera.lastMoveTime = currentTime;

    e.preventDefault();
    startCameraLoop();
}


function handleDraggingEnd(e) {
    if (e.button === 0) {
        const wasDragging = camera.isDragging;
        camera.isDragging = false;
        gameContainer.style.cursor = 'auto';

        if (wasDragging && camera.panDragDistance > PAN_CLICK_SUPPRESS_DISTANCE)
            camera.suppressClickAfterPan = true;
        camera.panDragDistance = 0;

        if (hasInertia())
            startCameraLoop();
    }
}

function suppressClickAfterPan(event) {
    if (!camera.suppressClickAfterPan)
        return;
    camera.suppressClickAfterPan = false;
    event.stopPropagation();
    event.preventDefault();
}

function handleTouchStart(e) {
    if (!cameraSettings.dragEnabled) {
        camera.touchPanId = null;
        return;
    }

    const target = e.target;
    if (e.touches.length !== 1 ||
        target.closest('.ui-element') ||
        target.closest('.person-assignment-token') ||
        target.closest('.inventory-item') ||
        (target.closest('button') && !target.closest('.overworld-structure'))) {
        camera.touchPanId = null;
        return;
    }

    const touch = e.touches[0];
    camera.touchPanId = touch.identifier;
    camera.lastTouchX = touch.clientX;
    camera.lastTouchY = touch.clientY;
}

function handleTouchMove(e) {
    if (!cameraSettings.dragEnabled) {
        camera.touchPanId = null;
        return;
    }

    if (camera.touchPanId === null || e.touches.length !== 1) {
        return;
    }

    let touch = null;
    for (const candidate of e.touches) {
        if (candidate.identifier === camera.touchPanId) {
            touch = candidate;
            break;
        }
    }
    if (!touch) {
        return;
    }

    const dx = touch.clientX - camera.lastTouchX;
    const dy = touch.clientY - camera.lastTouchY;
    camera.lastTouchX = touch.clientX;
    camera.lastTouchY = touch.clientY;

    e.preventDefault();
    panCameraBy(-dx, -dy);
}

function handleTouchEnd(e) {
    if (e.touches.length === 0) {
        camera.touchPanId = null;
    }
}

/* The document no longer scrolls, so a plain wheel pans the camera. Ctrl or
 * meta wheel is the zoom (camera-zoom.js), and a wheel a UI element already
 * consumed stays with that element. */
function handleWheelPan(e) {
    if (e.ctrlKey || e.metaKey || e.defaultPrevented) {
        return;
    }
    if (e.target.closest('.ui-element')) {
        return;
    }

    let dx = e.deltaX;
    let dy = e.deltaY;
    if (e.deltaMode === 1) {
        dx *= 16;
        dy *= 16;
    } else if (e.deltaMode === 2) {
        dx *= window.innerWidth;
        dy *= window.innerHeight;
    }

    if (dx === 0 && dy === 0) {
        return;
    }

    e.preventDefault();

    /* Feed the wheel into the same velocity path as dragging for easing. */
    const velocityScale = -Math.log(cameraSettings.smoothing);
    camera.velocityX += dx * velocityScale;
    camera.velocityY += dy * velocityScale;
    startCameraLoop();
}

// Keyboard event handlers
function handleKeyDown(e) {
    if (!cameraSettings.keyboardEnabled) return;

    if (!e.key)
        return;

    // Check if the active element is an input or textarea
    const activeElement = document.activeElement;
    if (
        activeElement.tagName === 'INPUT' ||
        activeElement.tagName === 'TEXTAREA' ||
        activeElement.isContentEditable
    ) {
        return;
    }

    switch (e.key.toLowerCase()) {
        case 'w':
        case 'arrowup':
            camera.keysPressed.up = true;
            e.preventDefault();
            break;
        case 's':
        case 'arrowdown':
            camera.keysPressed.down = true;
            e.preventDefault();
            break;
        case 'a':
        case 'arrowleft':
            camera.keysPressed.left = true;
            e.preventDefault();
            break;
        case 'd':
        case 'arrowright':
            camera.keysPressed.right = true;
            e.preventDefault();
            break;
    }

    startCameraLoop();
}

function handleKeyUp(e) {
    if (!e.key)
        return;

    switch (e.key.toLowerCase()) {
        case 'w':
        case 'arrowup':
            camera.keysPressed.up = false;
            break;
        case 's':
        case 'arrowdown':
            camera.keysPressed.down = false;
            break;
        case 'a':
        case 'arrowleft':
            camera.keysPressed.left = false;
            break;
        case 'd':
        case 'arrowright':
            camera.keysPressed.right = false;
            break;
    }
}

function handleKeyUpAll() {
    camera.keysPressed.up = false;
    camera.keysPressed.down = false;
    camera.keysPressed.left = false;
    camera.keysPressed.right = false;
}

// Main camera update loop
function updateCamera(timestamp) {
    // Clear the animation ID since this frame is now running
    camera.animationId = null;

    if (!camera.isActive) {
        camera.lastFrameTime = 0;
        return;
    }

    const now = timestamp === undefined ? performance.now() : timestamp;
    const elapsed = camera.lastFrameTime ? now - camera.lastFrameTime : FRAME_MS;
    const dt = Math.min(Math.max(elapsed, 1), MAX_FRAME_MS);
    camera.lastFrameTime = now;

    let moveX = 0;
    let moveY = 0;

    // Process keyboard input
    if (cameraSettings.keyboardEnabled) {
        if (camera.keysPressed.up) moveY -= cameraSettings.speed;
        if (camera.keysPressed.down) moveY += cameraSettings.speed;
        if (camera.keysPressed.left) moveX -= cameraSettings.speed;
        if (camera.keysPressed.right) moveX += cameraSettings.speed;
    }

    // pending delta from mouse dragging is applied here
    if (camera.pendingDragX || camera.pendingDragY) {
        moveX += camera.pendingDragX;
        moveY += camera.pendingDragY;
        camera.pendingDragX = 0;
        camera.pendingDragY = 0;
    }

    // Apply movement
    if (moveX !== 0 || moveY !== 0) {
        panCameraBy(moveX, moveY);
    }

    // Apply inertia when not dragging
    if (!camera.isDragging && hasInertia()) {
        const dtScale = dt / FRAME_MS;
        const decay = Math.pow(cameraSettings.smoothing, dtScale);
        const distanceScale = (1 - decay) / -Math.log(cameraSettings.smoothing);

        panCameraBy(camera.velocityX * distanceScale, camera.velocityY * distanceScale);

        camera.velocityX *= decay;
        camera.velocityY *= decay;

        // Snap tiny velocities to 0 to reach idle state
        if (Math.abs(camera.velocityX) < INERTIA_EPSILON) camera.velocityX = 0;
        if (Math.abs(camera.velocityY) < INERTIA_EPSILON) camera.velocityY = 0;
    }

    // Schedule next frame only if there is still work to do
    if (camera.isActive && (hasActiveInput() || hasInertia())) {
        camera.animationId = requestAnimationFrame(updateCamera);
    } else {
        // Idle: no further frames scheduled; will be restarted by input handlers
        camera.animationId = null;
        camera.lastFrameTime = 0;
    }
}

// Toggle camera controls
function toggleDragCamera(enabled) {
    cameraSettings.dragEnabled = enabled;
}

function toggleKeyboardCamera(enabled) {
    cameraSettings.keyboardEnabled = enabled;
}

function setCameraSpeed(speed) {
    cameraSettings.speed = speed;
}

// Initialize when the game is fully loaded
if (document.readyState === 'loading') {
    document.addEventListener('OnGameStart', initCameraController, { once: true });
} else {
    initCameraController();
}


/* The world's layout size changes when the area grows, when the fog-of-war
 * look-ahead changes its height, or when a new deepest level is reached. */
document.addEventListener('OnGameAreaSizeChange', scheduleCameraBoundsRefresh);
document.addEventListener('OnLookAheadCellsChange', scheduleCameraBoundsRefresh);
document.addEventListener('OnBuildingConstructionFinish', scheduleCameraBoundsRefresh);


/* Put the entrance in the middle of the viewport, at the zoom the game is
 * currently using. The transform has to be applied before the entrance is
 * measured, so the rect and the conversion below share one scale. */
function centerCameraOnEntrance() {
    cameraZoom = TileSizeCurrent / TileSizeDefault;
    refreshCameraBounds();
    applyCameraTransform();
    const entrance = Buildings["0,0"];
    if (!entrance || !entrance.Element) {
        return;
    }
    const elementRect = entrance.Element.getBoundingClientRect();
    const center = screenToWorldLayout(
        elementRect.left + elementRect.width / 2,
        elementRect.top + elementRect.height / 2 - 200
    );
    centerCameraOn(center.x, center.y);
}

document.addEventListener('OnGameStartLate', centerCameraOnEntrance, { once: true });

/* A reset rebuilds the world in place, which resets TileSizeCurrent without
 * reloading the page; the camera has to follow it. */
document.addEventListener('OnCreatedNewGame', centerCameraOnEntrance);


// Export functions for external use
export const cameraController = {
    toggleDrag: toggleDragCamera,
    toggleKeyboard: toggleKeyboardCamera,
    setSpeed: setCameraSpeed,
    settings: cameraSettings
};