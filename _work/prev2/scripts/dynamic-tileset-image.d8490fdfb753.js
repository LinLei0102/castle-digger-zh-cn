import {Buildings} from './state.db96310d5d48.js';
import {checkIfNeighboursArePrefab} from './building-rules-grid.490482464cef.js';
import {PrefabBuildings} from './_game-data.edf2159c5424.js';


document.addEventListener('OnBuildingConstructionFinish', function() {
    // If a rock was excavated or any building was built, recalculate all tunnel tilesets
    recalculateAllTunnelTileNumbers();
});

document.addEventListener('OnGameAreaSizeChange', function() {recalculateAllTunnelTileNumbers();});
document.addEventListener('OnEmptyDummieSplit', function(event) {
    if (Buildings[event.detail.coords[0][0] + ',' + event.detail.coords[0][1]].previousBuildingId.includes('rock'))
        recalculateAllTunnelTileNumbers();
});


// All tunnel images are saved in a single tilemap atlas that supports 48 tiles (1-48 from left to right and top to bottom)
// This function writes the two tile numbers onto the building records, which the renderer reads back from there
export function recalculateAllTunnelTileNumbers() {
    for (let key in Buildings) {
        const building = Buildings[key];
        if (building.prefabId !== "tunnel" && building.prefabId !== "cave")
            continue;

        const x = building.x;
        const y = building.y;

        // Both images are 6x8 grids of whole tiles, so each number is the 1-based frame of its own atlas:
        // the floor art is picked by the rock around the tile, the border by the player buildings around it
        building.tunnelTileNumber = findTileNumberFromNeighbours(x, y, rockBuildings, false);
        building.tunnelBorderTileNumber = findTileNumberFromNeighbours(x, y, playerBuildings, true);
    }
}

let rockBuildings;
let playerBuildings;
document.addEventListener('OnBaseInitialization', function() {
    playerBuildings = Object.keys(PrefabBuildings).filter(
        key => !PrefabBuildings[key].isRock && key !== 'tunnel' && key !== 'cave'
    );
    rockBuildings = Object.keys(PrefabBuildings).filter(
        key => PrefabBuildings[key].isRock
    );
}, {once: true});



