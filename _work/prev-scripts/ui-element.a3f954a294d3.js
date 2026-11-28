import {PinnedUIElements} from './state.db96310d5d48.js';
import {isTouchDevice} from './input-device.8992f38ec72a.js';
import {UIBehaviorDrag} from './ui-behavior-drag.abb8c2819c2c.js';
import {interact} from './thirdparty-interact.1f84182bae9b.js';
import {UIBehaviorResize} from './ui-behavior-resize.a0935f9ed8b8.js';
import {UIBehaviorPin} from './ui-behavior-pin.408e09d3bd95.js';
import {UIBehaviorMinimize} from './ui-behavior-minimize.47b5cd7b5418.js';
import {UIBehaviorLocate} from './ui-behavior-locate.0782372fd87a.js';
import {Buffs, Resources, Traits, PrefabBuildings, TooltipEnrichments} from './_game-data.edf2159c5424.js';
import {t} from './i18n.8124385e0815.js';


// Caution: ui elements use right-aligned positioning
export class UIElement {
    constructor(options = {}) {
        this.id = options.id || this.generateId();
        this.rootClass = options.rootClass || null;
        this.contentClass = options.contentClass || null;
        this.width = Math.min(options.width || 400, window.innerWidth);
        this.minWidth = Math.min(options.minWidth || 150, window.innerWidth);
        this.minHeight = Math.min(options.minHeight || 150, window.innerHeight);
        this.fullscreen = options.fullscreen || false;
        this.zIndex = options.zIndex || 1;
        this.scrollTop = options.scrollTop || 0;
        this.scrollLeft = options.scrollLeft || 0;
        this.doNotCenter = options.doNotCenter || false; //used for undocked tooltips that should remain where they are created even after calculating auto height from content

        // Store whether height was explicitly provided
        this.hasExplicitHeight = options.height !== undefined;
        this.explicitHeight = this.hasExplicitHeight ? Math.min(options.height, window.innerHeight) : null;

        // Initialize height and position
        this.height = window.UISizeManager.getInitialHeight(this);
        [this.x, this.y] = window.UIPositionManager.getInitialPosition(this, options);

        // Behavior flags
        this.isDraggable = options.draggable !== false; // default true
        this.isResizable = options.resizable !== false; // default true
        this.isMinimizable = options.minimizable !== false; // default true
        this.isPinnable = options.pinnable !== false; // default true
        this.isClosable = options.closable !== false; // default true
        this.isLocatable = options.locatable !== false; // default false
        this.showResizeHandles = options.resizeHandles === true;

        // State
        this.isMinimized = false;
        this.isPinned = false;
        this.isDragging = false;
        this.isResizing = false;

        this.contentState = options.contentState || {}; // Used to restore the state of the UIElement when recreating a pinned element on load
        this.snappedToEdge = options.snappedToEdge || {
            left: false,
            right: false,
            top: false,
            bottom: false,
            xPercentage: 0,
            yPercentage: 0,
        }

        // DOM elements
        this.element = null;
        this.titleBar = null;
        this.contentArea = null;

        // Behaviors
        this.behaviors = new Map();
        if (this.isDraggable) this.behaviors.set('drag', new UIBehaviorDrag(this));
        if (this.isResizable) this.behaviors.set('resize', new UIBehaviorResize(this));
        if (this.isMinimizable) this.behaviors.set('minimize', new UIBehaviorMinimize(this));
        if (this.isPinnable) this.behaviors.set('pin', new UIBehaviorPin(this));
        if (this.isLocatable) this.behaviors.set('locate', new UIBehaviorLocate(this));

        // Components within this element
        this.components = [];

        this.createDOM();
        this.setupBehaviors();

        // Register with global registry
        window.UIElementRegistry.register(this);

        this.updateContentHeight = () => {
            this.contentArea.style.setProperty('--content-height', '0');
            this.contentArea.style.setProperty('--content-height', this.contentArea.scrollHeight + 'px');
        };

        // Automatic height in the next frame
        // and also after all images are loaded (which might take a while, depending on the networking speed)
        const handleHeightAndScroll = () => {
            if (!this.hasExplicitHeight)
                window.UISizeManager.updateHeightFromContent(this);
            this.contentArea.scrollTop = this.scrollTop;
            this.contentArea.scrollLeft = this.scrollLeft;
            if (this.contentArea.scrollTop === 0 && !this.isPinned)
                this.contentArea.dataset.scrollableIndicator = (this.contentArea.scrollHeight > this.contentArea.clientHeight + 50).toString();
            this.updateContentHeight();
        };
        queueMicrotask(handleHeightAndScroll);
        this.contentArea.addEventListener('load', handleHeightAndScroll, true);
        // Listen for details/summary toggle events, which don't change the DOM but do change the content height
        this.contentArea.addEventListener('toggle', this.updateContentHeight, true);
        // Hide indicator if user has scrolled down. Keep the stored position in
        // sync so later load events (images inside the content) do not restore
        // the position the element was created with and jump back to the top.
        this.contentArea.addEventListener('scroll', () => {
            this.scrollTop = this.contentArea.scrollTop;
            this.scrollLeft = this.contentArea.scrollLeft;
            if (this.contentArea.scrollTop > 0)
                this.contentArea.dataset.scrollableIndicator = "false";
        });
        this.focus();
    }


