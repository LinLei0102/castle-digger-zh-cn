import {CastleIdentifier, GameOptions, Language, TileSizeCurrent, setState} from './state.db96310d5d48.js';
import {LOCALES} from './_game-data.edf2159c5424.js';
import {save} from './state-save.7e4ccc8e1045.js';
import {getCoverage, t} from './i18n.a04ffa4ca42e.js';
import {UIElement, createUIElement, setSingletonUIElement, restorePinnedUIElements} from './ui-element.f1830a9ffb6a.js';


class UiElementOptions extends UIElement {
    constructor(options = {}) {
        super({
            width: 800,
            minWidth: 150,
            minHeight: 75,
            draggable: true,
            resizable: true,
            minimizable: true,
            pinnable: true,
            closable: true,
            locatable: false,
            ...options
        });

        setSingletonUIElement('UiElementOptions');
        this.setupContent();

        this.isDraggingSlider = false;
        this._setupZoomSlider();
    }

    setupContent() {
        const currentLanguage = LOCALES[Language] ? Language : 'en';
        const languageOptions = Object.entries(LOCALES)
            .map(([localeId, locale]) => {
                const percent = getCoverage(localeId).percent;
                const label = t('ui.options.languageWithCoverage', {language: locale.name ?? localeId, percent});
                return `<option value="${localeId}" ${localeId === currentLanguage ? 'selected' : ''}>${label}</option>`;
            })
            .join('');
        const coverage = getCoverage();

        this.contentArea.innerHTML = `
            <div class="two-column">
                <div>
                    <fieldset>
                        <legend>${t('ui.options.global')}</legend>
                        <label for="game-option-language">${t('ui.options.language')}</label>
                        <select id="game-option-language" name="game-option-language" data-tooltip="${t('ui.options.languageCoverage', coverage)}">${languageOptions}</select>
                        <br/>
                        <br/>
                        <input type="range" min="0" max="1000" value="${GameOptions.optionGlobalTooltipDelay ? GameOptions.optionGlobalTooltipDelay : 300}" step="10" id="game-option-global-tooltip-delay" name="game-option-global-tooltip-delay"/>
                        <label for="game-option-global-tooltip-delay" data-tooltip="${t('ui.options.tooltipDelay.tooltip')}">${t('ui.options.tooltipDelay.label')} <span id="game-option-global-tooltip-delay-value">${GameOptions.optionGlobalTooltipDelay ? GameOptions.optionGlobalTooltipDelay : 300}</span>ms</label>
                        <br/>
                        <br/>
                        <div id="game-option-global-zoom-wrapper">
                            <input type="range" min="32" max="512" value="${TileSizeCurrent ? TileSizeCurrent : 256}" step="32" id="game-option-global-zoom" name="game-option-global-zoom"/>
                            <label for="game-option-global-zoom" data-tooltip="${t('ui.options.tileSize.tooltip')}">${t('ui.options.tileSize.label')} <span id="game-option-global-zoom-value">${TileSizeCurrent ? TileSizeCurrent : 256}</span>px</label>
                            <button class="range-button" id="game-option-global-zoom-smaller">-</button>
                            <button class="range-button" id="game-option-global-zoom-bigger">+</button>
                        </div>
                    </fieldset>
                    <fieldset style="text-align: left;">
                        <legend>${t('ui.options.autoPause.title')}</legend>
                        <input data-tooltip="${t('ui.options.autoPause.idleNeed.tooltip')}" type="checkbox" id="game-option-auto-pause-idle-and-need" name="game-option-auto-pause-idle-and-need" ${GameOptions.optionAutoPauseIdleAndNeed !== undefined ? (GameOptions.optionAutoPauseIdleAndNeed ? 'checked' : '') : 'checked'}/>
                        <label data-tooltip="${t('ui.options.autoPause.idleNeed.tooltip')}" for="game-option-auto-pause-idle-and-need">${t('ui.options.autoPause.idleNeed.label')}</label>
                        <br/>
                        <input data-tooltip="${t('ui.options.autoPause.idleNothing.tooltip')}" type="checkbox" id="game-option-auto-pause-idle-and-nobody-working" name="game-option-auto-pause-idle-and-nobody-working" ${GameOptions.optionAutoPauseIdleAndNobodyWorking !== undefined ? (GameOptions.optionAutoPauseIdleAndNobodyWorking ? 'checked' : '') : 'checked'}/>
                        <label data-tooltip="${t('ui.options.autoPause.idleNothing.tooltip')}" for="game-option-auto-pause-idle-and-nobody-working">${t('ui.options.autoPause.idleNothing.label')}</label>
                    </fieldset>
                    <fieldset style="text-align: left;">
                        <legend>${t('ui.options.technical.title')}</legend>
                        <input data-tooltip="${t('ui.options.technical.castleKey.tooltip')}" type="checkbox" id="game-option-technical-show-castle-key-in-url" name="game-option-technical-show-castle-key-in-url" ${GameOptions.optionShowCastleKeyInUrl !== false ? 'checked' : ''}/>
                        <label data-tooltip="${t('ui.options.technical.castleKey.tooltip')}" for="game-option-technical-show-castle-key-in-url">${t('ui.options.technical.castleKey.label')}</label>
                        <br/>
                        <input data-tooltip="${t('ui.options.technical.saveSecurity.tooltip')}" type="checkbox" id="game-option-technical-failed-save-restarting-enabled" name="game-option-technical-failed-save-restarting-enabled" ${GameOptions.optionFailedSaveRestartingEnabled !== false ? 'checked' : ''}/>
                        <label data-tooltip="${t('ui.options.technical.saveSecurity.tooltip')}" for="game-option-technical-failed-save-restarting-enabled">${t('ui.options.technical.saveSecurity.label')}</label>
                        <br/>
                        <input data-tooltip="${t('ui.options.technical.crashReports.tooltip')}" type="checkbox" id="game-option-technical-error-reporting-enabled" name="game-option-technical-error-reporting-enabled" ${GameOptions.optionErrorReportingEnabled !== false ? 'checked' : ''}/>
                        <label data-tooltip="${t('ui.options.technical.crashReports.tooltip')}" for="game-option-technical-error-reporting-enabled">${t('ui.options.technical.crashReports.label')}</label>
                        <br/>
                        <input data-tooltip="${t('ui.options.technical.discord.tooltip')}" type="checkbox" id="game-option-technical-discord-integration-enabled" name="game-option-technical-discord-integration-enabled" ${GameOptions.optionDiscordIntegrationEnabled !== false ? 'checked' : ''}/>
                        <label data-tooltip="${t('ui.options.technical.discord.tooltip')}" for="game-option-technical-discord-integration-enabled">${t('ui.options.technical.discord.label')}</label>
                    </fieldset>
                </div>
                <div>
                    <button id="btn-customize-ruler" class="push-button"><span>${t('ui.options.changeRuler')}</span></button>
                    <button id="btn-export-import" class="push-button"><span>${t('ui.options.exportImport')}</span></button>
                    <button id="btn-mods" class="push-button" data-tooltip="${t('ui.options.mods.tooltip')}"><span>${t('ui.general.mods')}</span></button>
                    <fieldset>
                        <legend>${t('ui.options.castleKey.title')}</legend>
                        <input type="text" id="castle-id-for-players" name="castle-id-for-players" value="ERROR" readonly>
                    </fieldset>
                    <a id="discord-link" href="https://discord.gg/CxV8ftGfBZ" target="_blank" rel="noopener">${t('ui.options.discordLink')}</a>
                    <a id="enable-fps-link" href="javascript:void(0)">${t('ui.options.showFps')}</a>
                </div>
            </div>
            <br/>
            ${t('ui.options.footer')}
        `;

        this.contentArea.addEventListener('click', (event) => {
            const btn = event.target.tagName === 'button' || event.target.closest('button');
            if (btn)
                document.dispatchEvent(new CustomEvent('OnUIElementBtn', {detail: {target: btn}}));

            if (event.target.closest('#enable-fps-link'))
                ToggleFPS();

            if (event.target.id === 'game-option-global-zoom-smaller' && TileSizeCurrent - 32 >= 32)
                document.dispatchEvent(new CustomEvent('OnRequestCameraZoomChange', {detail: {newTileSize: TileSizeCurrent - 32}}));

            if (event.target.id === 'game-option-global-zoom-bigger' && TileSizeCurrent + 32 <= 512)
                document.dispatchEvent(new CustomEvent('OnRequestCameraZoomChange', {detail: {newTileSize: TileSizeCurrent + 32}}));
        });

        this.contentArea.addEventListener('input', (event) => {
            if (event.target.id === 'game-option-global-tooltip-delay') {
                const slider = document.querySelector('#game-option-global-tooltip-delay');
                const valueLabel = document.querySelector('#game-option-global-tooltip-delay-value');
                valueLabel.textContent = slider.value;
            }

            if (event.target.id === 'game-option-global-zoom') {
                const slider = document.querySelector('#game-option-global-zoom');
                const valueLabel = document.querySelector('#game-option-global-zoom-value');
                valueLabel.textContent = slider.value;
                document.dispatchEvent(new CustomEvent('OnRequestCameraZoomChange', {detail: {newTileSize: slider.value}}));
            }
        });

        // Handle checkbox changes
        this.contentArea.addEventListener('change', (event) => {
            if (event.target.id === 'game-option-global-tooltip-delay') {
                GameOptions.optionGlobalTooltipDelay = event.target.value;
                document.dispatchEvent(new CustomEvent('OnGameOptionChanged', {detail: {id: event.target.id}}));
            }
            if (event.target.id === 'game-option-auto-pause-idle-and-need') {
                GameOptions.optionAutoPauseIdleAndNeed = !!event.target.checked;
                document.dispatchEvent(new CustomEvent('OnGameOptionChanged', {detail: {id: event.target.id}}));
            }
            if (event.target.id === 'game-option-auto-pause-idle-and-nobody-working') {
                GameOptions.optionAutoPauseIdleAndNobodyWorking = !!event.target.checked;
                document.dispatchEvent(new CustomEvent('OnGameOptionChanged', {detail: {id: event.target.id}}));
            }
            if (event.target.id === 'game-option-technical-show-castle-key-in-url') {
                GameOptions.optionShowCastleKeyInUrl = !!event.target.checked;
                document.dispatchEvent(new CustomEvent('OnGameOptionChanged', {detail: {id: event.target.id}}));
            }
            if (event.target.id === 'game-option-technical-failed-save-restarting-enabled') {
                GameOptions.optionFailedSaveRestartingEnabled = !!event.target.checked;
                document.dispatchEvent(new CustomEvent('OnGameOptionChanged', {detail: {id: event.target.id}}));
            }
            if (event.target.id === 'game-option-technical-error-reporting-enabled') {
                GameOptions.optionErrorReportingEnabled = !!event.target.checked;
                document.dispatchEvent(new CustomEvent('OnGameOptionChanged', {detail: {id: event.target.id}}));
            }
            if (event.target.id === 'game-option-technical-discord-integration-enabled') {
                GameOptions.optionDiscordIntegrationEnabled = !!event.target.checked;
                document.dispatchEvent(new CustomEvent('OnGameOptionChanged', {detail: {id: event.target.id}}));
            }
            if (event.target.id === 'game-option-language') {
                setState('Language', event.target.value);
                document.dispatchEvent(new CustomEvent('OnGameOptionChanged', {detail: {id: event.target.id}}));
                save(true).finally(() => location.reload());
            }
        });
    }

