const DICE_SKILLS = ['builder', 'forager', 'worker'];
import {t} from './i18n.8124385e0815.js';

const SKILL_LABEL_KEYS = {
    builder: 'ui.adventure.skill.builder',
    forager: 'ui.adventure.skill.forager',
    worker: 'ui.adventure.skill.worker'
};

const FACE_ROTATIONS = {
    1: { x: '-53deg', y: '0deg' },
    2: { x: '-53deg', y: '72deg' },
    3: { x: '-53deg', y: '144deg' },
    4: { x: '-53deg', y: '216deg' },
    5: { x: '-53deg', y: '288deg' },
    6: { x: '11deg', y: '0deg', z: '180deg' },
    7: { x: '11deg', y: '72deg', z: '180deg' },
    8: { x: '11deg', y: '144deg', z: '180deg' },
    9: { x: '11deg', y: '216deg', z: '180deg' },
    10: { x: '11deg', y: '288deg', z: '180deg' },
    11: { x: '11deg', y: '-252deg' },
    12: { x: '11deg', y: '-324deg' },
    13: { x: '11deg', y: '-36deg' },
    14: { x: '11deg', y: '-108deg' },
    15: { x: '11deg', y: '-180deg' },
    16: { x: '127deg', y: '-72deg' },
    17: { x: '127deg', y: '-144deg' },
    18: { x: '127deg', y: '-216deg' },
    19: { x: '127deg', y: '-288deg' },
    20: { x: '127deg', y: '0deg' }
};