    generateId() {
        return `ui-element-${Date.now()}-${Math.random().toString(36).slice(2, 11)}`;
    }


    createDOM() {
        // Create main container
        this.element = document.createElement('div');
        this.element.className = 'ui-element';
        this.element.style.right = this.x + 'px';
        this.element.style.top = this.y + 'px';
        this.element.style.width = (!this.fullscreen) ? this.width + 'px' : '100vw';
        this.element.style.zIndex = this.zIndex;
        this.element.dataset.uiElementId = this.id;

        if (this.rootClass) {
            const classes = this.rootClass.split(" ");
            this.element.classList.add(...classes);
        }

        // Set height strategy
        window.UISizeManager.setHeightStrategy(this);

        // Create title bar
        this.titleBar = document.createElement('div');
        this.titleBar.className = 'ui-element-titlebar';

        // Create title text
        this.titleText = document.createElement('span');
        this.titleText.className = 'ui-element-title';
        this.titleText.textContent = this.getTitle();
        this.titleBar.appendChild(this.titleText);

        // Create control buttons container
        this.controlsContainer = document.createElement('div');
        this.controlsContainer.className = 'ui-element-controls';

        // Create control buttons (no listeners, yet, as to not mix things all over the place)
        if (this.isLocatable)
            this.locateButton = this.createDOMButton('locate', t('ui.element.locateTooltip'), '<svg xmlns="http://www.w3.org/2000/svg" height="20px" viewBox="0 -960 960 960" width="20px" fill="#ffffff"><path d="m195-144-51-51 117-117h-69v-72h192v192h-72v-69L195-144Zm570 0L648-261v69h-72v-192h192v72h-69l117 117-51 51ZM192-576v-72h69L144-765l51-51 117 117v-69h72v192H192Zm384 0v-192h72v69l117-117 51 51-117 117h69v72H576Zm-96.21 168Q450-408 429-429.21t-21-51Q408-510 429.21-531t51-21Q510-552 531-530.79t21 51Q552-450 530.79-429t-51 21Z"/></svg>');
        if (this.isPinnable)
            this.pinButton = this.createDOMButton('pin', t('ui.element.pinTooltip'), '<svg xmlns="http://www.w3.org/2000/svg" height="20px" viewBox="0 -960 960 960" width="20px" fill="#ffffff"><path d="m624-480 96 96v72H516v228l-36 36-36-36v-228H240v-72l96-96v-264h-48v-72h384v72h-48v264Zm-282 96h276l-66-66v-294H408v294l-66 66Zm138 0Z"/></svg>');
        if (this.isMinimizable)
            this.minimizeButton = this.createDOMButton('minimize', '', '<svg xmlns="http://www.w3.org/2000/svg" height="20px" viewBox="0 -960 960 960" width="20px" fill="#ffffff"><path d="M288-144v-72h384v72H288Z"/></svg>');
        if (this.isClosable)
            this.closeButton = this.createDOMButton('close', '', '<svg xmlns="http://www.w3.org/2000/svg" height="20px" viewBox="0 -960 960 960" width="20px" fill="#ffffff"><path d="m291-240-51-51 189-189-189-189 51-51 189 189 189-189 51 51-189 189 189 189-51 51-189-189-189 189Z"/></svg>');

        this.titleBar.appendChild(this.controlsContainer);
        this.element.appendChild(this.titleBar);

        // Create content area
        this.contentArea = document.createElement('div');
        this.contentArea.className = 'ui-element-content';
        this.element.appendChild(this.contentArea);
        if (this.contentClass) {
            const classes = this.contentClass.split(" ");
            this.contentArea.classList.add(...classes);
        }

        if (this.isResizable && this.showResizeHandles) {
            this.resizeHandleLeft = document.createElement('div');
            this.resizeHandleLeft.className = 'ui-element-resize-handle ui-element-resize-handle-left';
            this.element.appendChild(this.resizeHandleLeft);

            this.resizeHandleRight = document.createElement('div');
            this.resizeHandleRight.className = 'ui-element-resize-handle ui-element-resize-handle-right';
            this.element.appendChild(this.resizeHandleRight);
        }
        requestAnimationFrame(() => {
            this.contentArea.scrollTop = this.scrollTop;
            this.contentArea.scrollLeft = this.scrollLeft;
        });

        // Set up event listeners
        this.setupEventListeners();
    }

