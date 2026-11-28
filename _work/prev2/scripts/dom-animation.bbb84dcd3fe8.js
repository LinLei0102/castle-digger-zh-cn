export function animateElementMove(element, startX, startY, endX, endY, duration) {
    element.classList.add("animated");
    element.animate([
        { transform: `translate(${startX}px, ${startY}px)` },
        { transform: `translate(${endX}px, ${endY}px)` }
    ], {
        duration,
        easing: 'ease-in-out'
    }).onfinish = () => element.classList.remove("animated");
}