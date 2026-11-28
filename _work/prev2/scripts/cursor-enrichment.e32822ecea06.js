/*
 * A small, game-agnostic cursor enrichment layer.
 *
 * It owns the overlay next to the pointer. Providers register themselves and
 * answer with HTML for the current context; they know what the content means,
 * this module only knows where to put it.
 *
 * The generic drag events come from input-drag-and-drop.js:
 *   OnCursorDragStart, OnCursorDragMove, OnCursorDragEnd,
 *   OnCursorDropzoneEnter, OnCursorDropzoneLeave
 */

const providers = [];
let panelElement = null;

let pointerX = 0;
let pointerY = 0;
let dragElement = null;
let dropzoneElement = null;

let renderedContextKey = null;
let panelSignature = '';

export function registerCursorEnrichmentProvider(provider) {
    if (!provider || typeof provider.id !== 'string' || typeof provider.render !== 'function') {
        console.error('Invalid cursor enrichment provider:', provider);
        return;
    }

    const existingIndex = providers.findIndex(entry => entry.id === provider.id);
    if (existingIndex === -1)
        providers.push(provider);
    else
        providers[existingIndex] = provider;

    providers.sort((a, b) => (b.priority ?? 0) - (a.priority ?? 0));
    renderedContextKey = null;
    render();
}

function getContext() {
    if (dragElement)
        return {mode: 'drag', element: dragElement, dropzone: dropzoneElement, x: pointerX, y: pointerY};
    return null;
}

function contextKey(context) {
    if (!context)
        return '';
    const prefabId = context.element?.dataset?.prefabId ?? '';
    const dropzoneCoords = context.dropzone?.dataset?.coords ?? '';
    const dropzoneId = context.dropzone?.dataset?.dropZoneId ?? '';
    let key = `${context.mode}:${prefabId}:${dropzoneCoords}:${dropzoneId}`;
    for (const provider of providers) {
        if (!provider.contextKey)
            continue;
        try {
            key += `:${provider.contextKey(context) ?? ''}`;
        } catch (error) {
            console.error(`Cursor enrichment context key "${provider.id}" failed:`, error);
        }
    }
    return key;
}

function ensureElements() {
    if (!panelElement) {
        panelElement = document.createElement('div');
        panelElement.id = 'cursor-enrichment';
        panelElement.className = 'cursor-enrichment';
        panelElement.setAttribute('aria-hidden', 'true');
        document.body.appendChild(panelElement);
    }
}

function render() {
    const context = getContext();
    if (!context) {
        renderedContextKey = null;
        hidePanel();
        return;
    }

    ensureElements();

    const nextContextKey = contextKey(context);
    if (nextContextKey === renderedContextKey) {
        positionPanel();
        return;
    }
    renderedContextKey = nextContextKey;

    const panelParts = [];

    for (const provider of providers) {
        let result = null;
        try {
            result = provider.render(context);
        } catch (error) {
            console.error(`Cursor enrichment provider "${provider.id}" failed:`, error);
            continue;
        }
        if (result?.html)
            panelParts.push(result.html);
    }

    updatePanel(panelParts.join(''));
}

function updatePanel(html) {
    if (!html) {
        hidePanel();
        return;
    }

    if (html !== panelSignature) {
        panelElement.innerHTML = html;
        panelSignature = html;
    }
    panelElement.classList.add('visible');
    positionPanel();
}

function hidePanel() {
    panelSignature = '';
    if (!panelElement)
        return;
    panelElement.classList.remove('visible');
}

function positionPanel() {
    if (!panelElement || !panelElement.classList.contains('visible'))
        return;

    const offset = 12;
    const margin = 8;
    const rect = panelElement.getBoundingClientRect();

    let left = pointerX - rect.width / 2;
    left = Math.min(Math.max(margin, left), window.innerWidth - margin - rect.width);

    let top = pointerY - rect.height - offset; /* standardmäßig oben floaten */
    if (top < margin)
        top = pointerY + offset; /* nur wenn es oben nicht passt, nach unten floaten */

    top = Math.max(margin, Math.min(top, window.innerHeight - margin - rect.height));

    panelElement.style.left = `${left}px`;
    panelElement.style.top = `${top}px`;
}

document.addEventListener('pointerdown', event => {
    pointerX = event.clientX;
    pointerY = event.clientY;
});

document.addEventListener('pointermove', event => {
    pointerX = event.clientX;
    pointerY = event.clientY;
    render();
});

document.addEventListener('OnCursorDragStart', event => {
    dragElement = event.detail?.element ?? null;
    dropzoneElement = null;
    document.body.classList.add('cursor-enrichment-dragging');
    if (event.detail?.event) {
        pointerX = event.detail.event.clientX ?? pointerX;
        pointerY = event.detail.event.clientY ?? pointerY;
    }
    renderedContextKey = null;
    render();
});

document.addEventListener('OnCursorDragMove', event => {
    const moveEvent = event.detail?.event;
    if (moveEvent) {
        pointerX = moveEvent.clientX ?? pointerX;
        pointerY = moveEvent.clientY ?? pointerY;
    }
    render();
});

document.addEventListener('OnCursorDragEnd', () => {
    dragElement = null;
    dropzoneElement = null;
    document.body.classList.remove('cursor-enrichment-dragging');
    renderedContextKey = null;
    render();
});

document.addEventListener('OnCursorDropzoneEnter', event => {
    dropzoneElement = event.detail?.dropzoneElement ?? null;
    renderedContextKey = null;
    render();
});

document.addEventListener('OnCursorDropzoneLeave', event => {
    if (dropzoneElement === event.detail?.dropzoneElement)
        dropzoneElement = null;
    renderedContextKey = null;
    render();
});

