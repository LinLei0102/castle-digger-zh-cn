/* Decodes one building image for scripts/webgl-renderer.js, off the main thread.
 *
 * Two decoders live here, because one cannot do both:
 *
 *   - Animated WebP goes through ImageDecoder, which hands back one frame at a
 *     time - the same frames the atlas generator reads with ImageMagick, but from
 *     inside the browser for the art the generator never saw. Its decode result
 *     carries the frame and nothing else, so the per-frame duration a packed
 *     atlas gets from the generator is not something it reports: a frame shows
 *     for the default below. GIF is the one format here that can do better,
 *     which is why its delay is read out of the file itself.
 *   - GIF goes through the decoder below. ImageDecoder's supported types are WebP,
 *     APNG, AVIF and JPEG-XL; GIF is in none of those lists in either Chrome or
 *     Firefox, and `new ImageDecoder({type: 'image/gif'})` throws NotSupportedError.
 *     Since GIF is the format the game's own building art uses, a GIF handed to
 *     the browser's decoder would come back as its first frame only - so it is
 *     parsed here.
 *
 * The worker exists because a large animated image takes hundreds of milliseconds
 * to decode and that would land in the middle of a frame the game is trying to
 * draw. It is handed the file's bytes and sends the frames back as ImageBitmaps,
 * which is what texImage2D uploads.
 */

self.onmessage = async event => {
    const {id, url} = event.data;

    try {
        const response = await fetch(url);
        if (!response.ok) {
            throw new Error('HTTP ' + response.status);
        }
        const bytes = await response.arrayBuffer();

        const frames = await decode(url, response.headers.get('content-type'), bytes);
        self.postMessage({ id, frames });
    } catch (error) {
        self.postMessage({ id, error: String((error && error.message) || error) });
    }
};

async function decode(url, contentType, bytes) {
    const type = contentType || typeFromUrl(url);

    try {
        return await decodeWithImageDecoder(bytes, type);
    } catch (decoderError) {
        /* A format ImageDecoder does not carry, which in this game means a GIF.
         * Anything else is a genuine failure and is reported, not retried. */
        if (!isGifLike(type, bytes)) {
            throw decoderError;
        }
    }

    return decodeGif(bytes);
}

/* Whether the file's own header says GIF, which is what decides the decoder. */
function isGifLike(type, bytes) {
    if (type === 'image/gif') {
        return true;
    }
    const head = new Uint8Array(bytes, 0, Math.min(6, bytes.byteLength));
    return head.length === 6 &&
        String.fromCharCode(head[0], head[1], head[2]) === 'GIF' &&
        String.fromCharCode(head[3], head[4], head[5]) === 'F8';
}

/* How long a frame of an image the browser decoder read shows, when the decoder
 * does not say. Ten frames a second is the rate the game's own art runs at. */
const DEFAULT_FRAME_MS = 100;

async function decodeWithImageDecoder(bytes, type) {
    if (typeof ImageDecoder === 'undefined') {
        throw new Error('no ImageDecoder');
    }
    if (ImageDecoder.isTypeSupported) {
        const supported = await ImageDecoder.isTypeSupported(type);
        if (!supported) {
            throw new Error('ImageDecoder does not support ' + type);
        }
    }

    const decoder = new ImageDecoder({ data: bytes, type: type });
    await decoder.tracks.ready;

    const track = decoder.tracks.selectedTrack;
    const frameCount = Math.max(1, track ? track.frameCount : 1);

    const frames = [];
    for (let index = 0; index < frameCount; index++) {
        /* The decode result is {image, complete} - the duration of a frame is not
         * part of it - so every frame shows for the default. */
        const { image } = await decoder.decode({ frameIndex: index });
        frames.push({ bitmap: await toBitmap(image), duration: DEFAULT_FRAME_MS });
    }
    return frames;
}

