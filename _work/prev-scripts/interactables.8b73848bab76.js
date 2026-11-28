import {Ticking} from './state.db96310d5d48.js';
import {addResource} from './resource-system.877ce7ae0dc5.js';


/**
 * Clickable things that drift through the overworld above the castle ruins.
 *
 * A type is a small configuration object, so another critter or flying object
 * only needs a new entry here. Spawning is driven by OnTick, which only fires
 * while the game is not paused, and motion is a separate requestAnimationFrame
 * loop so the movement stays smooth.
 *
 * Types with a `sheet` walk along the ground and animate from a spritesheet.
 * Every other type is a flyer that crosses the sky at a random height and
 * angle. Both are collected with a click and pay the type's reward.
 *
 * A type may set `maxAlive` to cap how many of it can be on screen at once.
 * Animal types share one spawn group, so a capped type is skipped for that
 * spawn and another type of the group is tried instead.
 */
const ANIMAL_SHEET = {
    src: 'overworld-interactables/animals_24px.png',
    cellSize: 24,
    columns: 12,
    rows: 13,
    // Row 0 is a placeholder/header row; every other row is one animal.
    firstAnimalRow: 1,
    walkFrames: [0, 1],
    idleFrames: [4, 5],
    specialFramePairs: [[2, 3], [3, 6], [7, 8], [9, 10], [7, 11]],
};

function createAnimalTypes() {
    const types = {};

    for (let row = ANIMAL_SHEET.firstAnimalRow; row < ANIMAL_SHEET.rows; row++) {
        types[`animal-${row}`] = {
            kind: 'animal',
            sheet: ANIMAL_SHEET,
            row,
            scale: 2,
            spawnGroup: 'animals',
            spawnIntervalRange: [60, 120],
            maxAlive: 1,
            walkDistance: 240,
            walkSpeed: 40,
            specialSeconds: 3,
            idleSeconds: 10,
            frameMs: 400,
            bottomOffset: 95,
            reward: {resourceId: 'food', amount: 2 + row * 2},
        };
    }

    return types;
}

const INTERACTABLE_TYPES = {
    birds: {
        sprites: [
            'overworld-interactables/birds1.png',
            'overworld-interactables/birds2.png',
        ],
        spawnIntervalRange: [20, 30],
        spawnAtGameStart: true,
        maxAlive: 2,
        scaleRange: [1.5, 2.5],
        speedRange: [55, 95],
        // Degrees relative to the horizontal. Positive drifts downwards.
        angleRange: [-20, 20],
        // Absolute pixels from the page top, measured downwards.
        // Keeps the birds in the sky rather than in the castle ruins at the bottom.
        heightRange: [60, 500],
        reward: {resourceId: 'food', amount: 1},
    },
    bird: {
        sprites: [
            'overworld-interactables/birds3.png',
        ],
        spawnIntervalRange: [15, 40],
        spawnAtGameStart: true,
        maxAlive: 3,
        scaleRange: [1.5, 2.5],
        speedRange: [70, 120],
        angleRange: [-25, 25],
        heightRange: [60, 500],
        reward: {resourceId: 'food', amount: 2},
    },
    ...createAnimalTypes(),
};

const MARGIN = 64;
// How quickly a bird banks towards a new pitch, and how far ahead it looks
// before the top or bottom of its range to start turning.
const TURN_RATE = 2.5;
const TURN_LOOKAHEAD = 0.8;
// Seconds between small random course corrections, and the largest such
// correction in radians
const WOBBLE_INTERVAL = [1, 10];
const WOBBLE_MAX = 15 * (Math.PI / 180);


class Interactables {
    constructor() {
        this.worldSpace = document.getElementById('world-space');
        this.overworld = document.getElementById('overworld-castle-ruins');
        if (!this.worldSpace || !this.overworld)
            return;

        this.layer = this._createLayer('interactables');
        const uiLayer = document.getElementById('ui-layer-world-space');
        this.worldSpace.insertBefore(this.layer, uiLayer ?? null);

        this.items = [];
        this.spawnGroups = this._buildSpawnGroups();
        this.spawnElapsed = {};
        this.spawnTarget = {};
        this.spriteCache = new Map();
        this._preloadSprites();

        this.lastFrame = performance.now();
        this._loop = this._loop.bind(this);
        requestAnimationFrame(this._loop);

        document.addEventListener('OnTick', () => this._spawnDueTypes());
        document.addEventListener('OnGameStart', () => this._onGameStart());
    }