    createDOMButton(name, tooltip, svg) {
        const button = document.createElement('button');
        button.className = `ui-element-${name}-btn ui-element-btn`;
        button.innerHTML = svg;
        if (tooltip && tooltip !== '')
            button.dataset.tooltip = tooltip;
        this.controlsContainer.appendChild(button);
        return button;
    }

    setupEventListeners() {
        // buttons
        if (this.closeButton)
            this.closeButton.addEventListener('click', () => this.close());
        if (this.minimizeButton)
            this.minimizeButton.addEventListener('click', () => this.behaviors.get('minimize').toggleMinimize());
        if (this.pinButton)
            this.pinButton.addEventListener('click', () => this.behaviors.get('pin').togglePin());
        if (this.locateButton)
            this.locateButton.addEventListener('click', () => this.onLocate());


        // Focus handling
        this.element.addEventListener('mousedown', () => this.focus());

        // Keyboard
        this.keydownHandler = (event) => {
            if (event.key !== 'Escape') return;
            const isFocused = document.activeElement === this.element || this.element.contains(document.activeElement);
            if (!isFocused) return;

            this.requestClose();
        };

        document.addEventListener('keydown', this.keydownHandler);

        if (isTouchDevice())
            this.setupCustomTouchScrolling();
    }


    // interact.js requires touch-action: none via CSS. It really does. So we need to recreate the scrolling.
    setupCustomTouchScrolling() {
        const el = this.element.querySelector('.ui-element-content');
        el.style.touchAction = 'none';

        let velocity = 0;
        let animationId = null;
        let lastY = 0;
        let lastTime = 0;
        let maxScroll = 0;

        // Only recalculate bounds when needed
        const updateBounds = () => {
            maxScroll = Math.max(0, el.scrollHeight - el.clientHeight);
        };
        updateBounds();

        el.addEventListener('touchstart', e => {
            if (animationId) cancelAnimationFrame(animationId);
            animationId = null;
            lastY = e.touches[0].clientY;
            velocity = 0;
            lastTime = performance.now();
            updateBounds();
        }, { passive: false });

        el.addEventListener('touchmove', e => {
            if (this.isPinned)
                return;

            const touch = e.touches[0];
            const deltaY = lastY - touch.clientY;
            const now = performance.now();
            const timeDelta = now - lastTime;

            // Explicitly allow scrolling to 0
            const newScrollTop = el.scrollTop + deltaY;
            el.scrollTop = Math.max(0, Math.min(newScrollTop, maxScroll));

            if (timeDelta > 0) velocity = deltaY / timeDelta;
            lastY = touch.clientY;
            lastTime = now;

            e.preventDefault();
            e.stopPropagation();
        }, { passive: false });

        el.addEventListener('touchend', () => {
            const momentumScroll = () => {
                if (Math.abs(velocity) < 0.01)
                    return animationId = null;

                const scrollDelta = velocity * 16;
                el.scrollTop = Math.max(0, Math.min(el.scrollTop + scrollDelta, maxScroll));
                velocity *= Math.abs(velocity) > 0.5 ? 0.98 : 0.85;
                animationId = requestAnimationFrame(momentumScroll);
            };

            if (Math.abs(velocity) > 0.1) momentumScroll();
        }, { passive: false });

        el.addEventListener('touchcancel', () => {
            if (animationId) cancelAnimationFrame(animationId);
            animationId = null;
            velocity = 0;
        }, { passive: false });
    }

