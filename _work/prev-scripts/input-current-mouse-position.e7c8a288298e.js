window.currentMouseX = 0;
window.currentMouseY = 0;

document.addEventListener('mousemove', (e) => {
    window.currentMouseX = e.clientX;
    window.currentMouseY = e.clientY;
});
