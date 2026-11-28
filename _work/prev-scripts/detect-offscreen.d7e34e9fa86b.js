const observer = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
        document.dispatchEvent(new CustomEvent(
            entry.isIntersecting ? "OnElementMovedOnScreen" : "OnElementMovedOffScreen",
            { detail: { element: entry.target } }
        ));
    });
}, {
    threshold: 0,
    rootMargin: '100px'
});

document.addEventListener('OnGameStart', function() {
    observer.observe(document.getElementById('overworld-castle-ruins'));
}, { once: true });

