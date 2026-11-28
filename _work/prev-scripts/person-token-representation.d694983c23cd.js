import {Adventures, Buildings, Persons} from './state.db96310d5d48.js';
import {animateElementMove} from './dom-animation.bbb84dcd3fe8.js';
import {getElementAbsolutePosition} from './dom-lookup.2e4a36266c22.js';
import {hasPrimaryModifier} from './input-hints.139fda7e2897.js';
import {previewBuildingAttribute} from './bonus-system.da67e477d9d1.js';
import {adventurePersonSlots, buildingPersonSlotCount, buildingPersonSlots, elementPersonSlots} from './person-slots.85d2026f0bfb.js';
import {ensurePersonSlotChildren, placePersonTokenInSlot, restorePersonSlotPlaceholder} from './person-slot-placement.788e38629a59.js';
import {ensureBuildingTokenLayer} from './building-person-slot-renderer.933e6a8a5b32.js';


/* The token that is currently flying for a person, keyed by prefabId. A new
 * move replaces the old copy so two flights never overlap. */
const movingTokens = new Map();


function getTopScreenBar() {
    return document.getElementById("topscreen-bar");
}
function getUnassignedPeopleList() {
    return document.getElementById("unassigned-people");
}

/* The idle subjects in the order the list currently shows, which is the order
 * the sort buttons set. The list is the source of truth for that order, so a
 * slot click tries the same subjects the player sees first.
 *
 * A subject can already be idle while its token is still elsewhere: unassigning
 * dispatches OnPersonUnassigned before updatePersonAssignmentDisplay moves the
 * token back, and a listener such as the adventure modal asks right there. The
 * fallback keeps that answer correct instead of reporting "nobody idle". */
export function getIdlePersonIds() {
    const idlePersonIds = [];
    const seen = new Set();
    const unassignedPeopleList = getUnassignedPeopleList();
    if (unassignedPeopleList) {
        for (const element of unassignedPeopleList.children) {
            const personId = element.dataset?.prefabId;
            if (personId && Persons[personId]?.assignment === null && !seen.has(personId)) {
                idlePersonIds.push(personId);
                seen.add(personId);
            }
        }
    }
    for (const personId in Persons) {
        if (Persons[personId]?.assignment === null && !seen.has(personId)) {
            idlePersonIds.push(personId);
            seen.add(personId);
        }
    }
    return idlePersonIds;
}

export function getFirstIdlePersonId() {
    return getIdlePersonIds()[0] ?? null;
}

/* Where a token belongs, resolved once from the assignment. A slot destination
 * returns the token layer and the resolved slot; the unassigned list and a trade
 * element append instead; an unknown assignment returns undefined. */
function personTokenDestination(person) {
    const assignment = person.assignment;
    if (Buildings[assignment]) {
        const building = Buildings[assignment];
        if (!building?.Element)
            return null;
        const resolution = buildingPersonSlots(building);
        return {
            layer: ensureBuildingTokenLayer(building),
            slotIndex: resolution.slotOf(person.prefabId),
            slotCount: resolution.slotCount
        };
    }
    if (Adventures[assignment]) {
        const adventure = Adventures[assignment];
        const layer = document.querySelector('.adventure-modal .person-slot-group__tokens');
        if (!layer)
            return {remove: true};
        const resolution = adventurePersonSlots(adventure);
        return {
            layer,
            slotIndex: resolution.slotOf(person.prefabId),
            slotCount: resolution.slotCount
        };
    }
    if (assignment.includes('element')) {
        const htmlElement = document.getElementById(assignment);
        const layer = htmlElement?.querySelector('.person-slot-group__dropzone');
        if (!layer)
            return null;
        const resolution = elementPersonSlots(assignment);
        if (resolution.slotCount <= 0)
            return {layer, append: true};
        return {
            layer,
            slotIndex: resolution.slotOf(person.prefabId),
            slotCount: resolution.slotCount
        };
    }
    return undefined;
}

