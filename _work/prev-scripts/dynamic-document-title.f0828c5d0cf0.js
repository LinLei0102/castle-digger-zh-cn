const title = 'Castle Digger';
let counter = 0;

function IncreaseCounter () {
    if (document.hidden) {
        counter++;
        document.title = `(${counter}) ${title}`;
        stopBlinkingTitle();
        if (counter > 3)
            startBlinkingTitle(document.title + ' ⚠', document.title)
    }
}

function ResetCounter () {
    counter = 0;
    document.title = title;
    stopBlinkingTitle();
}

let blinkInterval;
function startBlinkingTitle(newTitle, originalTitle) {
    let toggle = false;
    blinkInterval = setInterval(() => {
        document.title = toggle ? newTitle : originalTitle;
        toggle = !toggle;
    }, 1000);
}

function stopBlinkingTitle() {
    clearInterval(blinkInterval);
}


document.addEventListener('OnAdventureFinished', IncreaseCounter);
document.addEventListener('OnBuildingConstructionFinish', IncreaseCounter);
document.addEventListener('OnBuildingProductionFull', IncreaseCounter);

document.addEventListener("visibilitychange", ResetCounter);