async function toBitmap(image) {
    if (image instanceof ImageBitmap) {
        return image;
    }
    /* What ImageDecoder hands back is a VideoFrame, whose pixels are copied into
     * the bitmap here. It is then closed, because a frame left open keeps the
     * decoding of the image after it from finishing. */
    try {
        return await createImageBitmap(image);
    } finally {
        if (typeof image.close === 'function') {
            image.close();
        }
    }
}

function typeFromUrl(url) {
    const lower = url.split('?')[0].toLowerCase();
    if (lower.endsWith('.webp')) {
        return 'image/webp';
    }
    if (lower.endsWith('.gif')) {
        return 'image/gif';
    }
    if (lower.endsWith('.png')) {
        return 'image/png';
    }
    return '';
}

/* ------------------------------------------------------------------ *
 * GIF
 *
 * A GIF is a header, a logical screen description, a global colour table and a
 * stream of blocks. Three of the blocks matter: the graphic control extension
 * that says how long a frame is shown and how it is disposed of, the image
 * descriptor that says where a frame lands and whether it is interlaced, and the
 * image data itself, which is LZW-compressed indexes into the colour table.
 *
 * Frames are composited onto one canvas, because a frame carries only its own
 * rectangle: a small sprite over a static background is several frames that each
 * cover only the sprite, and all of them have to be laid over the canvas that
 * came before.
 * ------------------------------------------------------------------ */

function decodeGif(data) {
    const bytes = new Uint8Array(data);
    let pos = 0;

    const take = count => {
        if (pos + count > bytes.length) {
            throw new Error('a GIF was cut short at ' + pos);
        }
        const slice = bytes.subarray(pos, pos + count);
        pos += count;
        return slice;
    };

    take(6); /* GIF87a / GIF89a */

    const width = takeUint16(take);
    const height = takeUint16(take);
    const screenPacked = take(1)[0];
    take(1); /* background colour index */
    take(1); /* pixel aspect ratio */

    const globalColorTable = (screenPacked & 0x80) !== 0
        ? readColorTable(take, screenPacked & 0x07)
        : null;

    const rawFrames = [];
    let timing = { delay: 0, disposal: 0, transparentIndex: -1 };

    for (;;) {
        const blockType = take(1)[0];
        if (blockType === 0x3B) {
            break;
        }
        if (blockType === 0x21) {
            readExtension(take, timing);
            continue;
        }
        if (blockType !== 0x2C) {
            throw new Error('a GIF had an unknown block 0x' + blockType.toString(16));
        }

        const left = takeUint16(take);
        const top = takeUint16(take);
        const frameWidth = takeUint16(take);
        const frameHeight = takeUint16(take);
        const imagePacked = take(1)[0];

        const colorTable = (imagePacked & 0x80) !== 0
            ? readColorTable(take, imagePacked & 0x07)
            : globalColorTable;
        if (!colorTable) {
            throw new Error('a GIF frame had no colour table');
        }

        const minCodeSize = take(1)[0];
        if (minCodeSize < 2 || minCodeSize > 8) {
            throw new Error('a GIF had an unusable code size of ' + minCodeSize);
        }

        const pixels = lzwDecode(minCodeSize, takeDataSubBlocks(take), frameWidth * frameHeight);

        rawFrames.push({
            colorTable: colorTable,
            left: left,
            top: top,
            width: frameWidth,
            height: frameHeight,
            interlaced: (imagePacked & 0x40) !== 0,
            pixels: pixels,
            delay: timing.delay,
            disposal: timing.disposal,
            transparentIndex: timing.transparentIndex,
        });

        /* A graphic control extension applies to the image that follows it only. */
        timing = { delay: 0, disposal: 0, transparentIndex: -1 };
    }

    if (rawFrames.length === 0) {
        throw new Error('a GIF had no frames');
    }

    return compositeFrames(width, height, rawFrames);
}

function takeUint16(take) {
    const slice = take(2);
    return slice[0] | (slice[1] << 8);
}

function readColorTable(take, sizeBits) {
    const count = 2 << sizeBits;
    const table = new Uint8Array(count * 3);
    table.set(take(count * 3));
    return table;
}

