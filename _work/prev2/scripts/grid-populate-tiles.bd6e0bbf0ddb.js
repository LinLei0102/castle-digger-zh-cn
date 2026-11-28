import {Buildings, GridColumns, GridRows} from './state.db96310d5d48.js';
import {checkIfNeighboursArePrefab} from './building-rules-grid.490482464cef.js';
import {setTile} from './grid-building.ff62c4be426c.js';


export function createInitialBuildings(startingX = 0, startingDepth = 1) {
    // Create default castle buildings
    if (startingDepth === 1) {
        setTile("entrance", 0, 0, false, 0, 0, true);
        setTile("clutter-wine-cellar", 1, 0, false, 1, 0, true);
        setTile("clutter-wine-cellar", 2, 0, true, 1, 0, true);
        setTile("empty", 3, 0, false, 3, 0, true);
        setTile("clutter-ruins", 4, 0, false, 4, 0, true);
    }

    // Create some caves and assign them a random position on the x-axis
    const caveXaxis0 = Math.max(0, Math.min(Math.floor((Math.random() * GridColumns)), GridColumns - 1));
    const caveXaxis1 = Math.max(0, Math.min(Math.floor((Math.random() * GridColumns)), GridColumns - 5));
    const caveXaxis2 = Math.max(0, Math.min(Math.floor((Math.random() * GridColumns)), GridColumns - 3));
    const caveXaxis3 = Math.max(0, Math.min(Math.floor((Math.random() * GridColumns)), GridColumns - 4));
    if (startingDepth <= 2)
        setTile("cave", caveXaxis0, 2, false, caveXaxis0, 2, true);
    if (startingDepth <= 5) {
        setTile("cave", caveXaxis1, 5, false, caveXaxis1, 5, true);
        setTile("cave", caveXaxis1 + 1, 5, false, caveXaxis1 + 1, 5, true);
        setTile("cave", caveXaxis1 + 2, 5, false, caveXaxis1 + 2, 5, true);
        setTile("cave", caveXaxis1 + 2, 6, false, caveXaxis1 + 2, 6, true);
        setTile("cave", caveXaxis1 + 3, 6, false, caveXaxis1 + 3, 6, true);
    }
    if (startingDepth <= 10) {
        setTile("cave", caveXaxis2, 10, false, caveXaxis2, 10, true);
        setTile("cave", caveXaxis2 + 1, 10, false, caveXaxis2 + 1, 10, true);
        setTile("cave", caveXaxis3 + 1, 12, false, caveXaxis3 + 1, 12, true);
        setTile("cave", caveXaxis3 + 2, 12, false, caveXaxis3 + 2, 12, true);
        setTile("cave", caveXaxis3, 13, false, caveXaxis3, 13, true);
        setTile("cave", caveXaxis3 + 1, 13, false, caveXaxis3 + 1, 13, true);
        setTile("cave", caveXaxis3 + 2, 13, false, caveXaxis3 + 2, 13, true);
    }


    // Create 2x2 hard rocks.
    const hardrockXaxis0 = Math.max(0, Math.min(Math.floor((Math.random() * GridColumns - 1)), GridColumns - 1));
    const hardrockXaxis1 = Math.max(0, Math.min(Math.floor((Math.random() * GridColumns - 1)), GridColumns - 5));
    const hardrockXaxis2 = Math.max(0, Math.min(Math.floor((Math.random() * GridColumns - 1)), GridColumns - 3));
    const hardrockXaxis3 = Math.max(0, Math.min(Math.floor((Math.random() * GridColumns - 1)), GridColumns - 4));
    const hardrockXaxis4 = Math.max(0, Math.min(Math.floor((Math.random() * GridColumns - 1)), GridColumns - 4));
    if (startingDepth <= 3) {
        setTile("rock-addon-hardrock-2x2", hardrockXaxis0, 3, false, hardrockXaxis0, 3, true);
        setTile("rock-addon-hardrock-2x2", hardrockXaxis0, 3 + 1, true, hardrockXaxis0, 3, true);
        setTile("rock-addon-hardrock-2x2", hardrockXaxis0 + 1, 3, true, hardrockXaxis0, 3, true);
        setTile("rock-addon-hardrock-2x2", hardrockXaxis0 + 1, 3 + 1, true, hardrockXaxis0, 3, true);
    }
    if (startingDepth <= 7) {
        setTile("rock-addon-hardrock-2x2", hardrockXaxis1, 7, false, hardrockXaxis1, 7, true);
        setTile("rock-addon-hardrock-2x2", hardrockXaxis1, 7 + 1, true, hardrockXaxis1, 7, true);
        setTile("rock-addon-hardrock-2x2", hardrockXaxis1 + 1, 7, true, hardrockXaxis1, 7, true);
        setTile("rock-addon-hardrock-2x2", hardrockXaxis1 + 1, 7 + 1, true, hardrockXaxis1, 7, true);
    }
    if (startingDepth <= 11) {
        setTile("rock-addon-hardrock-2x2", hardrockXaxis2, 11, false, hardrockXaxis2, 11, true);
        setTile("rock-addon-hardrock-2x2", hardrockXaxis2, 11 + 1, true, hardrockXaxis2, 11, true);
        setTile("rock-addon-hardrock-2x2", hardrockXaxis2 + 1, 11, true, hardrockXaxis2, 11, true);
        setTile("rock-addon-hardrock-2x2", hardrockXaxis2 + 1, 11 + 1, true, hardrockXaxis2, 11, true);
    }
    if (startingDepth <= 16) {
        setTile("rock-addon-hardrock-2x2", hardrockXaxis3, 16, false, hardrockXaxis3, 16, true);
        setTile("rock-addon-hardrock-2x2", hardrockXaxis3, 16 + 1, true, hardrockXaxis3, 16, true);
        setTile("rock-addon-hardrock-2x2", hardrockXaxis3 + 1, 16, true, hardrockXaxis3, 16, true);
        setTile("rock-addon-hardrock-2x2", hardrockXaxis3 + 1, 16 + 1, true, hardrockXaxis3, 16, true);
    }
    if (startingDepth <= 21) {
        setTile("rock-addon-hardrock-2x2", hardrockXaxis4, 21, false, hardrockXaxis4, 21, true);
        setTile("rock-addon-hardrock-2x2", hardrockXaxis4, 21 + 1, true, hardrockXaxis4, 21, true);
        setTile("rock-addon-hardrock-2x2", hardrockXaxis4 + 1, 21, true, hardrockXaxis4, 21, true);
        setTile("rock-addon-hardrock-2x2", hardrockXaxis4 + 1, 21 + 1, true, hardrockXaxis4, 21, true);
    }


    // rock-addons
    for (let i = startingDepth; i <= GridRows - 1; i++) {
        if (i > 1 && i <= 10)
            placeTileSemiRandomAtFixedDepth(i, "rock-addon-hardrock", GridColumns);
        if (i > 1 && i <= 10)
            placeTileSemiRandomAtFixedDepth(i, "rock-addon-coal", GridColumns);
        if (i === 1)
            placeTileSemiRandomAtFixedDepth(i, "rock-addon-mushroom", 6);
        if (i > 1 && i <= 5)
            placeTileSemiRandomAtFixedDepth(i, "rock-addon-mushroom", GridColumns);
        if (i === 3)
            placeTileSemiRandomAtFixedDepth(i, "rock-addon-iron-ore", 7);
        if (i >= 4 && i <= 5)
            placeTileSemiRandomAtFixedDepth(i, "rock-addon-iron-ore", GridColumns);
        if (i >= 3 && i % 2 === 0 && i <= 10)
            placeTileSemiRandomAtFixedDepth(i, "rock-addon-iron-ore", GridColumns);
        if (i >= 6 && i % 3 - 1 === 0 && i <= 15)
            placeTileSemiRandomAtFixedDepth(i, "rock-addon-silver-ore", GridColumns);
        if (i >= 10 && i <= 11)
            placeTileSemiRandomAtFixedDepth(i, "rock-addon-silver-ore", GridColumns);
        if (i >= 12 && i % 3 === 0)
            placeTileSemiRandomAtFixedDepth(i, "rock-addon-gold-ore", GridColumns);
        if (i >= 14 && i % 3 === 0)
            placeTileSemiRandomAtFixedDepth(i, "rock-addon-silver-ore", GridColumns);
        if (i === 11)
            placeTileSemiRandomAtFixedDepth(i, `rock-addon-ruins-${Math.floor(Math.random() * 2 + 1)}`, GridColumns);
        if (i === 17)
            placeTileSemiRandomAtFixedDepth(i, `rock-addon-ruins-${Math.floor(Math.random() * 2 + 3)}`, GridColumns);
        if (i === 23)
            placeTileSemiRandomAtFixedDepth(i, `rock-addon-ruins-${Math.floor(Math.random() * 2 + 5)}`, GridColumns);
        if (i >= 20 && i % 2 === 0)
            placeTileSemiRandomAtFixedDepth(i, "rock-addon-gold-ore", GridColumns);
        if (i === 24) {
            placeTileSemiRandomAtFixedDepth(i, "rock-addon-gold-ore", GridColumns);
            placeTileSemiRandomAtFixedDepth(i, "rock-addon-gold-ore", GridColumns);
            placeTileSemiRandomAtFixedDepth(i, "rock-addon-gold-ore", GridColumns);
        }
    }
}