export function createOutcomeDiceRoll ({stage, sidebar, reportReveal, contentArea, rolls, results, onComplete}) {
    if (!stage || !sidebar || !contentArea || !rolls) {
        return null;
    }

    const dice = DICE_SKILLS.map((skill) => createDie(skill, rolls[skill] ?? 1, results?.[skill + 'Win'] ?? 0));
    stage.replaceChildren(...dice.map((die) => die.element));

    const animations = new Set();
    const root = contentArea.closest('.ui-element');
    let phase = 'idle';
    let speed = 1;
    const fastForwardSpeed = 3;
    let destroyed = false;
    let started = false;

    function handleClick (event) {
        if (destroyed) {
            return;
        }
        if (phase === 'idle') {
            if (event.target.closest?.('.outcome-dice-stage')) {
                start();
            }
        } else if (phase === 'running') {
            fastForward();
        }
    }

    function handleKeyDown (event) {
        const isRollKey = event.code === 'Space' || event.key === ' ' || event.key === 'Enter';
        if (destroyed || !isRollKey) {
            return;
        }
        if (event.target instanceof HTMLElement && event.target.closest('input, textarea, select, [contenteditable="true"]')) {
            return;
        }
        const active = document.activeElement;
        if (active && active !== document.body && root && !root.contains(active)) {
            return;
        }
        if (phase === 'idle') {
            event.preventDefault();
            start();
        } else if (phase === 'running') {
            event.preventDefault();
            fastForward();
        }
    }

    function fastForward () {
        if (destroyed || speed >= fastForwardSpeed) {
            return;
        }
        speed = fastForwardSpeed;
        contentArea.classList.add('outcome-intro-fast');
        for (const animation of animations) {
            try {
                animation.updatePlaybackRate(fastForwardSpeed);
            } catch (error) {
                animation.playbackRate = fastForwardSpeed;
            }
        }
    }

    function run (element, keyframes, options) {
        const animation = element.animate(keyframes, Object.assign({fill: 'both'}, options));
        animation.playbackRate = speed;
        animations.add(animation);
        animation.finished.catch(() => {}).finally(() => animations.delete(animation));
        return animation;
    }

    async function wait (duration) {
        const animation = run(stage, [{opacity: 1}, {opacity: 1}], {duration: duration, easing: 'linear', fill: 'none'});
        await animation.finished.catch(() => {});
        animation.cancel();
    }

    function start () {
        if (started || destroyed) {
            return;
        }
        started = true;
        phase = 'running';
        stage.classList.add('is-rolling');
        runSequence().catch((error) => {
            console.error('The dice roll animation failed.', error);
            finishSequence();
        });
    }

    async function runSequence () {
        await Promise.all(dice.map((die, index) => rollDie(die, index)));
        if (destroyed) {
            return;
        }

        await wait(320);
        if (destroyed) {
            return;
        }

        await moveDiceToSidebar();
        if (destroyed) {
            return;
        }

        stage.classList.add('is-done');
        await revealReport();
        if (destroyed) {
            return;
        }

        finishSequence();
    }

    function finishSequence () {
        if (destroyed || phase === 'done') {
            return;
        }
        phase = 'done';
        stage.classList.add('is-done');
        if (reportReveal) {
            reportReveal.style.height = 'auto';
            reportReveal.style.opacity = '1';
            reportReveal.style.overflow = 'visible';
            reportReveal.inert = false;
            reportReveal.classList.add('is-open');
        }
        contentArea.classList.remove('outcome-intro-fast');
        contentArea.removeEventListener('click', handleClick);
        document.removeEventListener('keydown', handleKeyDown);
        onComplete?.();
    }

    async function rollDie (die, index) {
        const target = FACE_ROTATIONS[die.roll] ?? FACE_ROTATIONS[1];
        const targetZ = target.z ?? '0deg';
        const extraX = (2 + Math.floor(Math.random() * 2)) * 360;
        const extraY = (2 + Math.floor(Math.random() * 2)) * 360;
        const endX = parseFloat(target.x) + extraX;
        const endY = parseFloat(target.y) + extraY;
        const from = 'rotateX(' + die.current.x + ') rotateZ(' + die.current.z + ') rotateY(' + die.current.y + ')';
        const to = 'rotateX(' + endX + 'deg) rotateZ(' + targetZ + ') rotateY(' + endY + 'deg)';
        const animation = run(die.dieElement, [{transform: from}, {transform: to}], {
            duration: 1500,
            delay: index * 120,
            easing: 'cubic-bezier(0.16, 0.84, 0.24, 1)'
        });

        await animation.finished.catch(() => {});
        if (destroyed) {
            return;
        }

        die.dieElement.style.transform = 'rotateX(' + target.x + ') rotateZ(' + targetZ + ') rotateY(' + target.y + ')';
        animation.cancel();
        die.current = {x: target.x, y: target.y, z: targetZ};
        die.element.classList.add('is-settled');
        die.element.classList.add(resultClass(die.result));
        die.element.setAttribute('aria-label', t(SKILL_LABEL_KEYS[die.skill]) + ': ' + die.roll);
    }

    async function moveDiceToSidebar () {
        const moves = [];
        for (const die of dice) {
            const notch = sidebar.querySelector('.outcome-topbar-notch[data-skill="' + die.skill + '"]');
            if (!notch) {
                continue;
            }
            const from = die.element.getBoundingClientRect();
            const to = notch.getBoundingClientRect();
            if (!from.width || !to.width) {
                continue;
            }
            moves.push({
                die: die,
                notch: notch,
                dx: to.left + to.width / 2 - (from.left + from.width / 2),
                dy: to.top + to.height / 2 - (from.top + from.height / 2),
                scale: to.width / from.width
            });
        }

        const movementAnimations = moves.map((move, index) => {
            const animation = run(move.die.element, [
                {transform: 'translate(0px, 0px) scale(1)'},
                {transform: 'translate(' + move.dx + 'px, ' + move.dy + 'px) scale(' + move.scale + ')'}
            ], {
                duration: 720,
                delay: index * 90,
                easing: 'cubic-bezier(0.45, 0, 0.2, 1)'
            });
            return {animation: animation, move: move};
        });

        await Promise.all(movementAnimations.map((entry) => entry.animation.finished.catch(() => {})));

        if (destroyed) {
            return;
        }

        for (const entry of movementAnimations) {
            entry.animation.cancel();
            entry.move.die.element.style.transform = '';
            entry.move.die.element.tabIndex = -1;
            entry.move.die.element.classList.add('is-in-notch');
            entry.move.notch.appendChild(entry.move.die.element);
        }
    }

    async function revealReport () {
        if (!reportReveal) {
            return;
        }
        const inner = reportReveal.firstElementChild;
        if (!inner) {
            return;
        }

        // Expand in a single layout step. Animating the height re-ran layout every
        // frame, and the 3D fold made the parchment's SVG filter re-render each
        // frame as well, which stalls mobile devices. A plain opacity fade stays on
        // the compositor and costs almost nothing.
        reportReveal.style.height = 'auto';
        reportReveal.style.overflow = 'visible';
        reportReveal.style.opacity = '1';

        const fadeAnimation = run(inner, [
            {opacity: 0},
            {opacity: 1}
        ], {
            duration: 420,
            easing: 'ease-out'
        });

        await fadeAnimation.finished.catch(() => {});
        if (destroyed) {
            return;
        }

        fadeAnimation.cancel();
        inner.style.opacity = '';
        reportReveal.style.overflow = 'visible';
        reportReveal.inert = false;
        reportReveal.classList.add('is-open');
    }

    function destroy () {
        if (destroyed) {
            return;
        }
        destroyed = true;
        contentArea.removeEventListener('click', handleClick);
        document.removeEventListener('keydown', handleKeyDown);
        contentArea.classList.remove('outcome-intro-fast');
        for (const animation of animations) {
            animation.cancel();
        }
        animations.clear();
    }

    contentArea.addEventListener('click', handleClick);
    document.addEventListener('keydown', handleKeyDown);

    return {start: start, fastForward: fastForward, destroy: destroy};
}


function resultClass (result) {
    if (result === 2) {
        return 'outcome-die--critical';
    }
    return result === 0 ? 'outcome-die--loss' : 'outcome-die--win';
}

function createDie (skill, roll, result) {
    const element = document.createElement('button');
    element.type = 'button';
    element.className = 'outcome-die ' + resultClass(result);
    element.dataset.skill = skill;
    element.setAttribute('aria-label', t('ui.adventure.dieLabel', {skill: t(SKILL_LABEL_KEYS[skill])}));

    const dieElement = document.createElement('span');
    dieElement.className = 'die';
    for (let index = 0; index < 20; index++) {
        const face = document.createElement('span');
        face.className = 'face';
        dieElement.appendChild(face);
    }
    if (dieElement.children[roll - 1]) {
        dieElement.children[roll - 1].classList.add('is-result-face');
    }
    element.appendChild(dieElement);

    return {
        element: element,
        dieElement: dieElement,
        skill: skill,
        roll: roll,
        result: result,
        current: {x: '-53deg', y: '0deg', z: '0deg'}
    };
}