export function updatePersonAssignmentDisplay (personId, animate) {
    const person = Persons[personId];
    if (!person)
        return;
    if (person.assignment === 'removed') {
        restorePersonSlotPlaceholder(person.Element);
        if (person.Element)
            person.Element.remove();
        return;
    }
    if (person.assignment === 'pending')
        return;

    let positionTransformLeft = 0;
    let positionTransformTop = 0;
    if (animate) {
        const elem = person.Element;
        if (!elem)
            return;
        const dataX = parseFloat(elem.getAttribute('data-x'));
        const dataY = parseFloat(elem.getAttribute('data-y'));
        positionTransformLeft = isNaN(dataX) ? elem.getBoundingClientRect().left + window.scrollX : dataX;
        positionTransformTop = isNaN(dataY) ? elem.getBoundingClientRect().top + window.scrollY : dataY;
    }

    /* A drag records where it ended so the move can start there, but that spot
     * is only the start of this one animation. Leaving it behind would make the
     * next click-driven move start from an old position instead of where the
     * token is now, which reads as a jump. */
    if (person.Element && !person.Element.classList.contains('is-being-dragged')) {
        person.Element.removeAttribute('data-x');
        person.Element.removeAttribute('data-y');
    }

    restorePersonSlotPlaceholder(person.Element);

    if (person.assignment === null || typeof person.assignment === 'undefined'){
        // Ignore tokens that are currently being dragged by the user to allow for easy assignment from a to b, without visually moving them back to the unassignment list.
        if (person.Element?.classList.contains('is-being-dragged'))
            return;

        const unassignedPeopleList = getUnassignedPeopleList();
        if (unassignedPeopleList && person.Element)
            unassignedPeopleList.prepend(person.Element);
    }
    else {
        const destination = personTokenDestination(person);
        if (destination === undefined) {
            console.error("Unknown person assignment: " + person.assignment + " (" + personId + ")");
            return;
        }
        if (destination === null)
            return;
        if (destination.remove) {
            /* The modal is closed, so there is nowhere to show the token. It must
             * still leave a building slot, or the old building keeps a token for
             * a person who is no longer its worker. The top-of-function restore
             * already released that slot. */
            person.Element?.remove();
            return;
        }
        if (!person.Element)
            return;
        if (destination.append) {
            if (destination.layer !== person.Element.parentElement)
                destination.layer.appendChild(person.Element);
        }
        else {
            placePersonTokenInSlot(destination.layer, person.Element, destination.slotIndex, destination.slotCount);
        }
    }

    const animationDuration = 400;
    limitItemsInUnassignedPeopleListDisplay();

    if (animate && person.Element) {
        const element = person.Element;
        const oldLeft = positionTransformLeft - window.scrollX;
        const oldTop = positionTransformTop - window.scrollY;
        const landingRect = getElementAbsolutePosition(element);

        /* The token is already in its destination container, and that container
         * can sit in a stacking context below the UI layer, or clip the path
         * (#grid-area is transformed and overflow:hidden). A copy at the root
         * flies above everything; the real token waits there and is revealed
         * when the copy lands. */
        movingTokens.get(personId)?.remove();

        const movingToken = element.cloneNode(true);
        movingToken.classList.add('animated', 'is-moving');
        movingToken.style.left = oldLeft + 'px';
        movingToken.style.top = oldTop + 'px';
        /* Inline because z-index.css also styles .person-assignment-token.animated. */
        movingToken.style.zIndex = '10000';
        movingToken.style.width = landingRect.width + 'px';
        movingToken.style.height = landingRect.height + 'px';
        movingToken.style.visibility = '';
        movingToken.style.transform = '';
        document.documentElement.appendChild(movingToken);
        movingTokens.set(personId, movingToken);

        element.style.visibility = 'hidden';
        element.style.transform = '';

        setTimeout(() => {
            if (!person.Element) {
                movingToken.remove();
                if (movingTokens.get(personId) === movingToken)
                    movingTokens.delete(personId);
                return;
            }
            const newRect = getElementAbsolutePosition(person.Element);
            animateElementMove(movingToken, 0, 0, newRect.left - oldLeft, newRect.top - oldTop, animationDuration);
            setTimeout(() => {
                if (movingTokens.get(personId) === movingToken) {
                    movingTokens.delete(personId);
                    if (person.Element)
                        person.Element.style.visibility = '';
                }
                movingToken.remove();
            }, animationDuration);
        }, 1); // Wait one frame for flex container parents to calculate the new position
    }
}

document.addEventListener('OnNewPersonAdded', function(event) {
    updatePersonAssignmentDisplay(event.detail.person.prefabId, true);
});


/* A slot bonus that is not active at load can leave a save with more workers
 * than the recomputed slot count. The load-time slot pass deliberately does not
 * unassign while the state is half-built, so the excess is trimmed here, once
 * the worker lists exist, before any token is laid out. */