    _buildSpawnGroups() {
        const groups = {};

        for (const [typeId, type] of Object.entries(INTERACTABLE_TYPES)) {
            const groupId = type.spawnGroup ?? typeId;
            const group = groups[groupId] ??= {
                types: [],
                intervalRange: type.spawnIntervalRange
                    ?? [type.spawnIntervalSeconds, type.spawnIntervalSeconds],
                spawnAtGameStart: false,
            };

            group.types.push(typeId);
            if (type.spawnAtGameStart)
                group.spawnAtGameStart = true;
        }

        return groups;
    }

    _onGameStart() {
        this._randomizeSpawnElapsed();

        // At game start only, types marked for it may already be somewhere in
        // the middle of the picture instead of entering from an edge.
        for (const group of Object.values(this.spawnGroups)) {
            if (!group.spawnAtGameStart)
                continue;

            for (const typeId of group.types)
                this._spawn(typeId, INTERACTABLE_TYPES[typeId], Math.random() < 0.5);
        }
    }

    _randomizeSpawnElapsed() {
        for (const [groupId, group] of Object.entries(this.spawnGroups)) {
            this.spawnElapsed[groupId] = Math.random() * (group.intervalRange[0] || 1);
            this.spawnTarget[groupId] = this._randomIn(group.intervalRange);
        }
    }

    _createLayer(id) {
        const layer = document.createElement('div');
        layer.id = id;
        return layer;
    }

    _preloadSprites() {
        const preload = (src) => {
            if (this.spriteCache.has(src))
                return;

            const image = new Image();
            image.src = src;
            this.spriteCache.set(src, image);
        };

        for (const type of Object.values(INTERACTABLE_TYPES)) {
            if (type.sprites)
                type.sprites.forEach(preload);
            if (type.sheet)
                preload(type.sheet.src);
        }
    }

    _spawnDueTypes() {
        for (const [groupId, group] of Object.entries(this.spawnGroups)) {
            this.spawnElapsed[groupId] = (this.spawnElapsed[groupId] ?? 0) + 1;

            if (this.spawnElapsed[groupId] < this.spawnTarget[groupId])
                continue;

            this.spawnElapsed[groupId] = 0;
            this.spawnTarget[groupId] = this._randomIn(group.intervalRange);

            // Try the group's types in random order so a type that is already
            // at its `maxAlive` does not block the whole group.
            const typeIds = [...group.types];
            for (let i = typeIds.length - 1; i > 0; i--) {
                const j = Math.floor(Math.random() * (i + 1));
                [typeIds[i], typeIds[j]] = [typeIds[j], typeIds[i]];
            }

            for (const typeId of typeIds) {
                if (this._spawn(typeId, INTERACTABLE_TYPES[typeId]))
                    break;
            }
        }
    }

    _aliveCount(typeId) {
        return this.items.reduce(
            (count, item) => count + (item.typeId === typeId ? 1 : 0),
            0
        );
    }

    _spawn(typeId, type, startInMiddle = false) {
        if (type.maxAlive !== undefined && this._aliveCount(typeId) >= type.maxAlive)
            return false;

        if (type.sheet)
            return this._spawnAnimal(typeId, type);

        return this._spawnFlyer(typeId, type, startInMiddle);
    }

    _spawnAnimal(typeId, type) {
        const image = this.spriteCache.get(type.sheet.src);
        if (!image || !image.complete || image.naturalWidth === 0)
            return false;

        const size = type.sheet.cellSize * type.scale;
        const width = size;
        const height = size;

        const containerWidth = this.overworld.offsetWidth;
        const containerHeight = this.overworld.offsetHeight;

        const element = document.createElement('button');
        element.type = 'button';
        element.className = 'interactable';
        element.dataset.interactableType = typeId;
        element.style.width = `${width}px`;
        element.style.height = `${height}px`;

        const sprite = document.createElement('div');
        sprite.className = 'interactable-sprite';
        sprite.style.width = `${size}px`;
        sprite.style.height = `${size}px`;
        sprite.style.backgroundImage = `url("${type.sheet.src}")`;
        sprite.style.backgroundSize =
            `${type.sheet.columns * size}px ${type.sheet.rows * size}px`;
        element.appendChild(sprite);

        const item = {
            kind: 'animal',
            typeId,
            type,
            element,
            sprite,
            x: containerWidth,
            // The animal's feet sit bottomOffset pixels above the container bottom.
            y: containerHeight - type.bottomOffset - height,
            width,
            height,
            direction: -1,
            phase: 'walkingIn',
            phaseElapsed: 0,
            walked: 0,
            frameElapsed: 0,
            frameIndex: 0,
            frame: null,
        };

        this._setAnimalFrame(item, type.sheet.walkFrames[0]);
        element.addEventListener('click', () => this._collect(item));
        this.layer.appendChild(element);
        this.items.push(item);
        this._position(item);
        return true;
    }