function findTileNumberFromNeighbours(x,y, buildingsArray, nullResult) {
    // tile 1
    let neighboursRequiredPattern = [
        false, false, false,
        false,        false,
        false, false, true
    ];
    if (checkIfNeighboursArePrefab(x,y,neighboursRequiredPattern, buildingsArray, nullResult))
        return 1;

    // tile 2
    neighboursRequiredPattern = [
        false, false, false,
        false,       false,
        null,true, null
    ]
    if (checkIfNeighboursArePrefab(x,y,neighboursRequiredPattern, buildingsArray, nullResult))
        return 2;


    // tile 3
    neighboursRequiredPattern = [
        false, false, false,
        false,       false,
        true,false, false
    ]
    if (checkIfNeighboursArePrefab(x,y,neighboursRequiredPattern, buildingsArray, nullResult))
        return 3;

    // tile 4
    neighboursRequiredPattern = [
        null, true,null,
        true,      false,
        null, false, false
    ]
    if (checkIfNeighboursArePrefab(x,y,neighboursRequiredPattern, buildingsArray, nullResult))
        return 4;

    // tile 5
    neighboursRequiredPattern = [
        true, false,true,
        false,      false,
        false, false, false
    ]
    if (checkIfNeighboursArePrefab(x,y,neighboursRequiredPattern, buildingsArray, nullResult))
        return 5;

    // tile 6
    neighboursRequiredPattern = [
        null, true,null,
        false,      true,
        false, false, null
    ]
    if (checkIfNeighboursArePrefab(x,y,neighboursRequiredPattern, buildingsArray, nullResult))
        return 6;

    // tile 7
    neighboursRequiredPattern = [
        false, false, null,
        false,       true,
        false, false, null
    ]
    if (checkIfNeighboursArePrefab(x,y,neighboursRequiredPattern, buildingsArray, nullResult))
        return 7;

    // tile 8
    neighboursRequiredPattern = [
        null, true, null,
        false,        false,
        null, true, null
    ]
    if (checkIfNeighboursArePrefab(x,y,neighboursRequiredPattern, buildingsArray, nullResult))
        return 8;

    // tile 9
    neighboursRequiredPattern = [
        null, false, false,
        true,      false,
        null, false, false
    ]
    if (checkIfNeighboursArePrefab(x,y,neighboursRequiredPattern, buildingsArray, nullResult))
        return 9;

    // tile 10
    neighboursRequiredPattern = [
        true, false, false,
        false,        false,
        true, false, false
    ]
    if (checkIfNeighboursArePrefab(x,y,neighboursRequiredPattern, buildingsArray, nullResult))
        return 10;

    // tile 11
    neighboursRequiredPattern = [
        false, false, false,
        false,       false,
        false, false, false
    ]
    if (checkIfNeighboursArePrefab(x,y,neighboursRequiredPattern, buildingsArray, nullResult))
        return 11;

    // tile 12
    neighboursRequiredPattern = [
        false, false, true,
        false,       false,
        false, false, true
    ]
    if (checkIfNeighboursArePrefab(x,y,neighboursRequiredPattern, buildingsArray, nullResult))
        return 12;

    // tile 13
    neighboursRequiredPattern = [
        false, false,true,
        false,       false,
        false, false, false
    ]
    if (checkIfNeighboursArePrefab(x,y,neighboursRequiredPattern, buildingsArray, nullResult))
        return 13;

    // tile 14
    neighboursRequiredPattern = [
        null, true,null,
        false,       false,
        false, false, false
    ]
    if (checkIfNeighboursArePrefab(x,y,neighboursRequiredPattern, buildingsArray, nullResult))
        return 14;

    // tile 15
    neighboursRequiredPattern = [
        true, false,false,
        false,       false,
        false, false, false
    ]
    if (checkIfNeighboursArePrefab(x,y,neighboursRequiredPattern, buildingsArray, nullResult))
        return 15;

    // tile 16
    neighboursRequiredPattern = [
        null, false, false,
        true,      false,
        null, true, null
    ]
    if (checkIfNeighboursArePrefab(x,y,neighboursRequiredPattern, buildingsArray, nullResult))
        return 16;

    // tile 17
    neighboursRequiredPattern = [
        false, false, false,
        false,       false,
        true, false, true
    ]
    if (checkIfNeighboursArePrefab(x,y,neighboursRequiredPattern, buildingsArray, nullResult))
        return 17;

    // tile 18
    neighboursRequiredPattern = [
        false, false, null,
        false,      true,
        null, true, null
    ]
    if (checkIfNeighboursArePrefab(x,y,neighboursRequiredPattern, buildingsArray, nullResult))
        return 18;

    // tile 19
    neighboursRequiredPattern = [
        null, true, null,
        true,      false,
        null, false, true
    ]
    if (checkIfNeighboursArePrefab(x,y,neighboursRequiredPattern, buildingsArray, nullResult))
        return 19;

    // tile 20
    neighboursRequiredPattern = [
        null, true, null,
        false,      false,
        true, false, true
    ]
    if (checkIfNeighboursArePrefab(x,y,neighboursRequiredPattern, buildingsArray, nullResult))
        return 20;

    // tile 21
    neighboursRequiredPattern = [
        null, true, null,
        false,      true,
        true, false, null
    ]
    if (checkIfNeighboursArePrefab(x,y,neighboursRequiredPattern, buildingsArray, nullResult))
        return 21;

    // tile 22
    neighboursRequiredPattern = [
        null, true, null,
        true,      true,
        null, false, null
    ]
    if (checkIfNeighboursArePrefab(x,y,neighboursRequiredPattern, buildingsArray, nullResult))
        return 22;

    // tile 23
    neighboursRequiredPattern = [
        null, true, null,
        false,      false,
        null, false, true
    ]
    if (checkIfNeighboursArePrefab(x,y,neighboursRequiredPattern, buildingsArray, nullResult))
        return 23;

    // tile 24
    neighboursRequiredPattern = [
        null, true, null,
        false,      false,
        true, false, null
    ]
    if (checkIfNeighboursArePrefab(x,y,neighboursRequiredPattern, buildingsArray, nullResult))
        return 24;

    // tile 25
    neighboursRequiredPattern = [
        null, false, true,
        true,      false,
        null, false, true
    ]
    if (checkIfNeighboursArePrefab(x,y,neighboursRequiredPattern, buildingsArray, nullResult))
        return 25;

    // tile 26
    neighboursRequiredPattern = [
        true, false, true,
        false,        false,
        true, false, true
    ]
    if (checkIfNeighboursArePrefab(x,y,neighboursRequiredPattern, buildingsArray, nullResult))
        return 26;

    // tile 27
    neighboursRequiredPattern = [
        true, false, null,
        false,      true,
        true, false, null
    ]
    if (checkIfNeighboursArePrefab(x,y,neighboursRequiredPattern, buildingsArray, nullResult))
        return 27;

    // tile 28
    neighboursRequiredPattern = [
        null, false, null,
        true,      true,
        null, false, null
    ]
    if (checkIfNeighboursArePrefab(x,y,neighboursRequiredPattern, buildingsArray, nullResult))
        return 28;

    // tile 29
    neighboursRequiredPattern = [
        false, false, true,
        false,      false,
        null, true, null
    ]
    if (checkIfNeighboursArePrefab(x,y,neighboursRequiredPattern, buildingsArray, nullResult))
        return 29;

    // tile 30
    neighboursRequiredPattern = [
        true, false, false,
        false,        false,
        null, true, null
    ]
    if (checkIfNeighboursArePrefab(x,y,neighboursRequiredPattern, buildingsArray, nullResult))
        return 30;


    // tile 31
    neighboursRequiredPattern = [
        null, false, true,
        true,        false,
        null, true, null
    ]
    if (checkIfNeighboursArePrefab(x,y,neighboursRequiredPattern, buildingsArray, nullResult))
        return 31;

    // tile 32
    neighboursRequiredPattern = [
        true, false, true,
        false,        false,
        null, true, null
    ]
    if (checkIfNeighboursArePrefab(x,y,neighboursRequiredPattern, buildingsArray, nullResult))
        return 32;

    // tile 33
    neighboursRequiredPattern = [
        true, false, null,
        false,        true,
        null, true, null
    ]
    if (checkIfNeighboursArePrefab(x,y,neighboursRequiredPattern, buildingsArray, nullResult))
        return 33;

    // tile 34
    neighboursRequiredPattern = [
        null, false, null,
        true,      true,
        null, true, null
    ]
    if (checkIfNeighboursArePrefab(x,y,neighboursRequiredPattern, buildingsArray, nullResult))
        return 34;

    // tile 35
    neighboursRequiredPattern = [
        null, true, null,
        true,       false,
        null, true, null
    ]
    if (checkIfNeighboursArePrefab(x,y,neighboursRequiredPattern, buildingsArray, nullResult))
        return 35;

    // tile 36
    neighboursRequiredPattern = [
        null, true, null,
        false,        true,
        null, true, null
    ]
    if (checkIfNeighboursArePrefab(x,y,neighboursRequiredPattern, buildingsArray, nullResult))
        return 36;

    // tile 37
    neighboursRequiredPattern = [
        null, false, false,
        true,       false,
        null, false, true
    ]
    if (checkIfNeighboursArePrefab(x,y,neighboursRequiredPattern, buildingsArray, nullResult))
        return 37;

    // tile 38
    neighboursRequiredPattern = [
        false, false, null,
        false,       true,
        true, false, null
    ]
    if (checkIfNeighboursArePrefab(x,y,neighboursRequiredPattern, buildingsArray, nullResult))
        return 38;

    // tile 39
    neighboursRequiredPattern = [
        false, false,  true,
        false,        false,
        true, false, true
    ]
    if (checkIfNeighboursArePrefab(x,y,neighboursRequiredPattern, buildingsArray, nullResult))
        return 39;

    // tile 40
    neighboursRequiredPattern = [
        true, false, false,
        false,        false,
        true, false, true
    ]
    if (checkIfNeighboursArePrefab(x,y,neighboursRequiredPattern, buildingsArray, nullResult))
        return 40;

    // tile 41
    neighboursRequiredPattern = [
        false, false, true,
        false,        false,
        true, false, false
    ]
    if (checkIfNeighboursArePrefab(x,y,neighboursRequiredPattern, buildingsArray, nullResult))
        return 41;

    // tile 42
    neighboursRequiredPattern = [
        true, false, false,
        false,        false,
        false, false, true
    ]
    if (checkIfNeighboursArePrefab(x,y,neighboursRequiredPattern, buildingsArray, nullResult))
        return 42;


    // tile 43
    neighboursRequiredPattern = [
        null, false, true,
        true,       false,
        null, false, false
    ]
    if (checkIfNeighboursArePrefab(x,y,neighboursRequiredPattern, buildingsArray, nullResult))
        return 43;

    // tile 44
    neighboursRequiredPattern = [
        true, false, null,
        false,       true,
        false, false, null
    ]
    if (checkIfNeighboursArePrefab(x,y,neighboursRequiredPattern, buildingsArray, nullResult))
        return 44;

    // tile 45
    neighboursRequiredPattern = [
        true, false,  true,
        false,        false,
        false, false, true
    ]
    if (checkIfNeighboursArePrefab(x,y,neighboursRequiredPattern, buildingsArray, nullResult))
        return 45;

    // tile 46
    neighboursRequiredPattern = [
        true, false, true,
        false,        false,
        true, false, false
    ]
    if (checkIfNeighboursArePrefab(x,y,neighboursRequiredPattern, buildingsArray, nullResult))
        return 46;

    // tile 47
    neighboursRequiredPattern = [
        null, true, null,
        true,        true,
        null, true, null
    ]

    if (checkIfNeighboursArePrefab(x,y,neighboursRequiredPattern, buildingsArray, nullResult))
        return 47;
}