function readExtension(take, timing) {
    const label = take(1)[0];
    let size = take(1)[0];

    /* The graphic control extension is the only one with a meaning here: the
     * delay it repeats and the disposal it decides. Its payload is four bytes
     * inside a block that may be longer. */
    if (label === 0xF9 && size >= 4) {
        const block = take(size);
        timing.delay = block[1] | (block[2] << 8);
        timing.disposal = (block[0] >> 2) & 0x07;
        timing.transparentIndex = (block[0] & 0x01) !== 0 ? block[3] : -1;
        size = take(1)[0];
    }

    /* Every extension runs to a zero-length block, which is what ends it. */
    while (size > 0) {
        take(size);
        size = take(1)[0];
    }
}

/** Image data is stored as size-prefixed blocks; join them into one buffer. */
function takeDataSubBlocks(take) {
    const chunks = [];
    let size = take(1)[0];
    let total = 0;
    while (size > 0) {
        chunks.push(take(size));
        total += size;
        size = take(1)[0];
    }

    const combined = new Uint8Array(total);
    let offset = 0;
    for (const chunk of chunks) {
        combined.set(chunk, offset);
        offset += chunk.length;
    }
    return combined;
}

/**
 * LZW, as the GIF spec writes it.
 *
 * A clear code resets the table, an end-of-information code stops it, and every
 * other code names a string that is emitted and then added to the table prefixed
 * by the previous code's string. The one case a decoder has to invent for is a
 * code that names the string it is itself being added as, which is the previous
 * string plus its own first byte.
 */
function lzwDecode(minCodeSize, data, expectedLength) {
    const clearCode = 1 << minCodeSize;
    const endOfInformation = clearCode + 1;
    const tableSize = 1 << 12;

    const prefix = new Int32Array(tableSize);
    const suffix = new Uint8Array(tableSize);
    const output = new Uint8Array(expectedLength);
    /* The chain of a string runs root-last, so it is reversed through a stack. */
    const stack = new Uint8Array(tableSize);

    let written = 0;
    let codeSize = minCodeSize + 1;
    let next = endOfInformation + 1;
    let previous = -1;

    let bits = 0;
    let bitsHeld = 0;
    let dataAt = 0;

    const resetTable = () => {
        for (let i = 0; i < clearCode; i++) {
            prefix[i] = -1;
            suffix[i] = i;
        }
        codeSize = minCodeSize + 1;
        next = endOfInformation + 1;
        previous = -1;
    };

    const readCode = () => {
        while (bitsHeld < codeSize && dataAt < data.length) {
            bits |= data[dataAt++] << bitsHeld;
            bitsHeld += 8;
        }
        if (bitsHeld < codeSize) {
            /* Out of bytes: the stream was truncated, so stop rather than
             * inventing codes for it. */
            return endOfInformation;
        }
        const code = bits & ((1 << codeSize) - 1);
        bits >>= codeSize;
        bitsHeld -= codeSize;
        return code;
    };

    /* First byte of the string a code stands for: the root of its chain. */
    const firstByteOf = code => {
        while (prefix[code] >= 0) {
            code = prefix[code];
        }
        return suffix[code];
    };

    const emit = code => {
        let top = 0;
        for (let chain = code; chain >= 0; chain = prefix[chain]) {
            stack[top++] = suffix[chain];
        }
        while (top > 0 && written < expectedLength) {
            output[written++] = stack[--top];
        }
    };

    resetTable();

    for (;;) {
        const code = readCode();
        if (code === endOfInformation || written >= expectedLength) {
            break;
        }
        if (code === clearCode) {
            resetTable();
            continue;
        }

        if (previous === -1) {
            /* The first code after a clear is a literal on its own. */
            if (code < clearCode) {
                emit(code);
                previous = code;
            }
            continue;
        }

        let first;
        if (code < next) {
            emit(code);
            first = firstByteOf(code);
        } else {
            /* The code names the string being added now: the previous string plus
             * the previous string's own first byte. */
            emit(previous);
            first = firstByteOf(previous);
            output[written++] = first;
        }

        prefix[next] = previous;
        suffix[next] = first;
        next++;
        /* The table grows one bit wider each time it fills up to a new power. */
        if (next === (1 << codeSize) && codeSize < 12) {
            codeSize++;
        }
        previous = code;
    }

    return output;
}

