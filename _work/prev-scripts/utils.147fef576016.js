export function interpolateAndRoundToNearestPositiveInt(baseValue, maxValue, fraction) {
    let value = Math.round(baseValue + (maxValue - baseValue) * fraction);
    if (value < 0) value = 0;
    return value;
}

export function timeFormatDisplay(timeInSec, unit, switchToMinutesAtSec) {
    const useHours = timeInSec >= 3600;
    const useMinutes = !useHours && timeInSec >= switchToMinutesAtSec;
    const useSeconds = !useHours && !useMinutes;

    unit.classList.toggle('sec', useSeconds);
    unit.classList.toggle('min', useMinutes);
    unit.classList.toggle('hours', useHours);

    if (useHours) {
        return Math.round(timeInSec / 3600);
    } else if (useMinutes) {
        return Math.round(timeInSec / 60);
    } else {
        return Math.round(timeInSec);
    }
}