    setupBehaviors() {
        let interactInstance = interact(`[data-ui-element-id="${this.id}"]`);
        this.behaviors.forEach(behavior => behavior.initialize(interactInstance));
    }

    // === LIFECYCLE METHODS ===

    requestClose() {
        if (!this.isClosable) return;
        if (this.isPinned) return;
        this.close();
    }

    close() {
        if (this.isPinned)
            return;
        this.onBeforeClose();
        this.destroy();
        const allElements = Array.from(window.UIElementRegistry.getAllElements());
        // Find the last non-pinned element
        for (let i = allElements.length - 1; i >= 0; i--) {
            if (!allElements[i].isPinned) {
                allElements[i].focus();
                break;
            }
        }
    }

    focus() {
        const maxZ = Math.max(...Array.from(window.UIElementRegistry.getAllElements()).map(el => el.zIndex));
        this.zIndex = maxZ + 1;
        this.element.style.zIndex = this.zIndex;
        this.element.tabIndex = -1;
        queueMicrotask(() => {
            this.element.focus();
        });
        this.onFocus();
    }

    destroy() {
        this.onBeforeDestroy();

        this.destroyComponents();

        if (this.element && this.element.parentNode) {
            this.element.parentNode.removeChild(this.element);
        }

        // Clean up document wide event listeners
        if (this.keydownHandler) {
            document.removeEventListener('keydown', this.keydownHandler);
            this.keydownHandler = null;
        }

        window.UIElementRegistry.unregister(this);
        document.dispatchEvent(new CustomEvent('OnUIElementDestroyed', {
            detail: {id: this.id, type: this.constructor.name}
        }));
        this.onDestroy();
    }

    // === UTILITY METHODS ===

    getTitle() {
        return this.constructor.name;
    }

    setTitle(title) {
        if (title !== this.titleText.innerHTML)
            this.titleText.innerHTML = title;
    }

