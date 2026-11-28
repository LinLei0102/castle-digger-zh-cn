import {Buildings, CurrentResources} from './state.db96310d5d48.js';
import {PrefabBuildings} from './_game-data.edf2159c5424.js';


const DIRECT_NEIGHBOURS_TILE_PATTERN = [
    [-1, -1], [0, -1], [1, -1],
    [-1, 0],           [1, 0],
    [-1, 1],  [0, 1],  [1, 1]
];


let lastTested;
let lastResult;

export function testIfBuildingPlacementIsValid(x, y, id) {
    if (!Buildings[(x + "," + y)])
        return false;

    // Cache the last result for performance reasons
    if (lastTested === "" + x + y + id) {
        return lastResult;
    }

    if (Buildings[(x + "," + y)].inConstruction) {
        //console.log("Cannot override constructions in progress.");
        return cacheAndReturnResult(x, y, id, false);
    }

    if (Buildings[(x + "," + y)].prefabId === "cave" && id !== "tunnel") {
        //console.log("Cannot build in caves. Caves turn into tunnels when connected.");
        return cacheAndReturnResult(x, y, id, false);
    }

    for (let key in PrefabBuildings[id].cost) {
        let cost = PrefabBuildings[id].cost[key];
        if (CurrentResources[cost.resource] < cost.value){
            //console.log("Not enough resources: " + cost.resource);
            return cacheAndReturnResult(x, y, id, false);
        }
    }

    const width = PrefabBuildings[id].width;
    const height = PrefabBuildings[id].height;

    if (width < 1 || width > 3 || height < 1 || height > 3) {
        console.error("Trying to set building with invalid dimensions. Only dimensions of 1, 2 or 3 are currently supported.");
        return cacheAndReturnResult(x, y, id, false);
    }

    // Check if the building physically fits using the extracted function
    return checkBuildingFit(x, y, width, height, id);
}

function checkBuildingFit(x, y, width, height, id) {
    // Calculate all required positions based on dimensions
    const positions = [];
    for (let dx = 0; dx < width; dx++) {
        for (let dy = 0; dy < height; dy++) {
            // 3x1 and 1x3 buildings are centered
            if (width === 3 && height === 1) {
                positions.push({x: x + dx - 1, y: y});
            } else if (width === 1 && height === 3) {
                positions.push({x: x, y: y + dy - 1});
            }
            // 3x2, 2x3, and 3x3 buildings are also centered horizontally/vertically as needed
            else if (width === 3 && height === 2) {
                positions.push({x: x + dx - 1, y: y + dy});
            } else if (width === 2 && height === 3) {
                positions.push({x: x + dx, y: y + dy - 1});
            } else if (width === 3 && height === 3) {
                positions.push({x: x + dx - 1, y: y + dy - 1});
            }
            // 1x1, 2x1, 1x2, and 2x2 buildings use the origin point and extend in positive direction
            else {
                positions.push({x: x + dx, y: y + dy});
            }
        }
    }

    // Check if all required positions exist in the buildings map
    for (const pos of positions) {
        if (!Buildings[pos.x + "," + pos.y]) {
            //console.log("Building doesn't fit here.");
            return cacheAndReturnResult(x, y, id, false);
        }
    }

    // Check if all required positions are empty and not part of construction or larger building
    for (const pos of positions) {
        const building = Buildings[pos.x + "," + pos.y];
        if (!building.isEmpty || building.inConstruction || building.partOfLargerBuilding) {
            //console.log("Building spot already occupied.");
            return cacheAndReturnResult(x, y, id, false);
        }
    }

    return cacheAndReturnResult(x, y, id, true);
}

function cacheAndReturnResult(x, y, id, result) {
    lastTested = `${x}${y}${id}`;
    lastResult = result;
    return result;
}

export function testIfBuildingCanBeDestroyed(x, y) {
    if (!Buildings[(x + "," + y)])
        return false;

    if (Buildings[(x + "," + y)].inConstruction)
        return false;

    if (Buildings[(x + "," + y)].isEmpty)
        return false;

    // Cannot destroy the entrance
    if (x === 0 && y === 0)
        return false;

    // Buildings that are not rock can always be destroyed (currently)
    if (!Buildings[(x + "," + y)].isRock) {
        return true;
    }

    // If the building is rock or cave, ensure that it is connected to the surface or to something that is not a rock or a cave:
    if (Buildings[(x + "," + y)].isRock || Buildings[(x + "," + y)].prefabId === "cave") {
        const neighbours = getVicinityBuildings(Buildings[(x + "," + y)]);

        if (y === 0)
            return true;

        for (let neighbour of neighbours) {
            if (neighbour) {
                const neighbourOrigin = Buildings[neighbour.buildingOriginX + "," + neighbour.buildingOriginY];
                if (!neighbour.isRock && neighbour.prefabId !== "cave"
                    && (!neighbourOrigin.inConstruction || !PrefabBuildings[neighbourOrigin.previousBuildingId]?.isRock)) {
                    return true;
                }
            }
        };
    }

    return false;

}

