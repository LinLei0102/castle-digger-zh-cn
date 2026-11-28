let step = 0.25;
let loops = Math.round(100 / step);
let increment = 360 / loops;
let half = Math.round(loops / 2);
let barColor = 'var(--color-countdown)';
let backColor = 'var(--color-countdown-bg)';

// https://codepen.io/khadkamhn/pen/xRbyxR
export function updateCountdownDisplay(timer, progressTime, totalTime) {
    let progress = progressTime / totalTime * 100; // Calculate progress as a percentage of total duration

    // Handle countdown finished separately
    if (progress >= 100) {
        timer.style.background = barColor; // Reset background image
        return;
    }

    let i = Math.floor(progress * loops / 100);
    let nextdeg;

    if (i < half) {
        nextdeg = (90 + (increment * i)) + 'deg';
        timer.style.backgroundImage = 'linear-gradient(90deg,' + backColor + ' 50%,transparent 50%,transparent),linear-gradient(' + nextdeg + ',' + barColor + ' 49.5%,' + backColor + ' 50%,' + backColor + ')';
    } else {
        nextdeg = (-90 + (increment * (i - half))) + 'deg';
        timer.style.backgroundImage = 'linear-gradient(' + nextdeg + ',' + barColor + ' 49.5%,transparent 50%,transparent),linear-gradient(270deg,' + barColor + ' 50%,' + backColor + ' 50%,' + backColor + ')';
    }
}