const neighboursPattern = [
    true, true, true,
    true,       true,
    true, true, true,
];
function placeTileSemiRandomAtFixedDepth(y, prefabId, maxX) {
    let validPositionFound = false;
    let xAxis;
    let count = 0;
    while (!validPositionFound) {
        if (count++ > 100) {
            console.warn('Could not find enough space when trying to place ' + prefabId + ' at a fixed depth of ' + y + '.');
            break;
        }
        xAxis = Math.max(0, Math.min(Math.floor((Math.random() * maxX)), maxX - 1));
        // Second chance to move it somewhere else to get a nice pseudo-random distribution.
        if (!checkIfNeighboursArePrefab(xAxis, y, neighboursPattern, "rock"))
            xAxis = Math.max(0, Math.min(Math.floor((Math.random() * maxX)), maxX - 1));

        // Do not override existing rock addons, tunnels or other buildings
        if (Buildings[xAxis + ',' + y].prefabId === "rock")
            validPositionFound = true;

    }
    setTile(prefabId, xAxis, y, false, xAxis, y, true);
}


document.addEventListener('OnGameAreaSizeChange', function (event) {
    console.log('Game area size changed. Populating new area starting at depth ' + event.detail.oldRows + '.');
    createInitialBuildings(event.detail.oldColumns, event.detail.oldRows);
});
