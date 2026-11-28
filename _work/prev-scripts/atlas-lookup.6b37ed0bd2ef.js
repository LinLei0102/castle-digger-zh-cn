/* Where a DOM image's pixels live, when it is in an atlas and can be drawn as a
 * background-position sprite instead of an <img> that has to be fetched and
 * decoded on its own.
 *
 * There is one index for all four families the atlases carry - the portrait art,
 * the resource icons, the building art the grid draws from and the adventure
 * art - because tools/atlas-generator.py writes them all. The families have
 * different shapes - portraits and resource icons are one frame each in small
 * atlases, buildings are frame grids in big ones, and the adventure art is one
 * frame per image in one set of atlases per adventure folder - but those are
 * entries of the same kind rather than separate systems, and the index says
 * which is which per atlas.
 *
 * A resource icon is the family most likely to be missing one at runtime, because
 * a mod may announce a resource whose art no build has seen. Its sprite then falls
 * back to the plain <img>, the same fallback a runtime-only building image or a
 * mod adventure image gets.
 *
 * An image that is in no atlas still draws as an <img>. The point
 * of this map is that an image the atlases *do* carry shares one download and one
 * texture instead of being fetched and decoded a second time.
 */
import {loadAtlasIndex} from './_atlas-preload.96e9e383a5d3.js';

let atlasMap = null;

export async function loadAtlasMap() {
    try {
        atlasMap = buildAtlasMap(await loadAtlasIndex());
    } catch (error) {
        console.warn('Failed to load atlas index:', error);
        atlasMap = {};
    }
    return true;
}

/**
 * Turn an atlas index into the map an image name is looked up in.
 *
 * Every family gives the same entry: a place in an atlas, a cell size, and
 * nothing else. What they differ in is the atlas they sit in, which is why the
 * size is carried per atlas and read per entry rather than once for the whole
 * index - a portrait sheet is 1024 square, a building sheet is 4096, and an
 * adventure sheet is 960x900. A sprite measured against the wrong one samples
 * the wrong part of it.
 */
function buildAtlasMap(index) {
    const map = {};
    if (!index || !Array.isArray(index.atlases) || !index.images) {
        return map;
    }

    for (const name in index.images) {
        const image = index.images[name];
        const atlas = image.atlas;
        if (typeof atlas !== 'number' || atlas < 0 || atlas >= index.atlases.length) {
            continue;
        }
        const width = index.atlasSizes && index.atlasSizes[atlas];
        const height = (index.atlasHeights && index.atlasHeights[atlas]) || width;
        if (!(width > 0) || !(height > 0)) {
            continue;
        }
        map[name] = {
            /* The deployed file, straight out of the index: every family is WebP,
             * so the path an entry names is the path to fetch. */
            atlas: index.atlases[atlas],
            x: image.x,
            y: image.y,
            width: image.w,
            height: image.h,
            atlasSize: width,
            atlasWidth: width,
            atlasHeight: height,
            /* How a DOM sprite has to fit the frame into its box. Omitted for
             * the square icon families, which keep the crop createImage has
             * always used; adventure art is cover, because its CSS crops it. */
            fit: image.fit,
        };
    }
    return map;
}

await loadAtlasMap();

export function getAtlasCoordinates(imageName) {
    if (!atlasMap) {
        console.warn('Atlas index not loaded. Call loadAtlasMap() first.');
        return null;
    }

    return atlasMap[imageName] || null;
}
