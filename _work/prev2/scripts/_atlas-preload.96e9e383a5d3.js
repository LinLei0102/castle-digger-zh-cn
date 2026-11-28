/* Warms the tile atlases before the rest of the game is loaded.
 *
 * play.html loads this file as an entry point of its own, beside _initialize.js.
 * It imports nothing, so it is the first module evaluated and the atlases are
 * fetched while the rest of scripts/ is still being parsed. */

const ATLAS_INDEX_NAME = 'atlas-index.json'; // relative to the URL, not to this script
const TILE_IMAGE_PREFIX = 'buildings/'; // portraits and resource sheets are not as critical because they are smaller
const MANIFEST_NAME = 'manifest.json'; // carries the version of the index, see loadAtlasIndex

export function tileAtlasIds(index) {
    const ids = new Set();
    for (const name of Object.keys(index.images)) {
        const image = index.images[name];
        if (name.startsWith(TILE_IMAGE_PREFIX) && image && typeof image.atlas === 'number') {
            ids.add(image.atlas);
        }
    }
    return ids;
}

let atlasIndexRequest = null;
export function loadAtlasIndex() {
    if (!atlasIndexRequest) {
        atlasIndexRequest = fetch(MANIFEST_NAME)
            .then(response => (response.ok ? response.json() : null))
            .then(manifest => {
                const version = manifest?.atlasVersion;
                const url = version ? ATLAS_INDEX_NAME + '?v=' + version : ATLAS_INDEX_NAME;
                return fetch(url);
            })
            .then(response => {
                if (!response.ok)
                    throw new Error('HTTP ' + response.status);
                return response.json();
            });
    }
    return atlasIndexRequest;
}

/* Not awaited, and silent on failure: there is nobody to hand a result to while
 * the page is still parsing, and webgl-renderer.js asks for these same URLs itself.
 * A warm cache is a head start, not a dependency. */
loadAtlasIndex()
    .then(index => {
        if (!index || !index.images || !Array.isArray(index.atlases)) {
            return;
        }
        for (const id of tileAtlasIds(index)) {
            const url = index.atlases[id];
            if (typeof url !== 'string') {
                continue;
            }
            // Bytes only: the decoder worker fetches them again from cache
            fetch(url).catch(() => {});
        }
    })
    .catch(() => {});