function reconcileOverfullBuildings() {
    for (const building of Object.values(Buildings)) {
        if (!building?.assignedWorkers || !(building.slots >= 0))
            continue;
        /* The slot count is a derived value. Recompute it here as well, so a
         * startup pass that runs before the bonus flush cannot trim workers
         * against the prefab's default count and drop the innovation slots. */
        if (!building.inConstruction && !building.partOfLargerBuilding && !building.isEmpty && !building.isRock) {
            const effectiveSlots = previewBuildingAttribute(building, 'slots');
            if (Number.isInteger(effectiveSlots) && effectiveSlots >= 0)
                building.slots = effectiveSlots;
        }
        const slotCount = buildingPersonSlotCount(building);
        if (building.assignedWorkers.length <= slotCount)
            continue;
        if (building.special?.school?.started)
            continue;
        const slots = buildingPersonSlots(building);
        const overflow = building.assignedWorkers.filter(personId => slots.slotOf(personId) >= slotCount);
        for (const personId of overflow) {
            const index = building.assignedWorkers.indexOf(personId);
            if (index >= 0)
                building.assignedWorkers.splice(index, 1);
            const person = Persons[personId];
            if (!person)
                continue;
            const oldAssignment = person.assignment;
            person.assignment = null;
            document.dispatchEvent(new CustomEvent('OnPersonUnassigned', {detail: {personId: personId, oldAssignment: oldAssignment}}));
        }
    }
}

document.addEventListener('OnGameStartLate', function() {
    /* Defer to a microtask: the slot count can also be raised by a vicinity
     * aura, and this module is evaluated before the aura module, so its
     * OnGameStartLate handler would otherwise run before the auras have been
     * rebuilt from the save. A microtask runs after every OnGameStartLate
     * listener, and reconcileOverfullBuildings() recomputes the derived slot
     * count itself before trimming anything. */
    queueMicrotask(() => {
        reconcileOverfullBuildings();
        for (let index in Persons) {
            const person = Persons[index];
            updatePersonAssignmentDisplay(person.prefabId, false);
        }
        /* A worker removed above leaves a placeholder behind; trim the wrap back to
         * the real slot count even if no assigned token was laid out after it. */
        for (const building of Object.values(Buildings)) {
            const tokenLayer = building.Element?.querySelector('.person-slot-group__tokens');
            if (tokenLayer)
                ensurePersonSlotChildren(tokenLayer, buildingPersonSlotCount(building));
        }
    });
}, { once: true });


/*
* I need to limit the list of unassigned people to two rows, so that it doesn't obscure the game area.
* */
const rootStyles = getComputedStyle(document.documentElement);
let itemsPerRow = 1;
let currentPage = 0;
let maxPage = 0;

function getTopBarStyles() {
    const topscreenBar = getTopScreenBar();
    return topscreenBar ? getComputedStyle(topscreenBar) : null;
}

function getItemsPerRow() {
    const unassignedPeopleList = getUnassignedPeopleList();
    const topBarStyles = getTopBarStyles();
    if (!unassignedPeopleList || !topBarStyles)
        return 1;
    const computedStyleOfUnassignedPeopleList = getComputedStyle(unassignedPeopleList);
    const gap = parseFloat(computedStyleOfUnassignedPeopleList.columnGap);
    const paddingLeft = parseFloat(computedStyleOfUnassignedPeopleList.paddingLeft);
    const paddingRight = parseFloat(computedStyleOfUnassignedPeopleList.paddingRight);
    const listWidth = unassignedPeopleList.clientWidth - paddingLeft - paddingRight + gap - 1; /* -1px for rounding errors */
    const tokenSize = parseFloat(rootStyles.getPropertyValue('--person-token-height'));
    const childWidth = tokenSize * parseFloat(topBarStyles.fontSize) + gap;
    return Math.floor(listWidth / childWidth);
}

function limitItemsInUnassignedPeopleListDisplay() {
    const topscreenBar = getTopScreenBar();
    const unassignedPeopleList = getUnassignedPeopleList();
    if (!topscreenBar || !unassignedPeopleList)
        return;
    if (topscreenBar.classList.contains('minimized'))
        return;

    if (!topscreenBar.classList.contains('menu-people'))
        return;

    /* A single token always fits, but it can still carry the "too many items"
     * class from before everyone was assigned, which would leave the only idle
     * subject invisible. Clear it and the paging state that no longer applies. */
    if (unassignedPeopleList.children.length === 1) {
        unassignedPeopleList.children[0].classList.remove('hidden-because-too-many-items', 'first-person-second-row');
        currentPage = 0;
        maxPage = 0;
        topscreenBar.classList.remove('previous-page-exists', 'next-page-exists');
        return;
    }

    const totalItems = unassignedPeopleList.children.length;
    let itemsInFirstTwoRows = itemsPerRow * 2 - 1;
    maxPage = Math.floor((totalItems - 1) / itemsInFirstTwoRows);

    for (let i = 0; i < totalItems; i++) {
        const childElement = unassignedPeopleList.children[i];
        childElement.classList.remove("first-person-second-row");
        if (i >= itemsInFirstTwoRows * currentPage && i < itemsInFirstTwoRows * (currentPage + 1)) {
            childElement.classList.remove("hidden-because-too-many-items");
        } else {
            childElement.classList.add("hidden-because-too-many-items");
            continue;
        }
        const positionInPage = i - (itemsInFirstTwoRows * currentPage);
        if (positionInPage === itemsPerRow && (itemsInFirstTwoRows * (currentPage + 1)) > (itemsInFirstTwoRows * currentPage + itemsPerRow)) {
            childElement.classList.add("first-person-second-row");
        }
    }

    topscreenBar.classList.remove("previous-page-exists");
    topscreenBar.classList.remove("next-page-exists");
    if (currentPage > 0) {
        topscreenBar.classList.add("previous-page-exists");
        btnPreviousPageNumber.innerText = currentPage - 1 + 1; // +1 because the second page should be called '2' for users
    }
    if (currentPage < maxPage) {
        topscreenBar.classList.add("next-page-exists");
        btnNextPageNumber.innerText = currentPage + 1 + 1; // +1 because the second page should be called '2' for users
    }
}