    _spawnFlyer(typeId, type, startInMiddle = false) {
        const loaded = type.sprites
            .map(src => this.spriteCache.get(src))
            .filter(image => image.complete && image.naturalWidth > 0);

        if (loaded.length === 0)
            return false;

        const image = loaded[Math.floor(Math.random() * loaded.length)];
        const scale = this._randomIn(type.scaleRange);
        const width = image.naturalWidth * scale;
        const height = image.naturalHeight * scale;

        const direction = Math.random() < 0.5 ? 1 : -1;
        const angle = this._randomIn(type.angleRange) * (Math.PI / 180);
        const maxPitch = Math.max(
            Math.abs(type.angleRange[0]),
            Math.abs(type.angleRange[1])
        ) * (Math.PI / 180);
        const speed = this._randomIn(type.speedRange);

        const containerWidth = this.overworld.offsetWidth;
        const heightRange = type.heightRange;
        const top = heightRange[0];
        const bottom = Math.max(top, heightRange[1] - height);
        const y = top + Math.random() * (bottom - top);

        const element = document.createElement('button');
        element.type = 'button';
        element.className = 'interactable';
        element.dataset.interactableType = typeId;
        element.style.width = `${width}px`;
        element.style.height = `${height}px`;

        const sprite = document.createElement('img');
        sprite.src = image.src;
        sprite.alt = typeId;
        sprite.draggable = false;
        element.appendChild(sprite);

        const item = {
            kind: 'flyer',
            typeId,
            type,
            element,
            sprite,
            direction,
            // Pitch is the signed angle in radians, positive downwards. It is
            // steered smoothly towards the opposite pitch near a height limit.
            pitch: angle,
            // Pitch the bird steers towards between wobbles, nudged by a small
            // random offset every few seconds.
            cruisePitch: angle,
            wobbleTimer: this._randomIn(WOBBLE_INTERVAL),
            maxPitch,
            speed,
            x: startInMiddle
                ? Math.random() * Math.max(0, containerWidth - width)
                : (direction > 0 ? -width : containerWidth + width),
            y,
            vx: direction * speed * Math.cos(angle),
            vy: speed * Math.sin(angle),
            width,
            height,
        };

        this._applySpriteTransform(item);
        element.addEventListener('click', () => this._collect(item));
        this.layer.appendChild(element);
        this.items.push(item);
        this._position(item);
        return true;
    }

    _animalFrames(item) {
        if (item.phase === 'special')
            return item.specialFrames ?? item.type.sheet.specialFramePairs[0];
        if (item.phase === 'idle')
            return item.type.sheet.idleFrames;
        return item.type.sheet.walkFrames;
    }

    _setAnimalFrame(item, frame) {
        if (frame === item.frame)
            return;

        const size = item.type.sheet.cellSize * item.type.scale;
        item.frame = frame;
        item.sprite.style.backgroundPosition =
            `${-frame * size}px ${-item.type.row * size}px`;
    }

    _updateAnimal(item, delta) {
        const type = item.type;
        item.phaseElapsed += delta;

        if (item.phase === 'walkingIn') {
            const step = type.walkSpeed * delta;
            item.x -= step;
            item.walked += step;

            if (item.walked >= type.walkDistance)
                this._startAnimalPhase(item, 'special');
        } else if (item.phase === 'special') {
            if (item.phaseElapsed >= type.specialSeconds)
                this._startAnimalPhase(item, 'idle');
        } else if (item.phase === 'idle') {
            if (item.phaseElapsed >= type.idleSeconds) {
                this._startAnimalPhase(item, 'walkingOut');
                item.direction = 1;
                item.sprite.style.transform = 'scaleX(-1)';
            }
        } else if (item.phase === 'walkingOut') {
            item.x += type.walkSpeed * delta;
        }

        item.frameElapsed += delta * 1000;
        while (item.frameElapsed >= type.frameMs) {
            item.frameElapsed -= type.frameMs;
            item.frameIndex++;
        }

        const frames = this._animalFrames(item);
        this._setAnimalFrame(item, frames[item.frameIndex % frames.length]);
    }

