import {GridColumns, GridRows, TileSizeCurrent, TileSizeDefault, setState} from './state.db96310d5d48.js';
import {setCameraZoom} from './camera.cb3151c166c3.js';


const STEP_AMOUNT = 32;
let zoomingTimeoutId = null;


// keyboard + mouse handling
document.addEventListener('wheel', function(event) {
    if (event.ctrlKey || event.metaKey) {
        event.preventDefault();

        // Ignore zoom when mouse is over UI elements
        if (event.target.closest('.ui-element')) return;

        adjustCellSize(event.deltaY > 0 ? -STEP_AMOUNT : STEP_AMOUNT, event.shiftKey, event.clientX, event.clientY, null);
    }
}, { passive: false });

document.addEventListener('keydown', function(event) {
    // Check if the active element is an input or textarea
    const activeElement = document.activeElement;
    if (
        activeElement.tagName === 'INPUT' ||
        activeElement.tagName === 'TEXTAREA' ||
        activeElement.isContentEditable
    ) {
        return;
    }

    if ((event.key === '=' || event.key === '+' || event.key === '-' || event.key === '_')) {
        event.preventDefault();
        // For keyboard zoom, use center of viewport
        const centerX = window.innerWidth / 2;
        const centerY = window.innerHeight / 2;
        adjustCellSize((event.key === '=' || event.key === '+') ? STEP_AMOUNT * 2 : -STEP_AMOUNT * 2, event.shiftKey, centerX, centerY, null);
    }
    if ((event.ctrlKey || event.metaKey) && event.key === '0') {
        event.preventDefault();
        resetCellSize();
    }
});


// Double-tap to switch between default size and min size
let lastTapTime = 0;
let lastTapX = 0;
let lastTapY = 0;
const DOUBLE_TAP_DELAY = 300;
const DOUBLE_TAP_DISTANCE = 50;

const gameContainer = document.getElementById('game-container');
gameContainer.addEventListener('touchend', function(event) {
    if (event.changedTouches.length !== 1)
        return;

    const touch = event.changedTouches[0];
    const now = Date.now();
    const timeSinceLastTap = now - lastTapTime;

    const dx = touch.clientX - lastTapX;
    const dy = touch.clientY - lastTapY;
    const distance = Math.sqrt(dx * dx + dy * dy);

    if (timeSinceLastTap < DOUBLE_TAP_DELAY && distance < DOUBLE_TAP_DISTANCE) {
        event.preventDefault();
        if (TileSizeCurrent        < 64)
            adjustCellSize(128, false, touch.clientX, touch.clientY, null);
        else
            adjustCellSize(-128, false, touch.clientX, touch.clientY, null);

        lastTapTime = 0;
    } else {
        lastTapTime = now;
        lastTapX = touch.clientX;
        lastTapY = touch.clientY;
    }
});

// Pinch-to-zoom handling
let initialDistance = null;

document.addEventListener('touchstart', function(event) {
    if (event.touches.length > 1) {
        // Ignore pinch when any touch is over UI elements
        for (let i = 0; i < event.touches.length; i++) {
            if (event.touches[i].target && event.touches[i].target.closest('.ui-element')) return;
        }
        event.preventDefault();
        initialDistance = getTouchDistance(event.touches);
    }
}, { passive: false });

document.addEventListener('touchmove', function(event) {
    if (event.touches.length === 2 && initialDistance !== null) {
        event.preventDefault();
        let newDistance = getTouchDistance(event.touches);
        let zoomChange = newDistance - initialDistance;
        let touchCenter = getTouchCenter(event.touches);
        let changeAmount = zoomChange * TileSizeCurrent       /TileSizeDefault        * 0.5;
        adjustCellSize(changeAmount, false, touchCenter.x, touchCenter.y, 1);
        initialDistance = newDistance;
    }
}, { passive: false });

document.addEventListener('touchend', function(event) {
    if (event.touches.length < 2) {
        initialDistance = null;
    }
});

// Disable native WebKit pinch-to-zoom
document.addEventListener('gesturestart', function(event) {
    event.preventDefault();
}, { passive: false });

document.addEventListener('gesturechange', function(event) {
    event.preventDefault();
}, { passive: false });

