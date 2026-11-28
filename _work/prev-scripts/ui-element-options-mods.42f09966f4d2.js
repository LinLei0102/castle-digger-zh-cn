import {ModUrls} from './state.db96310d5d48.js';
import {UIElement, createUIElement, setSingletonUIElement, restorePinnedUIElements} from './ui-element.a3f954a294d3.js';
import {MAX_MOD_URL_LIST_BYTES, getModUrlListSize, getModStatus, validateModUrl} from './_game-data.edf2159c5424.js';
import {t} from './i18n.8124385e0815.js';


class UiElementOptionsMods extends UIElement {
    constructor(options = {}) {
        super({
            width: 700,
            minWidth: 300,
            minHeight: 150,
            draggable: true,
            resizable: true,
            minimizable: true,
            pinnable: true,
            closable: true,
            locatable: false,
            ...options
        });

        setSingletonUIElement('UiElementOptionsMods');
        this.setupContent();
    }

    setupContent() {
        this.contentArea.innerHTML = `
            <fieldset>
                <legend>${t('ui.options.mods.legend')}</legend>
                <p>${t('ui.options.mods.intro')}</p>
                <div id="mod-list"></div>
                <p id="mod-feedback"></p>
                <div id="mod-add-row">
                    <input type="text" id="input-mod-url" placeholder="${t('ui.options.mods.placeholder')}" autocomplete="off" spellcheck="false"/>
                    <button class="push-button" id="btn-mod-add" data-tooltip="${t('ui.options.mods.addTooltip')}"><span>${t('ui.options.mods.add')}</span></button>
                </div>
                <p><small id="mod-size-display">${t('ui.options.mods.size', {used: formatByteSize(0), total: formatByteSize(MAX_MOD_URL_LIST_BYTES)})}</small></p>
            </fieldset>
            <p><small>${t('ui.options.mods.warning')}</small></p>
        `;

        this.contentArea.addEventListener('click', (event) => {
            const button = event.target.closest('.mod-row-btn, #btn-mod-add');
            if (!button)
                return;

            if (button.id === 'btn-mod-add') {
                this.addModUrlFromInput();
                return;
            }

            const index = Number(button.dataset.index);
            if (button.dataset.action === 'remove')
                this.removeModUrl(index);
            else if (button.dataset.action === 'up')
                this.moveModUrl(index, -1);
            else if (button.dataset.action === 'down')
                this.moveModUrl(index, 1);
        });

        // Editing is committed when the input loses focus or the player presses enter.
        this.contentArea.addEventListener('change', (event) => {
            if (event.target.classList.contains('mod-url-input'))
                this.editModUrl(Number(event.target.dataset.index), event.target.value);
        });

        this.contentArea.addEventListener('keydown', (event) => {
            if (event.key !== 'Enter')
                return;

            if (event.target.id === 'input-mod-url') {
                event.preventDefault();
                this.addModUrlFromInput();
            } else if (event.target.classList.contains('mod-url-input')) {
                // Committing an edit happens on blur, so simply move the focus away.
                event.target.blur();
            }
        });

        // The size display follows the input, so the limit becomes visible before anything is added.
        this.contentArea.addEventListener('input', (event) => {
            if (event.target.id === 'input-mod-url') {
                this.updateSizeDisplay(getModUrlListSize(ModUrls.concat([event.target.value])));
            } else if (event.target.classList.contains('mod-url-input')) {
                const candidateUrls = ModUrls.slice();
                candidateUrls[Number(event.target.dataset.index)] = event.target.value;
                this.updateSizeDisplay(getModUrlListSize(candidateUrls));
            }
        });

        this.renderModList();
    }

    renderModList() {
        const modList = this.contentArea.querySelector('#mod-list');
        const modUrls = ModUrls;

        modList.innerHTML = '';
        if (modUrls.length === 0) {
            const emptyHint = document.createElement('p');
            emptyHint.id = 'mod-list-empty';
            emptyHint.innerHTML = '<small>' + t('ui.options.mods.empty') + '</small>';
            modList.appendChild(emptyHint);
            this.updateSizeDisplay();
            return;
        }

        modUrls.forEach((modUrl, index) => {
            modList.appendChild(this.createModRow(modUrl, index, getModStatus(modUrl)));
        });
        this.updateSizeDisplay();
    }

    createModRow(modUrl, index, status) {
        const modRow = document.createElement('div');
        modRow.className = 'mod-row';
        modRow.dataset.index = index;
        modRow.innerHTML = `
            <input type="text" class="mod-url-input" data-index="${index}" autocomplete="off" spellcheck="false"/>
            <button class="mod-row-btn" data-action="up" data-index="${index}" data-tooltip="${t('ui.options.mods.moveUp')}"${index === 0 ? ' disabled' : ''}>&#9650;</button>
            <button class="mod-row-btn" data-action="down" data-index="${index}" data-tooltip="${t('ui.options.mods.moveDown')}"${index === ModUrls.length - 1 ? ' disabled' : ''}>&#9660;</button>
            <button class="mod-row-btn" data-action="remove" data-index="${index}" data-tooltip="${t('ui.options.mods.remove')}">&#10005;</button>
            <span class="mod-row-status"></span>
        `;
        // Assigned as a property, because a mod URL from a save game must never become markup.
        modRow.querySelector('.mod-url-input').value = modUrl;

        this.showModStatus(modRow.querySelector('.mod-row-status'), status);
        return modRow;
    }

