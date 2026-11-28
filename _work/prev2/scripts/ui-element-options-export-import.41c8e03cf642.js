import {UIElement, createUIElement, setSingletonUIElement, restorePinnedUIElements} from './ui-element.f1830a9ffb6a.js';
import {exportGameToFile} from './state-save.7e4ccc8e1045.js';
import {importFromFile} from './state-load.588dc059514c.js';
import {t} from './i18n.a04ffa4ca42e.js';


class UiElementOptionsExportImport extends UIElement {
    constructor(options = {}) {
        super({
            width: 600,
            minWidth: 400,
            minHeight: 150,
            draggable: true,
            resizable: true,
            minimizable: true,
            pinnable: true,
            closable: true,
            locatable: false,
            ...options
        });

        setSingletonUIElement('UiElementOptionsExportImport');
        this.setupContent();
    }

    setupContent() {
        this.contentArea.innerHTML = `
            <fieldset>
                <legend>${t('ui.options.export.legend')}</legend>
                <p>${t('ui.options.export.body')}</p>
                <button class="push-button" id="btn-export-file">
                    <span>${t('ui.options.export.button')}</span>
                </button>
            </fieldset>
            <fieldset>
                <legend>${t('ui.options.import.legend')}</legend>
                <p>${t('ui.options.import.body')}</p>
                <p id="import-file-warning"><strong>${t('ui.options.import.warning')}</strong></p>
                <p>${t('ui.options.import.backup')}</p>
                <div class="file-input-wrapper">
                    <button class="push-button" id="btn-import-file" data-tooltip="${t('ui.options.import.buttonTooltip')}">
                        <span>${t('ui.options.import.button')}</span>
                    </button>
                    <button id="import-file-overwrite-shield" class="button-shield" data-tooltip="${t('ui.options.import.sealTooltip')}">${t('ui.options.import.seal')}</button>
                    <input type="file" class="invisible" id="input-import-file" accept=".json">
                </div>
            </fieldset>
        `;

        this.contentArea.addEventListener('click', (event) => {
            if (event.target.id === 'import-file-overwrite-shield' || event.target.closest('#import-file-overwrite-shield')) {
                document.getElementById('import-file-overwrite-shield').remove();
                document.getElementById('import-file-warning').style.color = '#bd4242';

            }
            if (event.target.id === 'btn-export-file' || event.target.closest('#btn-export-file')) {
                exportGameToFile();
            }
            if (event.target.id === 'btn-import-file' || event.target.closest('#btn-import-file')) {
                document.getElementById('input-import-file').click();
            }
        });

        this.contentArea.addEventListener('change', (event) => {
            if (event.target.id === 'input-import-file') {
                importFromFile(event.target.files[0]);
                event.target.value = '';
            }
        });
    }

    getTitle() {
        return t('ui.general.exportImport');
    }
}


document.addEventListener('OnUIElementBtn', (event) => {
    if (event.detail.target.id === 'btn-export-import' || event.detail.target.closest('#btn-export-import'))
        createUIElement(UiElementOptionsExportImport, {id: 'ui-element-export-import'});
});

// Restore pinned UI elements of this class on initialization
document.addEventListener('OnGameStartLate', function() {
    restorePinnedUIElements(UiElementOptionsExportImport);
}, { once: true });

