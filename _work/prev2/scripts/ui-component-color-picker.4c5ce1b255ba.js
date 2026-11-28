import { UIComponent } from './ui-component.569fb224d1b4.js';
import {t} from './i18n.a04ffa4ca42e.js';

export class UIColorPicker extends UIComponent {
    constructor(options = {}) {
        super(options);
        this.colors = options.colors || [
            { color: '#191919', label: t('ui.component.colorPicker.colors.deepAshBlack') },
            { color: '#3a3a3a', label: t('ui.component.colorPicker.colors.charredStone') },
            { color: '#7c7c7c', label: t('ui.component.colorPicker.colors.smoke') },
            { color: '#e4e4e4', label: t('ui.component.colorPicker.colors.ashenWhite') },
            { color: '#f1eadb', label: t('ui.component.colorPicker.colors.parchment') },

            { color: '#e4c16b', label: t('ui.component.colorPicker.colors.goldenDust') },
            { color: '#e19d47', label: t('ui.component.colorPicker.colors.amber') },
            { color: '#d4804f', label: t('ui.component.colorPicker.colors.firedClay') },
            { color: '#c18d6b', label: t('ui.component.colorPicker.colors.sandstone') },
            { color: '#bf8a5e', label: t('ui.component.colorPicker.colors.loam') },
            { color: '#b8945e', label: t('ui.component.colorPicker.colors.tarnishedBronze') },
            { color: '#c9b69c', label: t('ui.component.colorPicker.colors.boneAsh') },

            { color: '#b69985', label: t('ui.component.colorPicker.colors.wornLeather') },
            { color: '#a68b7a', label: t('ui.component.colorPicker.colors.oldTimber') },
            { color: '#99856b', label: t('ui.component.colorPicker.colors.dirtyDirt') },
            { color: '#a69973', label: t('ui.component.colorPicker.colors.dryHay') },
            { color: '#96855a', label: t('ui.component.colorPicker.colors.soggyHay') },

            { color: '#8a9e4f', label: t('ui.component.colorPicker.colors.cucumber') },
            { color: '#8c9973', label: t('ui.component.colorPicker.colors.lichenGrowth') },
            { color: '#8b9a6f', label: t('ui.component.colorPicker.colors.caveFern') },
            { color: '#9db67f', label: t('ui.component.colorPicker.colors.olive') },
            { color: '#5f9e4f', label: t('ui.component.colorPicker.colors.greenFlame') },

            { color: '#7a9985', label: t('ui.component.colorPicker.colors.moldyMint') },
            { color: '#6b8c7a', label: t('ui.component.colorPicker.colors.viridianGreen') },
            { color: '#4d9e7a', label: t('ui.component.colorPicker.colors.jade') },
            { color: '#5a9a86', label: t('ui.component.colorPicker.colors.polishedPine') },
            { color: '#5f8e8d', label: t('ui.component.colorPicker.colors.dampDungeon') },
            { color: '#6f8b8b', label: t('ui.component.colorPicker.colors.sadness') },

            { color: '#8c998c', label: t('ui.component.colorPicker.colors.limestoneDust') },
            { color: '#7a9999', label: t('ui.component.colorPicker.colors.oldGrumpy') },
            { color: '#4b8196', label: t('ui.component.colorPicker.colors.dungeonBlue') },
            { color: '#6b8599', label: t('ui.component.colorPicker.colors.rustySteel') },
            { color: '#6b7a8c', label: t('ui.component.colorPicker.colors.forgottenBanner') },
            { color: '#4f6b9e', label: t('ui.component.colorPicker.colors.kashmirBlue') },
            { color: '#7a8c99', label: t('ui.component.colorPicker.colors.regentGray') },

            { color: '#6b5c99', label: t('ui.component.colorPicker.colors.veinstoneViolet') },
            { color: '#7a6b99', label: t('ui.component.colorPicker.colors.dusklightPurple') },
            { color: '#8c7a99', label: t('ui.component.colorPicker.colors.fadedAmethyst') },

            { color: '#9e4f8c', label: t('ui.component.colorPicker.colors.mistyPurple') },
            { color: '#b67f9d', label: t('ui.component.colorPicker.colors.bouquet') },
            { color: '#a66b8c', label: t('ui.component.colorPicker.colors.pinkPearl') },
            { color: '#b6738c', label: t('ui.component.colorPicker.colors.rosestone') },
            { color: '#c69b9c', label: t('ui.component.colorPicker.colors.blushLinen') },

            { color: '#9a5e6b', label: t('ui.component.colorPicker.colors.candlebrick') },
            { color: '#8c6b6b', label: t('ui.component.colorPicker.colors.oldTimber') },

            { color: '#42b2bd', label: t('ui.component.colorPicker.colors.castleBeacon') },
            { color: '#a23535', label: t('ui.component.colorPicker.colors.burnScar') },
            { color: '#b14a3b', label: t('ui.component.colorPicker.colors.ironOxide') },
            { color: '#50a0fa', label: t('ui.component.colorPicker.colors.memoryOfAClearSky') },
            { color: '#c57dd7', label: t('ui.component.colorPicker.colors.lavender') },
            { color: '#79ab10', label: t('ui.component.colorPicker.colors.pickles') },

            { color: '#d28b3c', label: t('ui.component.colorPicker.colors.hotCrystal') },
            { color: '#4f6fd1', label: t('ui.component.colorPicker.colors.fadedCobalt') },
            { color: '#6a4a8c', label: t('ui.component.colorPicker.colors.arcaneViolet') }
        ];


        this.selectedColor = options.selectedColor || this.colors[0];
        this.onChange = options.onChange || (() => {});
        this.legend = options.legend || t('ui.component.colorPicker.legend');
        this.showFieldset = options.showFieldset !== false; // default true
        this.showCustomPicker = options.showCustomPicker !== false; // default true
    }

