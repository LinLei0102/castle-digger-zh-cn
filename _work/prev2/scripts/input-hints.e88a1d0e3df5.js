import {isApplePlatform, isTouchDevice} from './input-device.8992f38ec72a.js';
import {t} from './i18n.a04ffa4ca42e.js';

/* The registry drives both the displayed hints and the key matching for the
 * handlers that opt in via eventMatchesShortcut() or hasPrimaryModifier(). */


/* Resolved at render time, so a language change is visible without reloading. */
function keyLabels() {
    return isApplePlatform()
        ? {Mod: '⌘', Shift: '⇧', Alt: '⌥', Enter: '↵', Escape: '⎋', Tab: '⇥', Space: t('ui.shortcut.key.space'), 'Left click': t('ui.shortcut.key.leftClick'), 'Right click': t('ui.shortcut.key.rightClick')}
        : {Mod: 'Ctrl', Shift: 'Shift', Alt: 'Alt', Enter: 'Enter', Escape: 'Escape', Tab: 'Tab', Space: t('ui.shortcut.key.space'), 'Left click': t('ui.shortcut.key.leftClick'), 'Right click': t('ui.shortcut.key.rightClick')};
}


/* Labels and help actions are getters so that they resolve t() at render time. */
export const Shortcuts = {
    pause: {
        keys: ['P'],
        get label() { return t('ui.shortcut.pause.label'); },
        get helpAction() { return t('ui.shortcut.pause.helpAction'); }
    },
    roster: {
        keys: ['F'],
        get label() { return t('ui.shortcut.roster.label'); },
        get helpAction() { return t('ui.shortcut.roster.helpAction'); }
    },
    help: {
        keys: ['H', 'Tab'],
        join: ' / ',
        get label() { return t('ui.shortcut.help.label'); },
        get helpAction() { return t('ui.shortcut.help.helpAction'); }
    },
    gatehouse: {
        keys: ['1'],
        get label() { return t('ui.shortcut.gatehouse.label'); },
        get helpAction() { return t('ui.shortcut.gatehouse.helpAction'); }
    },
    camp: {
        keys: ['2'],
        get label() { return t('ui.shortcut.camp.label'); },
        get helpAction() { return t('ui.shortcut.camp.helpAction'); }
    },
    archive: {
        keys: ['3'],
        get label() { return t('ui.shortcut.archive.label'); },
        get helpAction() { return t('ui.shortcut.archive.helpAction'); }
    },
    assign: {
        keys: ['Right click'],
        get label() { return t('ui.shortcut.assign.label'); },
        helpParts: [{key: 'Right click'}],
        get helpAction() { return t('ui.shortcut.assign.helpAction'); }
    },
    assignSlot: {
        keys: ['Left click'],
        get label() { return t('ui.shortcut.assignSlot.label'); },
        get helpAction() { return t('ui.shortcut.assignSlot.helpAction'); }
    },
    unassign: {
        keys: ['Right click'],
        get label() { return t('ui.shortcut.unassign.label'); },
        get helpAction() { return t('ui.shortcut.unassign.helpAction'); }
    },
    presetAppend: {
        keys: ['Mod', 'Left click'],
        join: ' + ',
        get label() { return t('ui.shortcut.presetAppend.label'); }
    },
    sortSum: {
        keys: ['Mod', 'Left click'],
        get label() { return t('ui.shortcut.sortSum.label'); }
    },
    confirm: {
        keys: ['Enter'],
        get label() { return t('ui.shortcut.confirm.label'); },
        get helpAction() { return t('ui.shortcut.confirm.helpAction'); }
    },
    close: {
        keys: ['Escape'],
        get label() { return t('ui.shortcut.close.label'); },
        get helpAction() { return t('ui.shortcut.close.helpAction'); }
    },
    closePointer: {
        keys: [],
        helpParts: [{key: 'Right click'}],
        get helpAction() { return t('ui.shortcut.closePointer.helpAction'); }
    },
    dice: {
        keys: ['Space'],
        get label() { return t('ui.shortcut.dice.label'); },
        get helpAction() { return t('ui.shortcut.dice.helpAction'); }
    },
    undock: {
        keys: ['Shift', 'Left click'],
        join: ' / ',
        get label() { return t('ui.shortcut.undock.label'); },
        get helpAction() { return t('ui.shortcut.undock.helpAction'); }
    },
    zoom: {
        keys: ['Mod'],
        join: ' + ',
        get label() { return t('ui.shortcut.zoom.label'); }
    },
    resetZoom: {
        keys: ['Mod', '0'],
        join: ' + ',
        get label() { return t('ui.shortcut.resetZoom.label'); }
    },
};

