import {getAtlasCoordinates} from './atlas-lookup.6b37ed0bd2ef.js';

/* The pixel the tunnel, cave and a few other prefabs use for their image slot:
 * those tiles are drawn with CSS backgrounds, so there is no image element to
 * build or replace. Everything else in buildings/ goes into the atlases. The
 * game-data names the deployed WebP file directly, exactly as every other image
 * does, so this is the one name that has to agree with it. */
export const TRANSPARENT_IMAGE_NAME = 'buildings/webp/emptypixel.webp';


export function resourceIcon(resource, value, nameAsTooltip=true) {
    const { imageName, name } = resource;
    return `<div class="resource-value-pair">${createImage(imageName, "resource-icon", (nameAsTooltip) ? `data-tooltip="${name}"` : '')}${(value !== '') ? '<span class="resource-value">' + value + '</span>' : ''}</div>`;
}

export function createImage(imageName, classList, additionalAttributes, options = {}) {
    if (typeof imageName !== "string") {
        console.error("Image name is not a string. Creating placeholder from empty pixel as fallback.");
        imageName = TRANSPARENT_IMAGE_NAME;
    }

    // Check if image is in an atlas
    const atlasInfo = getAtlasCoordinates(imageName);
    if (atlasInfo) {
        const { atlas, x, y, width, height, atlasSize, atlasWidth, atlasHeight, fit } = atlasInfo;
        const atlasPath = atlas;

        // Inset by 0.5px to prevent bleeding
        const inset = 0.5;
        const adjustedX = x + inset;
        const adjustedY = y + inset;
        const adjustedWidth = width - (inset * 2);
        const adjustedHeight = height - (inset * 2);

        /* A frame that has to keep its own shape - the adventure art, which the
         * CSS crops with object-fit: cover - cannot use the square-icon sprite
         * below: that one shows the short side of the frame and discards the
         * rest. An inline SVG can crop the atlas by viewBox and then fit the
         * whole frame to its box with preserveAspectRatio, which is the same
         * trade object-fit makes for an <img>. */
        if (fit) {
            const preserveAspectRatio = (fit === 'contain')
                ? 'xMidYMid meet'
                : 'xMidYMid slice';
            const ratio = (width > 0 && height > 0) ? `aspect-ratio:${width}/${height};` : '';
            return `<svg draggable="false" class="${classList} image atlas-sprite" ${additionalAttributes} viewBox="${adjustedX} ${adjustedY} ${adjustedWidth} ${adjustedHeight}" preserveAspectRatio="${preserveAspectRatio}" style="${ratio}${(options.bgColor) ? 'background-color:' + options.bgColor : ''}"><image href="${atlasPath}" x="0" y="0" width="${atlasWidth}" height="${atlasHeight}" preserveAspectRatio="none" style="image-rendering: pixelated;"/></svg>`;
        }

        // The atlas's own size, to measure the sprite's background against: eight
        // cells across for the portrait atlases, and whatever the building atlas
        // says it packed into. It has to be the atlas's size rather than an
        // assumption about it, or a building whose tile is not square is measured
        // against eight times its own width and shows the wrong part of the sheet.
        const totalAtlasWidth = atlasSize || width * 8;

        /* The square the icon shows, in atlas pixels: the short side of the frame.
         * A square crop keeps a frame down to that much of it and no
         * more - a 3x2 building shows two tiles' worth of itself rather than all
         * three, and a 1x1 shows all of itself. An atlas sprite cannot use
         * object-fit, because its image is the whole sheet and not the frame, so
         * the same crop is worked out here instead.
         *
         * The box being square is what makes it possible: the sheet is drawn at
         * as many box widths as the tile fits into the atlas, and the two
         * percentages below are the sheet's own positions that put this square at
         * the box's top left corner. */
        const tile = Math.min(adjustedWidth, adjustedHeight);

        /* The square sits three quarters of the way across the width the frame
         * has beyond the tile, and at the top of the height. */
        const left = adjustedX + (adjustedWidth - tile) * 0.75;
        const top = adjustedY + (adjustedHeight - tile) * 0;

        const bgX = totalAtlasWidth > tile ? (left / (totalAtlasWidth - tile)) * 100 : 0;
        const bgY = totalAtlasWidth > tile ? (top / (totalAtlasWidth - tile)) * 100 : 0;
        const bgSizePercent = (totalAtlasWidth / tile) * 100;
        /* The ratio of the source art, because a sprite is a div and has no pixels
         * of its own: where the element's CSS gives it one axis only, the other
         * comes from this rather than from a box it is not filling. Where the CSS
         * gives both, this changes nothing. */
        const ratio = (width > 0 && height > 0) ? `aspect-ratio:${width}/${height};` : '';
        const spriteElement = options.spriteElement || 'div';

        return `<${spriteElement} draggable="false" class="${classList} image atlas-sprite" ${additionalAttributes} style="${ratio}background-image: url('${atlasPath}'); background-position: ${bgX}% ${bgY}%; background-size: ${bgSizePercent}%; ${(options.bgColor) ? 'background-color:' + options.bgColor : ''}"></${spriteElement}>`;
    }

    /* The name the game-data carries is the whole path of the file - family
     * folder, webp/ and name in one - because every image is fetched as it is
     * named and a name that resolves to nothing shows nothing rather than a
     * fallback. */
    return `<img draggable="false" class="${classList} image" src="${imageName}" ${additionalAttributes} style="${(options.bgColor) ? 'background-color:' + options.bgColor : ''}"/>`;
}