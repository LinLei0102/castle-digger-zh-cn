const topscreenBar = document.querySelector("#topscreen-bar");
const resources = document.querySelector("#resources");
const topscreenBarBtnClose = topscreenBar.querySelector("#topscreen-bar-close");
const topscreenBarBtnPeople = topscreenBar.querySelector("#topscreen-bar-people");
const topscreenBarBtnResources = topscreenBar.querySelector("#topscreen-bar-resources");

topscreenBar.classList.add("menu-people");

topscreenBarBtnClose.addEventListener('click', (event) => {
    if (!topscreenBar.classList.contains("minimized")) {
        topscreenBar.classList.add("minimized");
    }
    else {
        maximizeTopscreenBar();
    }

    event.stopPropagation();
});

topscreenBarBtnPeople.addEventListener('click', (event) => {
    if (topscreenBar.classList.contains("minimized"))
        topscreenBar.classList.add("menu-people");
    else
        topscreenBar.classList.toggle("menu-people");

    if (topscreenBar.classList.contains("menu-people") || topscreenBar.classList.contains("menu-resources"))
        maximizeTopscreenBar();
    else
        topscreenBar.classList.add("minimized");
    event.stopPropagation();
});

topscreenBarBtnResources.addEventListener('click', (event) => {
    if (topscreenBar.classList.contains("minimized"))
        topscreenBar.classList.add("menu-resources");
    else
        topscreenBar.classList.toggle("menu-resources");


    if (topscreenBar.classList.contains("menu-people") || topscreenBar.classList.contains("menu-resources"))
        maximizeTopscreenBar();
    else
        topscreenBar.classList.add("minimized");
    event.stopPropagation();
});


function maximizeTopscreenBar() {
    topscreenBar.classList.remove("minimized");
    const maximizedTopBarEvent = new CustomEvent('OnMaximizedTopBar');
    document.dispatchEvent(maximizedTopBarEvent);
    if (!topscreenBar.classList.contains("menu-people") && !topscreenBar.classList.contains("menu-resources")) {
        topscreenBar.classList.add("menu-people");
        topscreenBar.classList.add("menu-resources");
    }
}

