import {GridRows} from './state.db96310d5d48.js';


export function getCostPerDepth(y) {
    const depthCosts = [1, 2, 5, 10, 15, 25, 50, 75, 100, 125, 150, 200, 250, 300, 400, 500, 1000, 1500, 2000, 2500, 3000, 4000, 5000, 7500];
    return y < depthCosts.length ? depthCosts[y] : (y - depthCosts.length + 1) * 10000;
}

// Construction should not be as punishing as digging the deeper it goes
export function getConstructionTimeAtDepth (y, constructionTime, isEmpty) {
    const maxDesiredConstructionTimeMultiplier = 1000;
    const timeMultiplierAtLastRow = getCostPerDepth(GridRows);
    let scalingFactor = isEmpty ? 1 : Math.pow(getCostPerDepth(y), (Math.log(maxDesiredConstructionTimeMultiplier / timeMultiplierAtLastRow) / GridRows));
    return constructionTime * getCostPerDepth(y) * scalingFactor;
}

// This is a multiplier used for rock/iron/silver/gold reclaim values and for random digging rewards
export function getRewardPerDepth(y) {
    return (1 + (getCostPerDepth(y) / (y < 16 ? 5 : 20)));
}