const HINTS = {
    assign: {shortcut: 'assign', get label() { return t('ui.shortcut.assign.label'); }, order: 20},
    assignSlot: {shortcut: 'assignSlot', get label() { return t('ui.shortcut.assignSlot.label'); }, order: 20},
    unassign: {shortcut: 'unassign', get label() { return t('ui.shortcut.unassign.label'); }, order: 20},
    presetAppend: {shortcut: 'presetAppend', get label() { return t('ui.shortcut.presetAppend.label'); }, order: 30},
    sortSum: {shortcut: 'sortSum', get label() { return t('ui.shortcut.sortSum.label'); }, order: 30},
    undock: {shortcut: 'undock', get label() { return t('ui.shortcut.undock.label'); }, order: 100},
};


function escapeHtml(value) {
    return String(value).replace(/[&<>"']/g, character => ({
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#39;'
    })[character]);
}

function normalizeEventKey(key) {
    if (key === ' ')
        return 'space';
    return String(key).toLowerCase();
}

export function keyLabel(key) {
    return keyLabels()[key] || key;
}

export function keyHtml(key) {
    return `<kbd>${escapeHtml(keyLabel(key))}</kbd>`;
}

export function shortcutKeysHtml(id, {forHelp = false} = {}) {
    const shortcut = Shortcuts[id];
    if (!shortcut)
        return '';

    if (forHelp && shortcut.helpParts) {
        return shortcut.helpParts
            .map(part => part.key ? keyHtml(part.key) : escapeHtml(part.text))
            .join(shortcut.join || ' + ');
    }

    return shortcut.keys.map(keyHtml).join(shortcut.join || ' + ');
}

export function shortcutTableRowsHtml() {
    return Object.entries(Shortcuts)
        .filter(([, shortcut]) => shortcut.helpAction)
        .map(([id, shortcut]) => `<tr><td>${shortcutKeysHtml(id, {forHelp: true})}</td><td>${escapeHtml(shortcut.helpAction)}</td></tr>`)
        .join('\n        ');
}

export function eventMatchesShortcut(event, id) {
    const shortcut = Shortcuts[id];
    if (!shortcut || !event.key)
        return false;

    const eventKey = normalizeEventKey(event.key);
    return shortcut.keys.some(key => normalizeEventKey(key) === eventKey);
}

export function hasPrimaryModifier(event) {
    return Boolean(event.ctrlKey || event.metaKey);
}

export function resolveInputHints(target, context = {}) {
    if (isTouchDevice())
        return [];

    const ids = new Set();

    if (context.hasEnrichment && !target.dataset.tooltipIsTrivial)
        ids.add('undock');
    if (context.canAssign)
        ids.add('assign');
    if (context.canFillSlot)
        ids.add('assignSlot');
    if (context.canUnassign)
        ids.add('unassign');

    for (const id of (target.dataset.inputHints || '').split(/\s+/)) {
        if (id)
            ids.add(id);
    }

    return Array.from(ids)
        .map(id => {
            if (id === 'assignSlot' && context.fillSlotName)
                return {shortcut: id, label: t('ui.shortcut.hint.assignSlot', {name: context.fillSlotName}), order: HINTS.assignSlot.order};
            return HINTS[id] || (Shortcuts[id] ? {shortcut: id, label: Shortcuts[id].label, order: 100} : null);
        })
        .filter(Boolean)
        .sort((a, b) => a.order - b.order);
}

export function renderInputHints(tooltip, hints) {
    tooltip.querySelector('.tooltip-input-hints')?.remove();
    tooltip.classList.toggle('has-input-hints', hints.length > 0);

    if (!hints.length)
        return;

    const container = document.createElement('div');
    container.className = 'tooltip-input-hints';

    hints.forEach((hint) => {
        const box = document.createElement('span');
        box.className = 'tooltip-input-hint';
        box.innerHTML = `${shortcutKeysHtml(hint.shortcut)}: ${escapeHtml(hint.label)}`;
        container.append(box);
    });

    tooltip.append(container);
}
