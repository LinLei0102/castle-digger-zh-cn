import {UIElement, createUIElement, setSingletonUIElement, restorePinnedUIElements} from './ui-element.a3f954a294d3.js';
import {t} from './i18n.8124385e0815.js';


class UiElementCredits extends UIElement {
    constructor(options = {}) {
        super({
            width: 1000,
            height: 900,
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

        setSingletonUIElement('UiElementCredits');
        this.setupContent();
    }

    setupContent() {
        const text = `
<div class="full-width-wrapper"><img class="full-width" src="/images/webp/ui-credits.webp" alt="${t('ui.credits.heroAlt')}"/></div>
<h2>${t('ui.credits.development.title')}</h2>
<p>${t('ui.credits.development.body')}</p>
<br/>
<div class="background-box" style="max-width: 400px; margin: 0 auto;">
    <div class="rainbow-link-wrap">
    <a href="https://buymeacoffee.com/castledigger" target="_blank" data-tooltip="${t('ui.credits.coffee.tooltip')}">
    <p class="rainbow-link"><span>B</span><span>u</span><span>y</span><span>&nbsp;M</span><span>e</span><span>&nbsp;a</span><span>&nbsp;C</span><span>o</span><span>f</span><span>f</span><span>e</span><span>e</span></p>
    <p href="https://buymeacoffee.com/castledigger"><img src="../images/webp/coffee.webp"/></p>
    </a>
    </div>
</div>
<br/>
<h2>${t('ui.credits.pixelArt.title')}</h2>
<p>${t('ui.credits.pixelArt.body')}</p>
<br/>
<div class="word-cloud" style="font-size: 1.5em;">
<div class="word-cloud-item-container"><a href="https://anokolisa.itch.io/" target="_blank" class="word-cloud-item">Anokolisa</a></div>
<div class="word-cloud-item-container"><a href="https://ansimuz.itch.io/" target="_blank" class="word-cloud-item">Ansimuz</a></div>
<div class="word-cloud-item-container"><a href="https://gandalfhardcore.itch.io/" target="_blank" class="word-cloud-item">GandalfHardcore</a></div>
<!--<div class="word-cloud-item-container"><a href="https://paulopala.itch.io/" target="_blank" class="word-cloud-item">Paulopala</a></div>-->
<!--<div class="word-cloud-item-container"><a href="https://pixelfranek.itch.io/" target="_blank" class="word-cloud-item">PixelFranek</a></div>-->
<div class="word-cloud-item-container"><a href="https://sanctumpixel.itch.io/" target="_blank" class="word-cloud-item">sanctumpixel</a></div>
<div class="word-cloud-item-container"><a href="https://szadiart.itch.io/" target="_blank" class="word-cloud-item">Szadi</a></div>
<div class="word-cloud-item-container"><a href="https://vectoraith.itch.io/" target="_blank" class="word-cloud-item">VectoRaith</a></div>
</div>
<br/>
<br/>
<h2>${t('ui.credits.ai.title')}</h2>
<p>${t('ui.credits.ai.body')}</p>
<br/>
<h2>${t('ui.credits.testers.title')}</h2>
<p>${t('ui.credits.testers.body')}</p>
<br/>
<h2>${t('ui.credits.feedback.title')}</h2>
<p>${t('ui.credits.feedback.body')}</p>
        `;
        this.replaceContent(text);
    }

    getTitle() {
        return t('ui.credits.title');
    }
}

document.addEventListener('OnGameStart', () => {
    document.getElementById('bottomscreen-btn-credits').addEventListener('click', () => {
        createUIElement(UiElementCredits, {id: 'ui-element-credits'});
    });
}, {once: true});

// Restore pinned UI elements of this class on initialization
document.addEventListener('OnGameStartLate', function() {
    restorePinnedUIElements(UiElementCredits);
}, { once: true });

