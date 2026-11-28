import {UIElement, createUIElement, setSingletonUIElement, restorePinnedUIElements} from './ui-element.a3f954a294d3.js';
import {GameResetCount, Persons, SelectedRulerPortrait, setState} from './state.db96310d5d48.js';
import {createImage} from './ui-html.deb034b8b25e.js';
import {PrefabPersons} from './_game-data.edf2159c5424.js';
import {t} from './i18n.8124385e0815.js';


class UiElementOptionsCustomization extends UIElement {
    constructor(options = {}) {
        super({
            width: 900,
            height: 750,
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

        setSingletonUIElement('UiElementOptionsCustomization');
        this.setupContent();
    }

    setupContent() {
        this.contentArea.innerHTML = createRulerSelection();
        queueMicrotask(() => {
            loadCurrentRulerSelection('ruler-0');
            syncRulerPortraitHighlight();
            this.contentArea.querySelector('.selectable-images-grid')
                .addEventListener('change', () => {
                    syncRulerPortraitHighlight();
                    updateRulerNamePlaceholderFromSelection();
                });
            document.getElementById('btn-customize-ruler-submit').addEventListener('click', () => {
                if (saveCurrentRulerSelection('ruler-0')){
                    this.close();
                }
            });
        });

        this.element.addEventListener('keydown', (event) => {
            if (!this.isClosable) return;
            if (this.isMinimized) return;

            const isFocused = document.activeElement === this.element || this.element.contains(document.activeElement);
            if (!isFocused) return;

            if (event.key === 'Enter') {
                if (saveCurrentRulerSelection('ruler-0')){
                    if (!this.isPinned)
                        this.close();
                }
            }
        });
    }

    getTitle() {
        return t('ui.options.customize.title');
    }
}




document.addEventListener('OnUIElementBtn', (event) => {
    if (event.detail.target.id === 'btn-customize-ruler' || event.detail.target.closest('#btn-customize-ruler'))
        createUIElement(UiElementOptionsCustomization, {id: 'ui-element-options-customization'});
});

document.addEventListener('OnCreatedNewGame', function (event) {
    if (GameResetCount > 0 || event.detail.isReset)
        return;
    createUIElement(UiElementOptionsCustomization, {id: 'ui-element-options-customization'});
});

// Restore pinned UI elements of this class on initialization
document.addEventListener('OnGameStartLate', function() {
    restorePinnedUIElements(UiElementOptionsCustomization);
}, { once: true });


function createRulerSelection () {
    let html = '<small>' + t('ui.general.canChangeAnytime') + '</small>';
    const rulerPortraits = [
        'portraits/webp/ruler-1.webp', 'portraits/webp/ruler-2.webp', 'portraits/webp/ruler-3.webp',
        'portraits/webp/ruler-4.webp', 'portraits/webp/ruler-5.webp', 'portraits/webp/ruler-6.webp',
        'portraits/webp/ruler-7.webp', 'portraits/webp/ruler-8.webp', 'portraits/webp/ruler-9.webp',
        'portraits/webp/ruler-10.webp', 'portraits/webp/ruler-11.webp', 'portraits/webp/ruler-12.webp'
    ];
    const rulerDefaultNames = [
        'Reginald', 'Nyasha', 'Erik',
        'Elena', 'Baldric', 'Alex',
        'Riven', 'Osric', 'Richard',
        'Ingrid', 'Kofi', 'Morgana'
    ]

    html += '<div class="selectable-images-grid">';
    rulerPortraits.forEach((portrait, index) => {
        html += `
            <label class="ruler-portrait" for="ruler-${index + 1}">
                <input type="radio" name="ruler" id="ruler-${index + 1}" value="${portrait}" data-default-name="${rulerDefaultNames[index]}">
                ${createImage(portrait, "customize-ruler-selection", "")}
            </label>
        `;
    });
    html += '</div>';
    html += '<input type="text" id="input-ruler-name" name="name" maxlength="64" autocomplete="off">';
    html += '<p><small>' + t('ui.options.customize.nameNotice') + '</small></p>';
    html += `
    <div id="customize-ruler-title">
        <label for="king">
            <input type="radio" id="king" name="title" value="king" />
            ${t('ui.general.king')}
        </label>
        <label for="queen">
            <input type="radio" id="queen" name="title" value="queen" />
            ${t('ui.general.queen')}
        </label>
        <label for="sovereign">
            <input type="radio" id="sovereign" name="title" value="sovereign"/>
            ${t('ui.general.sovereign')}
        </label>
    </div>
    `;
    html += `<button id="btn-customize-ruler-submit" class="push-button"><span>${t('ui.options.customize.continue')}</span></button>`;
    return html;
}

function syncRulerPortraitHighlight() {
    const grid = document.querySelector('.selectable-images-grid');
    if (!grid) return;
    for (const label of grid.querySelectorAll('.ruler-portrait'))
        label.classList.toggle('is-selected', label.querySelector('input').checked);
}

function updateRulerNamePlaceholderFromSelection() {
    const checkedInput = document.querySelector('input[name="ruler"]:checked');
    const nameInput = document.getElementById('input-ruler-name');
    if (checkedInput && nameInput)
        nameInput.placeholder = checkedInput.dataset.defaultName;
}

function loadCurrentRulerSelection(rulerId) {
    const ruler = Persons[rulerId];
    if (!ruler) {
        console.error(`Ruler with ID '${rulerId}' not found.`);
        return;
    }

    const imageInput = document.querySelector(`input[name="ruler"][value="${ruler.imageName}"]`);
    if (imageInput) {
        imageInput.checked = true;
    } else {
        console.warn(`No radio input found for image '${ruler.imageName}'.`);
    }

    // Set the title (=profession)
    const rulerProfession = ruler.profession.toLowerCase();
    const titleInput = document.querySelector(`input[name="title"][value="${rulerProfession}"]`);
    if (titleInput) {
        titleInput.checked = true;
    } else {
        console.warn(`No radio input found for profession '${ruler.profession}'.`);
    }

    // Update the name placeholder
    const nameInput = document.getElementById('input-ruler-name');
    if (nameInput) {
        nameInput.placeholder = ruler.name;
    } else {
        console.warn(`Name input field not found.`);
    }
}


function saveCurrentRulerSelection(rulerId) {
    const selectedRulerInput = document.querySelector('input[name="ruler"]:checked');
    const selectedRuler = selectedRulerInput ? selectedRulerInput.value : null;

    const rulerNameInput = document.getElementById('input-ruler-name');
    const rulerName = rulerNameInput ? rulerNameInput.value.trim() || rulerNameInput.placeholder : null;

    const selectedTitleInput = document.querySelector('input[name="title"]:checked');
    const selectedTitle = selectedTitleInput ? selectedTitleInput.value : null;

    // Validate the selections (should not be possible since we loaded the current ruler first, but it is user input...)
    if (!selectedRuler) {
        console.error("No ruler image selected.");
        alert(t('ui.options.customize.selectImage'));
        return;
    }
    if (!selectedTitle) {
        console.error("No ruler title selected.");
        alert(t('ui.options.customize.selectTitle'));
        return;
    }

    Persons[rulerId].name = rulerName;
    Persons[rulerId].imageName = selectedRuler;
    Persons[rulerId].profession = selectedTitle.charAt(0).toUpperCase() + selectedTitle.slice(1);

    PrefabPersons[rulerId].imageName = selectedRuler;
    setState('SelectedRulerPortrait', selectedRuler);

    const event = new CustomEvent('OnRulerCustomization', { detail: { prefabId: rulerId } });
    document.dispatchEvent(event);
    return true;
}