import {UIElement, createUIElement} from './ui-element.a3f954a294d3.js';
import {Persons} from './state.db96310d5d48.js';
import {UIColorPicker} from "./ui-component-color-picker.1159c83cec2d.js";
import {t} from './i18n.8124385e0815.js';


const DEFAULT_WIDTH = Math.min(window.innerWidth * 0.9, 400);

class UIElementPersonProfileColorPicker extends UIElement {
    constructor(options = {}) {
        super({
            width: DEFAULT_WIDTH,
            minWidth: 75,
            minHeight: 125,
            draggable: true,
            resizable: true,
            minimizable: true,
            pinnable: false,
            closable: true,
            locatable: false,
            contentClass: 'person-profile-color-picker',
            ...options
        });

        this.person = Persons[options.contentState.personId];
        this.contentState = options.contentState;


        this.setupContent();

        this.colorPicker = this.mountComponent(
            UIColorPicker,
            this.contentArea.querySelector('.person-color-picker'),
            {
                selectedColor: this.person.bgColor || '#42b2bd',
                showFieldset: false,
                onChange: (color) => {
                    this.person.bgColor = color;
                    document.dispatchEvent(new CustomEvent('OnPersonColorChange', {detail: {person: this.person, newColor: color}}));
                }
            }
        );

        window.UIPositionManager.constrainUIelement(this);
    }

    setupContent() {
        if (!this.person)
            return;

        this.setTitle(t('ui.person.colorFor', {name: this.person.name}));
        this.contentArea.innerHTML = '<div class="person-color-picker"></div>';
    }

    getTitle() {
        return t('ui.person.colorPicker');
    }
}



document.addEventListener('OnUIElementBtn', (event) => {
    const btn = event.detail.target.closest('.profile-action') || event.detail.target.closest('.profile-action');
    if (!btn)
        return;

    if (btn.classList.contains('profile-action-color-picker')) {
        createUIElement(UIElementPersonProfileColorPicker, {
            contentState: {
                personId: btn.dataset.personId
            }
        });
    }
});