    showModStatus(statusDisplay, status) {
        if (statusDisplay === null)
            return;

        statusDisplay.className = 'mod-row-status';
        statusDisplay.title = status?.description || '';
        if (status === undefined) {
            statusDisplay.textContent = t('ui.options.mods.reloadHint');
            return;
        }

        statusDisplay.textContent = status.message;
        statusDisplay.classList.add(status.loaded ? 'loaded' : 'failed');
    }

    updateSizeDisplay(sizeInBytes = null) {
        const usedBytes = (sizeInBytes === null) ? getModUrlListSize(ModUrls) : sizeInBytes;
        const sizeDisplay = this.contentArea.querySelector('#mod-size-display');
        if (sizeDisplay === null)
            return;

        sizeDisplay.textContent = t('ui.options.mods.size', {used: formatByteSize(usedBytes), total: formatByteSize(MAX_MOD_URL_LIST_BYTES)});
        sizeDisplay.classList.toggle('over-limit', usedBytes > MAX_MOD_URL_LIST_BYTES);
    }

    showFeedback(message, isError = false) {
        const feedback = this.contentArea.querySelector('#mod-feedback');
        if (feedback === null)
            return;

        feedback.textContent = message;
        feedback.classList.toggle('error', isError);
    }

    addModUrlFromInput() {
        const urlInput = this.contentArea.querySelector('#input-mod-url');
        const validation = validateModUrl(ModUrls, urlInput.value);

        if (!validation.ok) {
            this.showFeedback(validation.reason, true);
            return;
        }

        ModUrls.push(validation.url);
        urlInput.value = '';
        this.commitChanges(t('ui.options.mods.added'));
        urlInput.focus();
    }

    editModUrl(index, newModUrl) {
        const previousModUrl = ModUrls[index];
        const urlInput = this.contentArea.querySelector('.mod-url-input[data-index="' + index + '"]');
        if (previousModUrl === undefined || urlInput === null)
            return;

        const validation = validateModUrl(ModUrls, newModUrl, index);
        if (!validation.ok) {
            // Invalid input is never stored, so the entry falls back to its last valid value.
            urlInput.value = previousModUrl;
            this.showFeedback(validation.reason, true);
            return;
        }

        if (validation.url === previousModUrl)
            return;

        ModUrls[index] = validation.url;
        // Only the status line of this row is affected; re-rendering would steal the focus while tabbing through the list.
        const statusDisplay = this.contentArea.querySelector('.mod-row[data-index="' + index + '"] .mod-row-status');
        this.showModStatus(statusDisplay, getModStatus(validation.url));
        this.commitChanges(t('ui.options.mods.changed'), false);
    }

    moveModUrl(index, offset) {
        const targetIndex = index + offset;
        if (index < 0 || index >= ModUrls.length || targetIndex < 0 || targetIndex >= ModUrls.length)
            return;

        const modUrls = ModUrls;
        [modUrls[index], modUrls[targetIndex]] = [modUrls[targetIndex], modUrls[index]];
        this.commitChanges(t('ui.options.mods.reordered'));
    }

    removeModUrl(index) {
        if (index < 0 || index >= ModUrls.length)
            return;

        const [removedModUrl] = ModUrls.splice(index, 1);
        this.commitChanges(t('ui.options.mods.removed', {url: removedModUrl}));
    }

    commitChanges(message, rerenderModList = true) {
        document.dispatchEvent(new CustomEvent('OnModUrlsChanged', {detail: {modUrls: ModUrls}}));
        if (rerenderModList)
            this.renderModList();
        else
            this.updateSizeDisplay();
        this.showFeedback(message);
    }

    getTitle() {
        return t('ui.general.mods');
    }
}

function formatByteSize(sizeInBytes) {
    if (sizeInBytes < 1024)
        return sizeInBytes + ' B';

    const sizeInKilobytes = sizeInBytes / 1024;
    return (Number.isInteger(sizeInKilobytes) ? sizeInKilobytes : sizeInKilobytes.toFixed(1)) + ' kB';
}

document.addEventListener('OnUIElementBtn', (event) => {
    if (event.detail.target.id === 'btn-mods' || event.detail.target.closest('#btn-mods'))
        createUIElement(UiElementOptionsMods, {id: 'ui-element-options-mods'});
});

// Restore pinned UI elements of this class on initialization
document.addEventListener('OnGameStartLate', function() {
    restorePinnedUIElements(UiElementOptionsMods);
}, { once: true });
