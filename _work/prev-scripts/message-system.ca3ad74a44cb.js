import {createVisitorUIElement as OpenVisitorScreen} from './ui-element-visitor-trading-screen.a6d66c26fdf6.js';
import {openCastleNamer} from './ui-element-castle-namer.2aaf8c31ff27.js';
import {claimRewards} from './reward-application.0acfb690db72.js';
import {continueFromPause} from './pause.bb16a9fbefea.js';
import {createMessagePopup} from './ui-element-message.e8bf6181bf7a.js';
import {t} from './i18n.8124385e0815.js';


export class MessageQueue {
    constructor(containerId) {
        this.containerId = containerId;
        this.messages = [];
        this.uniqueKeyCounter = 0;
        this.openPopups = new Set(); // Track currently open UIElementMessages

        if (document.readyState === 'loading') {
            document.addEventListener('OnGameStart', () => this.initialize(), { once: true });
        } else {
            this.initialize();
        }
    }

    initialize() {
        try {
            this.container = document.getElementById(this.containerId);

            if (!this.container) {
                throw new Error(`Container element with id '${this.containerId}' not found`);
            }

            // Render any messages that were added before initialization
            this.messages.forEach(message => this.renderMessage(message));

        } catch (error) {
            console.error('MessageQueue initialization failed:', error);
        }
    }

    addMessage(heading, content, callbackIdentifier, options = {}) {
        try {
            if (!heading) {
                throw new Error('Message heading is required');
            }

            // Refuse any regular duplicate messages
            if (!options.manualRemovalId && (callbackIdentifier !== 'ClaimRewards' || options.rewards?.type !== 'building'))  {
                for (let i = 0; i < this.messages.length; i++) {
                    if (this.messages[i].heading === heading
                        && this.messages[i].content === content) {
                        console.log('Tried to add a message, that already exists with the exact same content. There is no valid reason to do that.');
                        return null;
                    }
                }
            }

            this.uniqueKeyCounter++;

            // if another message with the same manualRemovalId already exists, it should be replaced
            if (options.manualRemovalId)
                this.removeMessageManually(options.manualRemovalId);

            const message = {
                id: Date.now() + this.uniqueKeyCounter,
                heading,
                content,
                callbackIdentifier,
                closeButtonText: options.closeButtonText || t('ui.general.close'),
                rewards: options.rewards || [],
                manualRemovalId: options.manualRemovalId || null,
                additionalClass: options.additionalClass || null,
                additionalButton: options.additionalButton || null,
                opensUiElement: options.opensUiElement || false,
                adventureId: options.adventureId || null,
                initiallyRead: options.initiallyRead || false
            };

            this.messages.push(message);

            if (this.container) {
                this.renderMessage(message);
            }

            return message;

        } catch (error) {
            console.error('Failed to add message:', error);
            return null;
        }
    }

    async renderMessage(message) {
        try {
            const messageElement = document.createElement('div');
            messageElement.className = message.initiallyRead ? 'message' : 'message unread';
            if (message.additionalClass) {
                const classes = message.additionalClass.split(" ");
                messageElement.classList.add(...classes);
            }
            messageElement.dataset.messageId = message.id;

            // Create wrapper for icon and heading
            const contentWrapper = document.createElement('div');
            contentWrapper.className = 'content';

            // Add heading
            const headingElement = document.createElement('h3');
            headingElement.textContent = message.heading;
            contentWrapper.appendChild(headingElement);
            messageElement.appendChild(contentWrapper);
            messageElement.onclick = () => {
                this.showMessage(message);
                messageElement.classList.remove('unread');
            };

            // ornament
            const ornament = document.createElement('div');
            ornament.className = 'ornament';
            messageElement.appendChild(ornament);


            this.container.appendChild(messageElement);

            this.updateClaimAllRewardsBtn();

        } catch (error) {
            console.error('Failed to render message:', error);
        }
    }

