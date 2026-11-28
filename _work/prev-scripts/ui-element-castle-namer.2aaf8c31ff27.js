import {UIElement, createUIElement, setSingletonUIElement, restorePinnedUIElements} from './ui-element.a3f954a294d3.js';
import {UIColorPicker } from './ui-component-color-picker.1159c83cec2d.js';
import {RANDOM_CASTLE_NAMES, decodeGameDataText} from './_game-data.edf2159c5424.js';
import {CastleColor, CastleName, Persons, setState} from './state.db96310d5d48.js';
import {createImage} from './ui-html.deb034b8b25e.js';
import {t} from './i18n.8124385e0815.js';


const castleNameBtn = document.getElementById('btn-open-castle-namer');

class UIElementCastleNamer extends UIElement {
    constructor(options = {}) {
        super({
            width: 1000,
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

        setSingletonUIElement('UIElementCastleNamer');
        this.setupContent();

        this.colorPicker = this.mountComponent(
            UIColorPicker,
            this.contentArea.querySelector('#castle-namer-color-picker'),
            {
                selectedColor: CastleColor,
                onChange: (color) => {
                    document.dispatchEvent(new CustomEvent('OnCastleColorChange', {detail: {selectedColor: color}}));
                }
            }
        );
    }

    setupContent() {
        this.contentArea.innerHTML = `
                <fieldset>
                    <legend>${t('ui.castle.namerLegend')}</legend>
                    <input type="text" maxlength="64" value="${(CastleName) ?? ''}" placeholder="${t('ui.castle.namerPlaceholder')}" id="input-castle-name"/>
                    <button class="push-button" id="castle-name-randomize-btn"><span>${t('ui.castle.randomize')}</span></button>
                </fieldset>
                <div id="castle-namer-color-picker"></div>
                <p>${t('ui.general.canChangeAnytime')}</p>
                <button class="push-button" id ="castle-name-close-btn"><span>${t('ui.general.close')}</span></button>
        `;

        this.contentArea.addEventListener('click', (event) => {
            const btn = event.target.tagName === 'button' || event.target.closest('button');
            if (btn?.id === 'castle-name-randomize-btn') {
                document.dispatchEvent(new CustomEvent('OnUIElementBtn', {detail: {target: btn}}));
            }
            else if (btn?.id === 'castle-name-close-btn') {
                this.close();
            }
        });

        // Handle changes
        this.contentArea.addEventListener('input', (event) => {
            if (event.target.id === 'input-castle-name') {
                document.dispatchEvent(new CustomEvent('OnCastleNameChange', {detail: {name: event.target.value}}));
            }
        });

        this.element.addEventListener('keydown', (event) => {
            if (!this.isClosable) return;
            if (this.isPinned) return;
            if (this.isMinimized) return;

            const isFocused = document.activeElement === this.element || this.element.contains(document.activeElement);
            if (!isFocused) return;

            if (event.key === 'Enter') {
                this.close();
            }
        });
    }

    getTitle() {
        return t('ui.castle.title');
    }

    onFocus() {
        if (CastleName === 'Select a name for your castle') {
            setCastleName('');
        }
    }

    onBeforeClose() {
        if (!CastleName || CastleName === '') {
            setCastleName('Select a name for your castle');
        }
    }
}

export function openCastleNamer() {
    createUIElement(UIElementCastleNamer, {id: 'ui-element-castle-namer'});
}

document.addEventListener('OnOverworldStructureUiRequested', (event) => {
    if (event.detail.ui !== 'castle-namer')
        return;
        openCastleNamer();
});

document.addEventListener('OnOverworldStructureStateChanged', (event) => {
    if (event.detail.structureId !== 'overworld-structure-flag')
        return;
    if (event.detail.stageCurrent !== event.detail.stageMax)
        return;
    if (CastleName && CastleName !== '')
        return;
    const personIds = Object.keys(Persons).filter(id =>
        Persons[id].assignment !== 'pending'
        && Persons[id].assignment !== 'removed'
        && id !== 'ruler-0'
    );
    if (!personIds[2])
        return;

    const somePerson = Persons[personIds[2]];
    const personImg = createImage(somePerson.imageName, "message-person-portrait", '');
    const address = Persons['ruler-0'].profession === 'King' ? ' ' + t('ui.general.lord') : (Persons['ruler-0'].profession === 'Lady' ? ' ' + t('ui.general.queen') : '');
    MessageQueue.addMessage(t('message.from', {name: somePerson.name}), `<figure class="person-ui-token" data-tooltip-keys="@person" data-prefab-id="${somePerson.prefabId}">${personImg}<figcaption>${somePerson.name}</figcaption></figure><br/>${t('message.castle.namer.body', {address})}`, 'OpenCastleNamer', {closeButtonText: t('message.castle.namer.close')});
});

document.addEventListener('OnGameStart', () => {
    castleNameBtn.addEventListener('click', openCastleNamer);
    setCastleName(decodeGameDataText(CastleName));
    setCastleColor(CastleColor);
}, {once: true});

function setCastleName(newName) {
    setState('CastleName', newName);
    const castleNameInput = document.getElementById('input-castle-name');
    if (castleNameInput)
        castleNameInput.value = newName;
    if (CastleName && CastleName !== '')
        castleNameBtn.classList.remove('invisible');
    document.dispatchEvent(new CustomEvent('OnCastleNameChangeFinished', {detail: {name: newName}}));
}

document.addEventListener('OnGameStartLate', function() {
    restorePinnedUIElements(UIElementCastleNamer);
}, { once: true });

document.addEventListener('OnCastleNameChange', () => {
    const castleNameInput = document.getElementById('input-castle-name');
    if (castleNameInput)
        setCastleName(castleNameInput.value);
});

function setCastleColor(color) {
    setState('CastleColor', color);
    document.dispatchEvent(new CustomEvent('OnCastleColorChangeFinished', {detail: {selectedColor: color}}));
}
document.addEventListener('OnCastleColorChange', (event) => {
    setCastleColor(event.detail.selectedColor);
});


document.addEventListener('OnUIElementBtn', (event) => {
    if (event.detail.target.id === 'castle-name-randomize-btn'){
        const randomName = decodeGameDataText(getRandomElement(RANDOM_CASTLE_NAMES));
        setCastleName(randomName);
    }
});

function getRandomElement(array) {
    return array[Math.floor(Math.random() * array.length)];
}
