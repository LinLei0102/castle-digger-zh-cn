/* Device capabilities of the browser this game runs in.
 *
 * Not game state: nothing here is saved, reset or loaded. The detection happens
 * while this module is evaluated, so every importer gets the right value no
 * matter where it sits in the import order of _initialize.js.
 */

let touchDetected = window.matchMedia('(pointer: coarse) and (hover: none)').matches;

/* Hybrid devices (touchscreen laptops, tablets with a mouse) report as non-touch.
 * The first real touch permanently switches the game to touch behaviour. */
document.addEventListener('touchstart', () => {
    touchDetected = true;
}, {once: true, passive: true});


export function isTouchDevice() {
    return touchDetected;
}

/* Apple platforms use their own modifier symbols.
 * The platform, not the input device, decides this: an iPad with a keyboard still shows ⌘. */
export function isApplePlatform() {
    const platform = navigator.userAgentData?.platform || navigator.platform || '';
    return /mac|iphone|ipad|ipod/i.test(platform);
}

/* Bit of an appendage here, but not worth its own script:
 * disable context menus on touch devices;
 * they get in the way and are not helpful at all in a game */
document.addEventListener("contextmenu", function (event) {
    if (isTouchDevice()) {
        event.preventDefault();
        event.stopPropagation();
        return false;
    }
});