    updateClaimAllRewardsBtn() {
        // Add small removal button to the top of the list if it gets too long
        const claimAllRewardsBtn = document.getElementById('messages-claim-all-rewards-btn');
        if (claimAllRewardsBtn)
            claimAllRewardsBtn.remove();
        const claimableCount = this.messages.filter(message => message.callbackIdentifier === 'ClaimRewards').length;
        if (claimableCount >= 3) {
            const claimAllRewardsBtn = document.createElement('div');
            const contentWrapper = document.createElement('div');
            contentWrapper.className = 'content';
            const headingElement = document.createElement('h3');
            headingElement.textContent = t('message.claimAllRewards', {count: claimableCount});
            contentWrapper.appendChild(headingElement);
            claimAllRewardsBtn.appendChild(contentWrapper);
            claimAllRewardsBtn.id = 'messages-claim-all-rewards-btn';
            claimAllRewardsBtn.className = 'message unread';
            claimAllRewardsBtn.onclick = () => {
                this.claimAllRewardMessages();
                claimAllRewardsBtn.remove();
            };
            // ornament
            const ornament = document.createElement('div');
            ornament.className = 'ornament';
            claimAllRewardsBtn.appendChild(ornament);
            this.container.appendChild(claimAllRewardsBtn);
        }
    }

    removeMessageManually(manualRemovalId) {
        const msg = this.messages.filter(msg => msg.manualRemovalId === manualRemovalId)[0];
        if (msg)
            this.removeMessage(msg.id);
    }

    findMessageByManualRemovalId(manualRemovalId) {
        return this.messages.find(message => message.manualRemovalId === manualRemovalId) ?? null;
    }

    removeMessage(messageId) {
        this.openPopups.delete(messageId);
        this.messages = this.messages.filter(msg => msg.id !== messageId);
        const messageElement = this.container.querySelector(`[data-message-id="${messageId}"]`);
        if (messageElement) {
            messageElement.remove();
        }
        this.updateClaimAllRewardsBtn();
    }

    popupClosed(messageId) {
        this.openPopups.delete(messageId);
    }

    showMessage(message) {
        try {
            if (message.opensUiElement) {
                document.dispatchEvent(new CustomEvent('OnMessageUiElementRequest', {detail: message}));
                return;
            }
            if (this.openPopups.has(message.id)) {
                console.log(`Popup for message ${message.id} is already open`);
                return;
            }
            this.openPopups.add(message.id);
            createMessagePopup(message);
        } catch (error) {
            console.error('Failed to show message:', error);
        }
    }

    acceptMessage(message) {
        const callbacks = {
            'ClaimRewards': () => claimRewards(message.rewards),
            'RemoveThisMessage': () => this.removeMessage(message.id),
            'OpenVisitorPopup': () => OpenVisitorScreen(),
            'OpenCastleNamer': () => openCastleNamer(),
            'ContinuePause' : () => continueFromPause(),
        };

        if (message.callbackIdentifier) {
            const restoredCallback = callbacks[message.callbackIdentifier];
            if (typeof restoredCallback === 'function')
                restoredCallback();
        }

        if (!message.manualRemovalId)
            this.removeMessage(message.id);

        const event = new CustomEvent('OnMessageAccepted', {detail: {manualRemovalId: message.manualRemovalId}});
        document.dispatchEvent(event);
    }

    clearMessages() {
        this.messages = [];
        this.container.innerHTML = '';
    }

    claimAllRewardMessages() {
        const currentlyOpenMessages = window.UIElementRegistry.getElementsOfType('UIElementMessage');
        this.messages.forEach(message => {
            if (message.callbackIdentifier === 'ClaimRewards') {
                let ignore = false;
                // Do not give out rewards for UI that is still open.
                currentlyOpenMessages.forEach(uiMsg => {
                    if (uiMsg.message.id === message.id)
                        ignore = true;
                });
                if (!ignore)
                    this.acceptMessage(message);
            }
        });
    }
}
