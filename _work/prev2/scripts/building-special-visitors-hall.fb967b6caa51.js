import {CurrentVisitor, CurrentVisitorId} from './state.db96310d5d48.js';
import {createVisitorUIElement as OpenVisitorScreen} from './ui-element-visitor-trading-screen.6b196da53bff.js';
import {Visitors} from './_game-data.edf2159c5424.js';


function setupVisitorButton () {
    if (!CurrentVisitor) {
        disableVisitorButton();
        return;
    }

    const visitorWrap = document.querySelector('.visitor-wrap');
    const button = document.querySelector('#button-open-visitor-popup');
    const buttonImg = document.querySelector('#visitor-btn-image');
    const buttonSpan = document.querySelector('#button-open-visitor-popup>span');
    const buttonDismiss = document.querySelector('#button-dismiss-visitor');

    if (!visitorWrap)
        return;

    visitorWrap.classList.add('visitor-is-here');
    buttonImg.src = Visitors[CurrentVisitorId].imageName;
    button.addEventListener('click', OpenVisitorScreen);
    buttonSpan.innerText = 'Talk to ' + CurrentVisitor.name;
    buttonDismiss.addEventListener('click', pressedDismissButton);
}

function pressedDismissButton() {
    document.dispatchEvent(new CustomEvent('OnPressedVisitorDismissButton'));
}

function disableVisitorButton () {
    const visitorWrap = document.querySelector('.visitor-wrap');
    const button = document.querySelector('#button-open-visitor-popup');
    if (!visitorWrap)
        return;
    visitorWrap.classList.remove('visitor-is-here');
    button.removeEventListener('click', OpenVisitorScreen);
}

//enable
document.addEventListener('OnVisitorArrived', setupVisitorButton);
document.addEventListener('OnGameStart', setupVisitorButton, { once: true });
document.addEventListener('OnBuildingConstructionFinish', (event) => {
    if (event.detail.building.special?.visitorsHall)
        setupVisitorButton();
});

// disable
document.addEventListener('OnVisitorLeft', disableVisitorButton);