export function checkIfNeighboursArePrefab (x,y, neighboursRequiredPattern, prefabIdArray, nullResult = false) {

    for (let i = 0; i < DIRECT_NEIGHBOURS_TILE_PATTERN.length; i++) {
        const [dx, dy] = DIRECT_NEIGHBOURS_TILE_PATTERN[i];
        const building = Buildings[(x + dx) + "," + (y + dy)];

        let BuildingIsPrefabId = false;
        if (!building)
            BuildingIsPrefabId = nullResult;
        else if (building)
            BuildingIsPrefabId = (!prefabIdArray.includes(building.prefabId));
        else
            continue;

        if (neighboursRequiredPattern[i] == null)
            continue;
        if (BuildingIsPrefabId === neighboursRequiredPattern[i]) {
            return false;
        }
    }
    return true;
}


export function checkIfAnyNeighbourHasAnyPrefab(x, y, neighboursRequiredPattern = DIRECT_NEIGHBOURS_TILE_PATTERN, prefabIdArray) {
    return neighboursRequiredPattern.some(([dx, dy]) => {
        const building = Buildings[`${x + dx},${y + dy}`];
        return building && prefabIdArray.includes(building.prefabId.toString()) && !building.inConstruction;
    });
}


/* diagonal neighbours are not valid for this vicinity check */
export function getVicinityBuildings(building, range = 1) {
    const { buildingOriginX: x, buildingOriginY: y, width, height } = building;
    const neighbours = new Set();
    const visited = new Set();
    const queue = [];

    for (let i = 0; i < width; i++) {
        for (let j = 0; j < height; j++) {
            const key = `${x + i},${y + j}`;
            visited.add(key);
            queue.push([x + i, y + j, 0]);
        }
    }

    const steps = [[1, 0], [-1, 0], [0, 1], [0, -1]];
    for (let index = 0; index < queue.length; index++) {
        const [currentX, currentY, distance] = queue[index];
        if (distance >= range)
            continue;

        for (const [dx, dy] of steps) {
            const nx = currentX + dx;
            const ny = currentY + dy;
            const key = `${nx},${ny}`;
            if (visited.has(key))
                continue;
            visited.add(key);

            const neighbour = Buildings[key];
            if (neighbour) {
                const originKey = `${neighbour.buildingOriginX},${neighbour.buildingOriginY}`;
                neighbours.add(Buildings[originKey]);
            }
            queue.push([nx, ny, distance + 1]);
        }
    }

    return Array.from(neighbours);
}

export function getBuildingDimensionsFromOrigin(x, y, width, height) {
    const dimension = width + "x" + height;
    let coords = [];
    switch (dimension) {
        case "1x1":
            coords.push([x,y]);
            break;
        case "2x1":
            coords.push([x,y],[x+1,y]);
            break;
        case "3x1":
            coords.push([x,y],[x+1,y],[x+2,y]);
            break;
        case "1x2":
            coords.push([x,y],[x,y+1]);
            break;
        case "2x2":
            coords.push([x,y],[x+1,y],[x,y+1],[x+1,y+1]);
            break;
        case "3x2":
            coords.push([x,y],[x+1,y],[x+2,y],[x+1,y+1],[x,y+1],[x+2,y+1]);
            break;
        case "1x3":
            coords.push([x,y],[x,y+1],[x,y+2]);
            break;
        case "2x3":
            coords.push([x,y],[x,y+1],[x,y+2],[x+1,y+1],[x+1,y],[x+1,y+2]);
            break;
        case "3x3":
            coords.push([x,y],[x,y+1],[x,y+2],[x+1,y],[x+1,y+1],[x+1,y+2],[x+2,y],[x+2,y+1],[x+2,y+2]);
            break;
        default:
            console.error("Trying to set building with dimensions other than 1, 2 or 3.");
    }
    return coords;
}

export function getBuildingDimensionsFromCenter(x, y, width, height) {
    const dimension = width + "x" + height;
    let coords = [];
    switch (dimension) {
        case "1x1":
            coords.push([x,y]);
            break;
        case "2x1":
            coords.push([x,y],[x+1,y]);
            break;
        case "3x1":
            coords.push([x,y],[x+1,y],[x-1,y]);
            break;
        case "1x2":
            coords.push([x,y],[x,y+1]);
            break;
        case "2x2":
            coords.push([x,y],[x+1,y],[x,y+1],[x+1,y+1]);
            break;
        case "3x2":
            coords.push([x,y],[x+1,y],[x-1,y],[x+1,y+1],[x,y+1],[x-1,y+1]);
            break;
        case "1x3":
            coords.push([x,y],[x,y-1],[x,y+1]);
            break;
        case "2x3":
            coords.push([x,y],[x,y-1],[x,y+1],[x+1,y-1],[x+1,y],[x+1,y+1]);
            break;
        case "3x3":
            coords.push([x,y],[x-1,y-1],[x-1,y],[x-1,y+1],[x,y-1],[x,y+1],[x+1,y-1],[x+1,y],[x+1,y+1]);
            break;
        default:
            console.error("Trying to set building with dimensions other than 1, 2 or 3.");
    }
    return coords;
}