/**
 * Lay each frame over the ones before it, honouring how the previous frame asked
 * to be disposed of: leave it, clear it back to the background, or restore the
 * canvas to how it looked before.
 */
function compositeFrames(width, height, rawFrames) {
    const canvas = new OffscreenCanvas(width, height);
    const context = canvas.getContext('2d', { willReadFrequently: true });
    const composite = new Uint8ClampedArray(width * height * 4);

    const output = [];
    let savedBefore = null;
    let previousRect = null;

    for (let index = 0; index < rawFrames.length; index++) {
        const frame = rawFrames[index];

        if (previousRect !== null) {
            const disposal = rawFrames[index - 1].disposal;
            if (disposal === 2) {
                clearRectOf(composite, width, previousRect);
            } else if (disposal === 3 && savedBefore !== null) {
                composite.set(savedBefore);
            }
        }

        if (frame.disposal === 3) {
            savedBefore = composite.slice();
        }

        drawFrame(composite, width, height, frame);

        /* The whole canvas is presented per frame, because that is what the rest
         * of the renderer samples: one quad per image, one frame per animation. */
        context.putImageData(new ImageData(composite.slice(), width, height), 0, 0);
        output.push({
            bitmap: canvas.transferToImageBitmap(),
            /* The GIF delay is in hundredths of a second, which is the unit the
             * atlas index stores. Zero means "as fast as it decodes", which loops
             * too fast to see, so it is treated as ten frames a second. */
            duration: frame.delay > 0 ? frame.delay * 10 : 100,
        });
        previousRect = frame;
    }

    return output;
}

function clearRectOf(composite, width, rect) {
    for (let row = 0; row < rect.height; row++) {
        const start = ((rect.top + row) * width + rect.left) * 4;
        composite.fill(0, start, start + rect.width * 4);
    }
}

function drawFrame(composite, width, height, frame) {
    const rows = frame.interlaced
        ? deinterlace(frame.pixels, frame.width, frame.height)
        : frame.pixels;
    const colorTable = frame.colorTable;
    const tableBytes = colorTable.length / 3;

    for (let row = 0; row < frame.height; row++) {
        const targetTop = frame.top + row;
        /* A frame that runs past the canvas is cropped rather than wrapped. */
        if (targetTop >= height) {
            break;
        }
        const sourceRow = row * frame.width;
        const targetRow = targetTop * width + frame.left;
        for (let column = 0; column < frame.width; column++) {
            if (frame.left + column >= width) {
                break;
            }
            const index = rows[sourceRow + column];
            if (index === frame.transparentIndex || index >= tableBytes) {
                continue;
            }
            const at = targetRow + column;
            const colorAt = index * 3;
            const target = at * 4;
            composite[target + 0] = colorTable[colorAt + 0];
            composite[target + 1] = colorTable[colorAt + 1];
            composite[target + 2] = colorTable[colorAt + 2];
            composite[target + 3] = 255;
        }
    }
}

/**
 * Interlaced rows are stored out of order: four passes over the image, each
 * starting halfway between the passes before it. This puts them back.
 */
function deinterlace(pixels, width, height) {
    if (height < 3) {
        return pixels;
    }

    const passes = [
        { start: 0, step: 8 },
        { start: 4, step: 8 },
        { start: 2, step: 4 },
        { start: 1, step: 2 },
    ];

    const out = new Uint8Array(pixels.length);
    let sourceRow = 0;
    for (const pass of passes) {
        for (let row = pass.start; row < height; row += pass.step) {
            out.set(pixels.subarray(sourceRow * width, (sourceRow + 1) * width), row * width);
            sourceRow++;
        }
    }
    return out;
}
