import {Buildings, CurrentDeepestLevel, GridArea, GridRows, LookAheadCells, setState} from './state.db96310d5d48.js';


document.addEventListener('OnBuildingConstructionFinish', function(event) {
    if (event.detail.building.y > CurrentDeepestLevel) {
        setState('CurrentDeepestLevel', event.detail.building.y);
        GridArea.dataset.deepestLevel = CurrentDeepestLevel.toString();
        if (CurrentDeepestLevel === GridRows - 1) {
            GridArea.classList.add('reached-rock-bottom');
            document.dispatchEvent(new CustomEvent('OnReachedRockBottom', {}));
        }
        updateBuildingVisibility();
    }
});

document.addEventListener('OnGameStart', function() {
    GridArea.dataset.deepestLevel = CurrentDeepestLevel.toString();
    if (CurrentDeepestLevel === GridRows - 1)
        GridArea.classList.add('reached-rock-bottom');
    updateBuildingVisibility();
}, { once: true });

function updateBuildingVisibility() {
    for (const building of Object.values(Buildings)) {
        if (building.y < CurrentDeepestLevel + LookAheadCells + 1)
            building.Element.classList.add('visible');
        else if (building.Element.classList.contains('visible'))
            building.Element.classList.remove('visible');
    }
}


document.addEventListener('OnLookAheadCellsChange', function() {
    updateBuildingVisibility();
    let r = document.querySelector(':root');
    r.style.setProperty('--grid-area-look-ahead-cells', LookAheadCells + CurrentDeepestLevel > GridRows ? 4 : LookAheadCells);
});