document.addEventListener('OnGameStart', function() {
    recalculateUnassignedDisplaySize();
    setTimeout(function() {
        limitItemsInUnassignedPeopleListDisplay();
    }, 100);
}, { once: true });

function recalculateUnassignedDisplaySize() {
    itemsPerRow = getItemsPerRow();
    limitItemsInUnassignedPeopleListDisplay();
}

window.addEventListener('resize', recalculateUnassignedDisplaySize);

document.addEventListener('OnMaximizedTopBar', function() {
    currentPage = 0;
    recalculateUnassignedDisplaySize();
});


function getBtnPrevious() {
    return document.getElementById('unassigned-people-page-previous');
}
function getBtnNext() {
    return document.getElementById('unassigned-people-page-next');
}

const btnPrevious = getBtnPrevious();
const btnNext = getBtnNext();
const btnPreviousPageNumber = btnPrevious?.querySelector('.page-number');
const btnNextPageNumber = btnNext?.querySelector('.page-number');
btnPrevious?.addEventListener('click', () => {
    if (currentPage === 0)
        return;
    currentPage--;
    limitItemsInUnassignedPeopleListDisplay();
});
btnNext?.addEventListener('click', () => {
    if (currentPage === maxPage)
        return;
    currentPage++;
    limitItemsInUnassignedPeopleListDisplay();
});

// Set up MutationObserver to watch for changes in unassignedPeopleList children
const unassignedPeopleListObserver = new MutationObserver(function(mutations) {
    let shouldUpdate = false;

    mutations.forEach(function(mutation) {
        if (mutation.type === 'childList') {
            if (mutation.addedNodes.length > 0 || mutation.removedNodes.length > 0) {
                shouldUpdate = true;
            }
        }
    });
    if (shouldUpdate) {
        limitItemsInUnassignedPeopleListDisplay();
    }
});
const unassignedPeopleList = getUnassignedPeopleList();
if (unassignedPeopleList) {
    unassignedPeopleListObserver.observe(unassignedPeopleList, {
        childList: true,
        subtree: false
    });
}


document.getElementById('btn-sort-person-build')?.addEventListener('click', (event) => {
    currentPage = 0;
    sortPeopleBySkill('skillBuilder', hasPrimaryModifier(event));
});

document.getElementById('btn-sort-person-forage')?.addEventListener('click', (event) => {
    currentPage = 0;
    sortPeopleBySkill('skillForager', hasPrimaryModifier(event));
});

document.getElementById('btn-sort-person-work')?.addEventListener('click', (event) => {
    currentPage = 0;
    sortPeopleBySkill('skillWorker', hasPrimaryModifier(event));
});

function sortPeopleBySkill(skillField, isCtrlPressed) {
    const PersonsFiltered = {};
    Object.entries(Persons).forEach(([key, person]) => {
        if (person.assignment === null) {
            PersonsFiltered[key] = person;
        }
    });

    const sortedPersons = Object.values(PersonsFiltered).sort((a, b) => {
        if (isCtrlPressed) {
            const sumA = a.skillBuilder + a.skillForager + a.skillWorker;
            const sumB = b.skillBuilder + b.skillForager + b.skillWorker;
            return sumB - sumA;
        } else {
            return b[skillField] - a[skillField];
        }
    });

    const unassignedPeopleList = getUnassignedPeopleList();
    if (!unassignedPeopleList)
        return;
    sortedPersons.forEach(person => {
        if (person.Element)
            unassignedPeopleList.appendChild(person.Element);
    });

    limitItemsInUnassignedPeopleListDisplay();
}