    _setupZoomSlider() {
        const zoomSlider = this.contentArea.querySelector('#game-option-global-zoom');
        if (!zoomSlider)
            return;

        zoomSlider.addEventListener('pointerdown', () => this.isDraggingSlider = true);
        zoomSlider.addEventListener('pointerup', () => this.isDraggingSlider = false);
        zoomSlider.addEventListener('pointercancel', () => this.isDraggingSlider = false);

        document.addEventListener('OnCameraZoomChanged', () => {
            if (this.isDraggingSlider)
                return;

            const valueLabel = this.contentArea.querySelector('#game-option-global-zoom-value');
            valueLabel.textContent = TileSizeCurrent;
            zoomSlider.value = TileSizeCurrent;
        });
    }

    getTitle() {
        return t('ui.options.title');
    }
}


function setupCastleIdField() {
    const castleIdForPlayers = document.getElementById('castle-id-for-players');
    castleIdForPlayers.value = t('ui.options.castleKey.show');
    castleIdForPlayers.addEventListener('click', function() {
        this.value = CastleIdentifier;
    });
}

document.addEventListener('OnGameStart', () => {
    document.getElementById('bottomscreen-btn-options').addEventListener('click', () => {
        createUIElement(UiElementOptions, {id: 'ui-element-options'});
        setupCastleIdField();
    });
}, {once: true});


// Restore pinned UI elements of this class on initialization
document.addEventListener('OnGameStartLate', function() {
    restorePinnedUIElements(UiElementOptions, setupCastleIdField);
}, { once: true });