    createDOM() {
        const container = document.createElement('div');
        container.className = 'ui-color-picker';

        const html = this.showFieldset
            ? `<fieldset>
                   <legend>${this.legend}</legend>
                   ${this.showCustomPicker ? '<div class="ui-color-picker-custom" data-tooltip-is-trivial="true" data-tooltip="' + t('ui.component.colorPicker.custom') + '"></div>' : ''}
                   <div class="ui-color-picker-grid"></div>
               </fieldset>`
            : `${this.showCustomPicker ? '<div class="ui-color-picker-custom" data-tooltip-is-trivial="true" data-tooltip="' + t('ui.component.colorPicker.custom') + '"></div>' : ''}
               <div class="ui-color-picker-grid"></div>`;

        container.innerHTML = html;

        const grid = container.querySelector('.ui-color-picker-grid');

        this.colors.forEach(entry => {
            const color = typeof entry === 'string' ? entry : entry.color;
            const label = typeof entry === 'object' ? entry.label : null;

            const swatch = document.createElement('button');
            swatch.className = 'ui-color-swatch';
            swatch.style.backgroundColor = color;
            swatch.dataset.color = color;

            if (label) {
                swatch.dataset.tooltip = label;
                swatch.dataset.tooltipIsTrivial = "true";
                swatch.setAttribute('aria-label', label);
            }

            // Mark as selected if it matches the initial selectedColor
            if (color === this.selectedColor) {
                swatch.classList.add('selected');
            }

            this.addEventListener(swatch, 'click', () => {
                this.selectColor(color);
            });

            grid.appendChild(swatch);
        });

        if (this.showCustomPicker) {
            const customContainer = container.querySelector('.ui-color-picker-custom');
            customContainer.innerHTML = `
                <input type="color" class="ui-color-picker-custom-input" value="${this.selectedColor}">
            `;

            const customInput = customContainer.querySelector('.ui-color-picker-custom-input');
            this.addEventListener(customInput, 'input', (e) => {
                this.selectColor(e.target.value);
            });
        }

        return container;
    }

    selectColor(color) {
        this.selectedColor = color;

        const swatches = this.element.querySelectorAll('.ui-color-swatch');
        swatches.forEach(swatch => {
            if (swatch.dataset.color === color) {
                swatch.classList.add('selected');
            } else {
                swatch.classList.remove('selected');
            }
        });

        if (this.showCustomPicker) {
            const customInput = this.element.querySelector('.ui-color-picker-custom-input');
            if (customInput && customInput.value !== color) {
                customInput.value = color;
            }
        }

        this.onChange(color);
    }

    getSelectedColor() {
        return this.selectedColor;
    }
}