    // Preserve the exact scroll position when replacing the content
    replaceContent(text, heading = null) {
        const scrollTop = this.contentArea.scrollTop;
        const scrollLeft = this.contentArea.scrollLeft;

        // normalize whitespace, linebreaks, quotes, and slashes ("value" vs 'value' | <br> vs. <br/>)
        const normalize = (str) => str.replace(/['"\/\s]/g, '');
        if (normalize(this.contentArea.innerHTML) !== normalize(text)) {
            this.contentArea.innerHTML = text;
            if (heading) {
                this.titleText.innerHTML = heading;
            }
        }

        this.contentArea.scrollTop = scrollTop;
        this.contentArea.scrollLeft = scrollLeft;

        setTimeout(() => {
            this.contentArea.scrollTop = scrollTop;
            this.contentArea.scrollLeft = scrollLeft;
            this.contentArea.style.setProperty('--content-height', this.contentArea.scrollHeight + 'px');
        }, 10);
    }

    // === OVERRIDE POINTS ===

    onFocus() {}
    onMinimizeToggle(isMinimized) {}
    onPinToggle(isPinned) {}
    onLocate() {}
    onHeightChange(newHeight) {} // New callback for height changes
    onBeforeClose() {}
    onBeforeDestroy() {}
    onDestroy() {}



    // === COMPONENTS ===
    registerComponent(component) {
        this.components.push(component);
        return component;
    }

    mountComponent(ComponentClass, container, options = {}) {
        const component = new ComponentClass(options);
        component.mount(container);
        this.registerComponent(component);
        return component;
    }

    destroyComponents() {
        this.components.forEach(component => component.destroy());
        this.components = [];
    }
}

// === UTILITY FUNCTIONS ===

document.addEventListener('contextmenu', (event) => {
    if (isTouchDevice())
        return;

    /* Capture the button everywhere so the browser context menu never opens,
     * but only a right click on a window closes it. A person token has its own
     * right-click action and stops the event before it gets here. */
    event.preventDefault();

    if (event.target.closest?.('.person-assignment-token'))
        return;

    const clickedElement = event.target.closest?.('.ui-element');
    if (!clickedElement)
        return;

    const elements = Array.from(window.UIElementRegistry?.getAllElements() ?? []);
    elements.find(element => element.element === clickedElement)?.requestClose();
});

export function createUIElement(ElementClass, options = {}, container = document.getElementById('ui-layer')) {
    const type = ElementClass.name;
    if (window.UIElementRegistry.singletonTypes.has(type)) {
        const existing = window.UIElementRegistry.elements.get(type);
        if (existing && existing.size > 0) {
            const existingElement = Array.from(existing)[0];
            if (existingElement.isMinimized)
                existingElement.behaviors.get('minimize').toggleMinimize();
            console.warn(`Only one instance of ${type} is allowed. Returning existing instance.`);
            return existingElement;
        }
    }

    const element = new ElementClass(options);
    container.appendChild(element.element);
    return element;
}

export function restorePinnedUIElements(ElementClass, callback = null) {
    if (!ElementClass || typeof ElementClass !== 'function'){
        console.error(ElementClass + ' is not a valid function.');
        return;
    }

    for (const [elementId, pinnedData] of Object.entries(PinnedUIElements)) {
        if (ElementClass.name !== pinnedData.className)
            continue;

        // Create new instance with restored position and size
        const restoredElement = createUIElement(ElementClass, {
            id: pinnedData.id,
            x: pinnedData.x,
            y: pinnedData.y,
            width: pinnedData.width,
            height: (pinnedData.height) ?? undefined,
            scrollTop: pinnedData.scrollTop,
            scrollLeft: pinnedData.scrollLeft,
            draggable: pinnedData.draggable !== false, //default to true
            resizable: pinnedData.resizable !== false, //default to true
            minimizable: pinnedData.minimizable !== false, //default to true
            pinnable: pinnedData.pinnable !== false, //default to true
            closable: pinnedData.closable !== false, //default to true
            contentState: pinnedData.contentState,
            snappedToEdge: pinnedData.snappedToEdge,
        });

        window.UIPositionManager.restorePosition(restoredElement);

        // Always set it to pinned state
        if (!restoredElement.isPinned)
            restoredElement.behaviors.get('pin').togglePin(true);

        // Restore minimized state
        if (!restoredElement.isMinimized && pinnedData.isMinimized)
            restoredElement.behaviors.get('minimize').toggleMinimize();

        if (callback && restoredElement) {
            callback(restoredElement, pinnedData.contentState);
        }
    }
}


export function setSingletonUIElement(typeName) {
    window.UIElementRegistry.setSingletonType(typeName);
}

export function getUIElementsOfType(typeName) {
    return window.UIElementRegistry.getElementsOfType(typeName);
}

export function getAllUIElements() {
    return window.UIElementRegistry.getAllElements();
}



export function enrichContentWithTooltips(htmlString, except = null) {
    const parser = new DOMParser();
    const doc = parser.parseFromString(htmlString, 'text/html');

    // Create a lookup map from names to descriptions
    const tooltipMap = new Map();

    function addToMap(source, sourceType) {
        for (const key in source) {
            if (source[key]?.name && source[key]?.description) {
                const item = {
                    id: key,
                    description: source[key].description,
                    sourceType: sourceType,
                    sourceData: source[key]
                };
                tooltipMap.set(source[key].name, item);
                for (const alias of source[key].aliases || [])
                    tooltipMap.set(alias, item);
            }
        }
    }

    addToMap(Buffs, 'buff');
    addToMap(Resources, 'resource');
    addToMap(Traits, 'trait');
    addToMap(PrefabBuildings, 'building');
    addToMap(TooltipEnrichments, 'enrichment');

    // Sort keys by length to prevent partial/substring matching
    const sortedNames = [...tooltipMap.keys()].sort((a, b) => b.length - a.length);
    const nameRegex = new RegExp(
        `(?<!\\w)(${sortedNames.map(n => n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})(?!\\w)`,
        'gi'
    );

    function processTextNode(node) {
        if (node.parentElement?.closest('[data-tooltip-title]'))
            return;

        const original = node.nodeValue;
        if (!nameRegex.test(original))
            return;

        const replaced = original.replace(nameRegex, (match) => {
            if (match.toLowerCase() === except?.toLowerCase())
                return match;
            const key = [...tooltipMap.keys()].find(k => k.toLowerCase() === match.toLowerCase());
            const itemInfo = tooltipMap.get(key);
            if (!itemInfo)
                return match;

            let attributes = `data-tooltip-title="${key}"`;
            // Add source-specific attributes
            switch (itemInfo.sourceType) {
                case 'building':
                    if (!node.parentNode.getAttribute('data-tooltip-keys'))
                        attributes += ` data-tooltip="${itemInfo.description}"`;
                    break;
                case 'buff':
                    attributes += ` data-tooltip="${itemInfo.description}"`;
                    break;
                case 'resource':
                    attributes += ` data-tooltip-keys="@resource" data-prefab-id="${itemInfo.id}"`;
                    break;
                case 'trait':
                    attributes += ` data-tooltip="${itemInfo.description}"`;
                    break;
                case 'enrichment':
                    attributes += ` data-tooltip="${itemInfo.description}"`;
                    break;
            }

            return `<span ${attributes}>${match}</span>`;
        });

        // Replace text node with HTML fragment
        const wrapper = document.createElement('span');
        wrapper.innerHTML = replaced;
        const frag = document.createDocumentFragment();
        [...wrapper.childNodes].forEach(n => frag.appendChild(n));
        node.parentNode.replaceChild(frag, node);
    }

    function walk(node) {
        if (node.nodeType === Node.ELEMENT_NODE) {
            if (
                node.id === 'mission-skill-details' ||
                node.classList.contains('parchment') ||
                node.closest('.parchment') ||
                node.nodeName === 'SCRIPT' ||
                node.nodeName === 'STYLE'  ||
                node.closest('.small-heading')
            ) {
                return; // Skip this node and its children
            }

            [...node.childNodes].forEach(walk);
        } else if (node.nodeType === Node.TEXT_NODE) {
            processTextNode(node);
        }
    }

    walk(doc.body);
    return doc.body.innerHTML;
}