document.addEventListener('gestureend', function(event) {
    event.preventDefault();
}, { passive: false });

function getTouchDistance(touches) {
    let dx = touches[0].clientX - touches[1].clientX;
    let dy = touches[0].clientY - touches[1].clientY;
    return Math.sqrt(dx * dx + dy * dy);
}

function getTouchCenter(touches) {
    return {
        x: (touches[0].clientX + touches[1].clientX) / 2,
        y: (touches[0].clientY + touches[1].clientY) / 2
    };
}

// change the game's scale
function adjustCellSize(change, ignoreLimits = false, targetX = null, targetY = null, stepOverwrite = null) {
    const root = document.documentElement;
    const currentSize = TileSizeCurrent;
    const step = stepOverwrite || STEP_AMOUNT;

    const rowCostIndicatorWidth = TileSizeDefault        / 8 - 4;
    const overworldHeight = 1000; // at scale 1.0
    const minTileSizeBasedOnResolution = window.innerWidth / GridColumns        - (rowCostIndicatorWidth / GridColumns        / 2);
    const minTileSizeBasedOnResolutionVertical = window.innerHeight / GridRows        - (overworldHeight / GridColumns        / 2);

    // Zoom quicker when already zoomed in
    if (currentSize + change > TileSizeDefault)
        change *= 2;

    const maxSize = TileSizeDefault        * 2;

    // Allow all multiples of step (STEP_AMOUNT) plus the minimum cell size, so it fits neatly with the screen when fully zoomed out
    let newSize;
    if (ignoreLimits) {
        newSize = Math.max(minTileSizeBasedOnResolutionVertical, Math.min(maxSize * 2, currentSize + change));
    } else {
        let candidate = currentSize + change;
        if (currentSize === minTileSizeBasedOnResolution && candidate > currentSize) {
            candidate = Math.ceil(minTileSizeBasedOnResolution / step) * step;
        }
        let stepped = Math.round(candidate / step) * step;
        stepped = Math.min(maxSize, stepped);
        if (stepped < minTileSizeBasedOnResolution) {
            newSize = minTileSizeBasedOnResolution;
        } else {
            newSize = stepped;
        }
    }

    newSize = Math.floor(newSize);

    // If nothing changes, bail out
    if (newSize === currentSize) return;

    root.classList.add('zooming');
    clearTimeout(zoomingTimeoutId);
    zoomingTimeoutId = setTimeout(() => {
        root.classList.remove('zooming');
    }, 100);

    /* Zoom is a transform on the world, so the layout is untouched. The camera
     * keeps the world point under the mouse/gesture fixed, or uses the viewport
     * centre when there is no pointer. */
    setState('TileSizeCurrent', newSize);
    if (targetX !== null && targetY !== null) {
        setCameraZoom(newSize / TileSizeDefault, targetX, targetY);
    } else {
        setCameraZoom(newSize / TileSizeDefault);
    }

    if (TileSizeCurrent        / TileSizeDefault        >= 2) {
        root.classList.add('apply-pixelate');
    } else {
        root.classList.remove('apply-pixelate');
    }

    document.dispatchEvent(new CustomEvent('OnCameraZoomChanged'));
}



function resetCellSize(targetSize = null) {
    const root = document.documentElement;
    const newSize = targetSize || Math.floor(TileSizeDefault);

    root.classList.add('zooming');
    clearTimeout(zoomingTimeoutId);
    zoomingTimeoutId = setTimeout(() => {
        root.classList.remove('zooming');
    }, 100);

    // Apply the new zoom around the viewport centre
    setState('TileSizeCurrent', newSize);
    setCameraZoom(newSize / TileSizeDefault);

    if (TileSizeCurrent / TileSizeDefault >= 2) {
        root.classList.add('apply-pixelate');
    } else {
        root.classList.remove('apply-pixelate');
    }

    document.dispatchEvent(new CustomEvent('OnCameraZoomChanged'));
}


document.addEventListener('OnBaseDataLoaded', function() {
    adjustCellSize(0, false);
}, { once: true });


document.addEventListener('OnRequestCameraZoomChange', function (event) {
    resetCellSize(Number(event.detail.newTileSize));
});