    _startAnimalPhase(item, phase) {
        item.phase = phase;
        item.phaseElapsed = 0;
        item.frameElapsed = 0;
        item.frameIndex = 0;

        if (phase === 'special') {
            const pairs = item.type.sheet.specialFramePairs;
            item.specialFrames = pairs[Math.floor(Math.random() * pairs.length)];
        }
    }

    _applySpriteTransform(item) {
        const angle = item.direction > 0 ? item.pitch : -item.pitch;
        item.sprite.style.transform = `rotate(${angle}rad) scaleX(${item.direction})`;
    }

    _collect(item) {
        const {resourceId, amount} = item.type.reward;
        addResource(resourceId, amount);
        // Reuses the production-claim animation, which flies the resource icon
        // from the mouse position to the resource bar.
        document.dispatchEvent(new CustomEvent('OnRewardsClaimed', {
            detail: {rewards: [{type: 'resource', id: resourceId, amount}]}
        }));
        this._remove(item);
    }

    _remove(item) {
        item.element.remove();
        const index = this.items.indexOf(item);
        if (index !== -1)
            this.items.splice(index, 1);
    }

    _position(item) {
        item.element.style.transform = `translate3d(${item.x}px, ${item.y}px, 0)`;
    }

    _loop(now) {
        requestAnimationFrame(this._loop);

        const delta = Math.min((now - this.lastFrame) / 1000, 0.1);
        this.lastFrame = now;

        if (!Ticking)
            return;

        const containerWidth = this.overworld.offsetWidth;
        const containerHeight = this.overworld.offsetHeight;

        for (let i = this.items.length - 1; i >= 0; i--) {
            const item = this.items[i];

            if (item.kind === 'animal') {
                this._updateAnimal(item, delta);

                if (item.x > containerWidth + MARGIN ||
                    item.x + item.width < -MARGIN) {
                    this._remove(item);
                    continue;
                }

                this._position(item);
                continue;
            }

            const heightRange = item.type.heightRange;
            const bottom = Math.max(
                heightRange[0],
                heightRange[1] - item.height
            );

            // Turn towards the opposite pitch before reaching the lower limit,
            // instead of snapping the angle at the boundary. There is no upper
            // limit: a bird may fly out above the overworld.
            item.wobbleTimer -= delta;
            if (item.wobbleTimer <= 0) {
                item.wobbleTimer = this._randomIn(WOBBLE_INTERVAL);
                // Bias the correction towards the middle of the height range:
                // a low bird is nudged up (negative pitch), a high one down.
                const span = Math.max(1, bottom - heightRange[0]);
                const bias = (0.5 - (item.y - heightRange[0]) / span) * 2;
                const wobble = Math.max(-1, Math.min(1,
                    bias + (Math.random() * 2 - 1)
                )) * WOBBLE_MAX;
                item.cruisePitch = Math.max(
                    -item.maxPitch,
                    Math.min(item.maxPitch, item.cruisePitch + wobble)
                );
            }

            const lookaheadY = item.y + item.vy * TURN_LOOKAHEAD;
            let targetPitch = item.cruisePitch;
            if (lookaheadY + item.height >= bottom && item.vy > 0)
                targetPitch = -item.maxPitch;

            const maxTurn = TURN_RATE * delta;
            const turn = Math.max(-maxTurn, Math.min(maxTurn, targetPitch - item.pitch));
            let angleChanged = turn !== 0;
            if (angleChanged)
                item.pitch += turn;

            item.vx = item.direction * item.speed * Math.cos(item.pitch);
            item.vy = item.speed * Math.sin(item.pitch);

            item.x += item.vx * delta;
            item.y += item.vy * delta;

            // The steering should keep the bird inside the range; this is the
            // safety net if it is ever pushed across by a long frame.
            if (item.y > bottom) {
                item.y = bottom;
                item.pitch = -Math.abs(item.pitch);
                item.cruisePitch = -Math.abs(item.cruisePitch);
                item.vy = -Math.abs(item.vy);
                angleChanged = true;
            }

            if (angleChanged)
                this._applySpriteTransform(item);

            if (item.x > containerWidth + MARGIN ||
                item.x + item.width < -MARGIN ||
                item.y > containerHeight + MARGIN ||
                item.y + item.height < -MARGIN) {
                this._remove(item);
                continue;
            }

            this._position(item);
        }
    }

    _randomIn([min, max]) {
        return min + Math.random() * (max - min);
    }
}

new Interactables();
