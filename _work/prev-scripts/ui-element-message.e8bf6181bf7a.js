import {UIElement, createUIElement, enrichContentWithTooltips} from './ui-element.a3f954a294d3.js';
import {shortcutKeysHtml} from './input-hints.139fda7e2897.js';
import {requestTooltipUndocking} from './tooltips.3e23ebb1c378.js';
import {t} from './i18n.8124385e0815.js';

class UIElementMessage extends UIElement {
    constructor(options = {}) {
        super({
            width: (options.contentClass.includes('wide-message')) ? Math.max(1200, window.innerWidth * 0.7) : 550,
            minWidth: 300,
            minHeight: 150,
            draggable: true,
            resizable: true,
            minimizable: true,
            pinnable: false,
            closable: true,
            locatable: false,
            ...options
        });

        this.message = options.message;
        this._checkForUndock = this._checkForUndock.bind(this);
        this.setupContent();
    }

    setupContent() {
        if (this.message.heading)
            this.setTitle(this.message.heading);

        this.contentArea.innerHTML = `
           ${enrichContentWithTooltips(this.message.content)}
           <button class="push-button btn-accept-msg" data-tooltip="${t('ui.message.acceptHotkey', {hotkey: shortcutKeysHtml('confirm')})}"><span>${this.message.closeButtonText}</span></button>
           ${(this.message.additionalButton === 'refuse-visitor-button') ? `<button class="push-button btn-refuse-visitor"><span>${t('ui.message.turnAway')}</span></button>` : ''}
        `;

        this.contentArea.addEventListener('click', (event) => {
            const btn = event.target.tagName === 'button' || event.target.closest('button');
            if (btn) {
                document.dispatchEvent(new CustomEvent('OnUIElementBtn', {detail: {target: btn}}));
                if (btn.classList.contains('btn-accept-msg'))
                    window.MessageQueue.acceptMessage(this.message);
                this.close();
            }
        });
        this.contentArea.addEventListener('click', this._checkForUndock);

        this.element.addEventListener('keydown', (event) => {
            if (!this.isClosable) return;
            if (this.isPinned) return;
            if (this.isMinimized) return;

            const isFocused = document.activeElement === this.element || this.element.contains(document.activeElement);
            if (!isFocused) return;

            if (event.key === 'Enter') {
                window.MessageQueue.acceptMessage(this.message);
                this.close();
            }
        });
    }

    _checkForUndock(event) {
        if (event.target.closest('button, a, summary, input, select, textarea'))
            return;
        // Enriched words already have their own global click handler.
        if (event.target.closest('[data-tooltip-title]'))
            return;
        const target = event.target.closest('[data-tooltip-keys], [data-tooltip]');
        if (!target || !this.contentArea.contains(target))
            return;
        requestTooltipUndocking(target, event.clientX, event.clientY);
    }

    getTitle() {
        return t('ui.message.title');
    }

    onDestroy() {
        this.contentArea.removeEventListener('click', this._checkForUndock);
        // message window destroyed/closed, but not accepted (message is still in the message list and no callback was called)
        window.MessageQueue.popupClosed(this.message.id);
    }
}


export function createMessagePopup(message) {
    createUIElement(UIElementMessage, {
        message: message,
        contentClass: message.additionalClass || 'message-popup',
        id: 'message-popup-' + message.id,
    });
}


