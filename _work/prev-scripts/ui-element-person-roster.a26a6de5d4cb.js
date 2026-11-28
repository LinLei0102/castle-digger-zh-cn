import {Adventures, Buildings, Persons, UnlockedFeatures} from './state.db96310d5d48.js';
import {t} from './i18n.8124385e0815.js';
import {createImage} from './ui-html.deb034b8b25e.js';
import {UIElement, createUIElement, restorePinnedUIElements} from './ui-element.a3f954a294d3.js';
import {Buffs, Traits} from './_game-data.edf2159c5424.js';
import {eventMatchesShortcut, hasPrimaryModifier} from './input-hints.139fda7e2897.js';


const SPECIAL_COMMANDS = [
    { match: /^!unassign\s+all$/i, event: 'OnRequestUnassignAll' },
];


export class UIElementPersonRoster extends UIElement {
    constructor(options = {}) {
        super({
            width: 1280,
            minWidth: 150,
            minHeight: 150,
            draggable: true,
            resizable: true,
            minimizable: true,
            pinnable: true,
            closable: true,
            locatable: false,
            contentClass: 'person-roster',
            ...options
        });

        this.contentState = options.contentState || {};

        this._onPersonAssigmentChanged = this._onPersonAssigmentChanged.bind(this);
        this._onPersonColorChanged = this._onPersonColorChanged.bind(this);
        document.addEventListener('OnPersonAssignedAsWorker', this._onPersonAssigmentChanged);
        document.addEventListener('OnPersonAssignedAsAdventurer', this._onPersonAssigmentChanged);
        document.addEventListener('OnPersonUnassigned', this._onPersonAssigmentChanged);
        document.addEventListener('OnPersonColorChange', this._onPersonColorChanged);

        this._checkForClicks = this._checkForClicks.bind(this);
        this.contentArea.addEventListener('click', this._checkForClicks);

        this.setupContent();
    }

    setupContent() {
        if (!this.contentState?.sortType) {
            this.contentState.sortType = 'bgColor';
            this.contentState.sortAscending = true;
        }

        this.contentArea.innerHTML = '';

        // Create controls
        const controls = createControls(this.contentState);
        this.bindSortEvents(controls);
        this.bindSearchEvents(controls);
        this.contentArea.appendChild(controls);

        // Create persons roster, sectioned into categories
        const personsCategorized = getPersonsCategorized();
        const config = getCategoryConfig();
        config.order.forEach(categoryKey => {
            const persons = personsCategorized[categoryKey];
            if (persons.length > 0) {
                const sortedPersons = sortPersons(
                    persons,
                    this.contentState.sortType,
                    this.contentState.sortAscending
                );
                const section = createCategorySection(
                    this.contentState,
                    categoryKey,
                    sortedPersons,
                    config.titles[categoryKey]
                );
                this.contentArea.appendChild(section);
            }
        });

        this.applySearchFilter();

        requestAnimationFrame(() => {
            if (!this.isPinned)
                this.contentArea.querySelector('.person-roster-search').focus();
            this.updateContentState();
        });
    }

    updateContentState() {
        this.contentState.showidle = this.contentArea.querySelector('.person-roster-idle')?.open;
        this.contentState.showworking = this.contentArea.querySelector('.person-roster-working')?.open;
        this.contentState.showadventuring = this.contentArea.querySelector('.person-roster-adventuring')?.open;
        this.contentState.showremoved = this.contentArea.querySelector('.person-roster-removed')?.open;
        this.contentState.showother = this.contentArea.querySelector('.person-roster-other')?.open;
    }

    getTitle() {
        return t('ui.roster.title');
    }

    bindSortEvents(controlsWrapper) {
        const buildBtn = controlsWrapper.querySelector('#btn-sort-person-build');
        const forageBtn = controlsWrapper.querySelector('#btn-sort-person-forage');
        const workBtn = controlsWrapper.querySelector('#btn-sort-person-work');

        buildBtn.addEventListener('click', (e) => {
            e.preventDefault();
            const sortType = hasPrimaryModifier(e) ? 'totalSkills' : 'build';
            this.handleSort(sortType);
        });

        forageBtn.addEventListener('click', (e) => {
            e.preventDefault();
            const sortType = hasPrimaryModifier(e) ? 'totalSkills' : 'forage';
            this.handleSort(sortType);
        });

        workBtn.addEventListener('click', (e) => {
            e.preventDefault();
            const sortType = hasPrimaryModifier(e) ? 'totalSkills' : 'work';
            this.handleSort(sortType);
        });
    }

    bindSearchEvents(controlsWrapper) {
        const searchInput = controlsWrapper.querySelector('.person-roster-search');
        if (searchInput) {
            searchInput.addEventListener('input', (e) => {
                // Check for special commands first
                // Clear before executing the command to prevent repeated firing
                const rawValue = e.target.value;
                if (SPECIAL_COMMANDS.some(cmd => cmd.match.test((rawValue || '').trim()))) {
                    e.target.value = '';
                    this.contentState.searchQuery = '';
                    this.applySearchFilter();
                    handleSpecialCommand(rawValue);
                    return;
                }


                // Regular search behavior
                this.contentState.searchQuery = e.target.value;
                this.applySearchFilter();
            });
        }
    }

    handleSort(sortType) {
        this.contentState.sortType = sortType;
        this.contentState.sortAscending = false;
        this.setupContent();
    }

    applySearchFilter() {
        const searchQuery = this.contentState.searchQuery?.toLowerCase().trim() || '';
        const personTokens = this.contentArea.querySelectorAll('.person-assignment-token');

        personTokens.forEach(token => {
            const prefabId = token.dataset.prefabId;
            const person = Persons[prefabId];

            if (!searchQuery) {
                token.classList.remove('filtered-out');
                return;
            }

            const matchesSearch = evaluateSearchExpression(person, searchQuery);
            if (matchesSearch) {
                token.classList.remove('filtered-out');
            } else {
                token.classList.add('filtered-out');
            }
        });
    }

    _onPersonAssigmentChanged() {
        this.setupContent();
    }

    _onPersonColorChanged(event) {
        this.contentArea.querySelectorAll('.person-assignment-token').forEach(token => {
            if (token.dataset.prefabId === event.detail.person.prefabId) {
                token.querySelector('.image').style.backgroundColor = event.detail.newColor;
            }
        })
    }

    _checkForClicks(event) {
        const personElement = event.target.closest('.person-assignment-token');
        if (!personElement)
            return;

        document.dispatchEvent(new CustomEvent('OnUIElementPersonProfileRequested', {detail: {prefabId: personElement.dataset.prefabId, x: event.clientX, y: event.clientY}}));
    }

    onDestroy() {
        document.removeEventListener('OnPersonAssignedAsWorker', this._onPersonAssigmentChanged);
        document.removeEventListener('OnPersonAssignedAsAdventurer', this._onPersonAssigmentChanged);
        document.removeEventListener('OnPersonUnassigned', this._onPersonAssigmentChanged);
        document.removeEventListener('OnPersonColorChange', this._onPersonColorChanged);

        this.contentArea.removeEventListener('click', this._checkForClicks);
    }

    onPinToggle (isPinned) {
        if (!isPinned)
            return;
        this.updateContentState();
    }
}

function createControls(contentState) {
    const controlsWrapper = document.createElement('div');
    controlsWrapper.className = 'person-roster-controls';

    // filter menu
    const filterMenu = document.createElement('div');
    filterMenu.className = 'filter-menu';

    // build skill sort button
    const buildSortBtn = document.createElement('button');
    buildSortBtn.type = 'button';
    buildSortBtn.id = 'btn-sort-person-build';
    buildSortBtn.draggable = false;
    buildSortBtn.setAttribute('data-tooltip', t('ui.roster.sortBuild'));
    buildSortBtn.dataset.inputHints = 'sortSum';
    buildSortBtn.innerHTML = '<svg xmlns="http://www.w3.org/2000/svg" height="24px" viewBox="0 -960 960 960" width="24px" fill="#f4f0e2"><path d="m270-120-10-88 114-314q15 14 32.5 23.5T444-484L334-182l-64 62Zm420 0-64-62-110-302q20-5 37.5-14.5T586-522l114 314-10 88ZM480-520q-50 0-85-35t-35-85q0-39 22.5-69.5T440-752v-88h80v88q35 12 57.5 42.5T600-640q0 50-35 85t-85 35Zm0-80q17 0 28.5-11.5T520-640q0-17-11.5-28.5T480-680q-17 0-28.5 11.5T440-640q0 17 11.5 28.5T480-600Z"/></svg>';

    // forage skill sort button
    const forageSortBtn = document.createElement('button');
    forageSortBtn.type = 'button';
    forageSortBtn.id = 'btn-sort-person-forage';
    forageSortBtn.draggable = false;
    forageSortBtn.setAttribute('data-tooltip', t('ui.roster.sortForage'));
    forageSortBtn.dataset.inputHints = 'sortSum';
    forageSortBtn.innerHTML = '<svg xmlns="http://www.w3.org/2000/svg" height="24px" viewBox="0 -960 960 960" width="24px" fill="#f4f0e2"><path d="M280-80v-160H0l154-240H80l280-400 120 172 120-172 280 400h-74l154 240H680v160H520v-160h-80v160H280Zm389-240h145L659-560h67L600-740l-71 101 111 159h-74l103 160Zm-523 0h428L419-560h67L360-740 234-560h67L146-320Zm0 0h155-67 252-67 155-428Zm523 0H566h74-111 197-67 155-145Zm-149 80h160-160Zm201 0Z"/></svg>';

    // work skill sort button
    const workSortBtn = document.createElement('button');
    workSortBtn.type = 'button';
    workSortBtn.id = 'btn-sort-person-work';
    workSortBtn.draggable = false;
    workSortBtn.setAttribute('data-tooltip', t('ui.roster.sortWork'));
    workSortBtn.dataset.inputHints = 'sortSum';
    workSortBtn.innerHTML = '<svg xmlns="http://www.w3.org/2000/svg" height="24px" viewBox="0 -960 960 960" width="24px" fill="#f4f0e2"><path d="M220-464 64-620l156-156 156 156-156 156ZM360-80v-200q-61-5-121-14.5T120-320l20-80q84 23 168.5 31.5T480-360q87 0 171.5-8.5T820-400l20 80q-59 16-119 25.5T600-280v200H360ZM220-576l44-44-44-44-44 44 44 44Zm260-104q-50 0-85-35t-35-85q0-50 35-85t85-35q50 0 85 35t35 85q0 50-35 85t-85 35Zm0 280q-33 0-56.5-23.5T400-480q0-33 23.5-56.5T480-560q33 0 56.5 23.5T560-480q0 33-23.5 56.5T480-400Zm0-360q17 0 28.5-11.5T520-800q0-17-11.5-28.5T480-840q-17 0-28.5 11.5T440-800q0 17 11.5 28.5T480-760Zm202 280-68-120 68-120h136l68 120-68 120H682Zm46-80h44l22-40-22-40h-44l-22 40 22 40Zm-508-60Zm260-180Zm270 200Z"/></svg>';

    // search bar
    const searchInput = document.createElement('input');
    searchInput.type = 'text';
    searchInput.placeholder = t('ui.roster.searchPlaceholder');
    searchInput.className = 'person-roster-search';
    searchInput.dataset.tooltipKeys = '@person-search';
    searchInput.dataset.tooltipTitle = t('ui.roster.searchExamples');

    const searchInfo = document.createElement('div');
    searchInfo.className = 'person-roster-search-info';
    searchInfo.innerHTML = '<svg xmlns="http://www.w3.org/2000/svg" height="20px" viewBox="0 -960 960 960" width="20px" fill="#111"><path d="M444-288h72v-240h-72v240Zm35.79-312q15.21 0 25.71-10.29t10.5-25.5q0-15.21-10.29-25.71t-25.5-10.5q-15.21 0-25.71 10.29t-10.5 25.5q0 15.21 10.29 25.71t25.5 10.5Zm.49 504Q401-96 331-126t-122.5-82.5Q156-261 126-330.96t-30-149.5Q96-560 126-629.5q30-69.5 82.5-122T330.96-834q69.96-30 149.5-30t149.04 30q69.5 30 122 82.5T834-629.28q30 69.73 30 149Q864-401 834-331t-82.5 122.5Q699-156 629.28-126q-69.73 30-149 30Zm-.28-72q130 0 221-91t91-221q0-130-91-221t-221-91q-130 0-221 91t-91 221q0 130 91 221t221 91Zm0-312Z"/></svg>';
    searchInfo.dataset.tooltipKeys = '@person-search';
    searchInfo.dataset.tooltipTitle = t('ui.roster.searchExamples');


    if (contentState.searchQuery)
        searchInput.value = contentState.searchQuery;

    // Put everything together
    filterMenu.appendChild(buildSortBtn);
    filterMenu.appendChild(forageSortBtn);
    filterMenu.appendChild(workSortBtn);
    controlsWrapper.appendChild(filterMenu);
    controlsWrapper.appendChild(searchInput);
    controlsWrapper.appendChild(searchInfo);

    return controlsWrapper;
}

function getCategoryConfig() {
    return {
        order: ['idle', 'working', 'adventuring', 'removed', 'other'],
        titles: {
            idle: t('ui.general.idle'),
            working: t('ui.roster.category.working'),
            adventuring: t('ui.roster.category.adventuring'),
            removed: t('ui.roster.category.lost'),
            other: t('ui.roster.category.other')
        }
    };
}

function createPersonFigure(person, categoryKey) {
    const figure = document.createElement('figure');
    figure.className = 'person-assignment-token clone-draggable';
    figure.setAttribute('data-tooltip-keys', '@person');
    figure.setAttribute('data-prefab-id', person.prefabId);
    figure.setAttribute('data-category', categoryKey);
    figure.innerHTML = createImage(person.imageName, "profile-person-portrait", "", {bgColor: person.bgColor});

    const hasDebuff = person.buffs.some(buffId => Buffs[buffId].positive === false);
    if (hasDebuff)
        figure.classList.add("debuffed");

    return figure;
}

function createCategorySection(contentState, categoryKey, persons, categoryTitle) {
    // Create expandable details element
    const details = document.createElement('details');
    details.className = `person-roster-section person-roster-${categoryKey}`;
    details.open = typeof contentState['show' + categoryKey] === 'undefined' ? true : contentState['show' + categoryKey];

    // Create summary (clickable title)
    const summary = document.createElement('summary');
    summary.className = 'person-roster-title';
    summary.textContent = t('ui.roster.categoryCount', {title: categoryTitle, count: persons.length});
    details.appendChild(summary);

    // Create container for persons
    const container = document.createElement('div');
    container.className = `person-roster-container person-roster-container-${categoryKey}`;

    // Add persons to container
    persons.forEach(person => {
        const figure = createPersonFigure(person, categoryKey);
        container.appendChild(figure);
    });

    // Idle section is a drop zone for person tokens
    if (categoryKey === 'idle')
        details.dataset.dropZoneId = 'unassigned-people';

    details.appendChild(container);
    return details;
}

function getPersonsCategorized() {
    // Check if Persons object exists
    if (typeof Persons === 'undefined' || !Persons) {
        return null;
    }

    // Initialize categories
    const personsByCategory = {
        idle: [],
        working: [],
        adventuring: [],
        removed: [],
        other: []
    };

    // Categorize persons based on their assignment
    Object.values(Persons).forEach(person => {
        if (person.assignment === 'pending') {
            return;
        } else if (person.assignment === null) {
            personsByCategory.idle.push(person);
        } else if (person.assignment === 'removed') {
            personsByCategory.removed.push(person);
        } else if (Buildings[person.assignment]) {
            personsByCategory.working.push(person);
        } else if (Adventures[person.assignment]) {
            personsByCategory.adventuring.push(person);
        } else {
            personsByCategory.other.push(person);
        }
    });

    return personsByCategory;
}

function sortPersons(persons, sortType = 'totalSkills', ascending = false) {
    return [...persons].sort((a, b) => {
        let valueA, valueB;
        switch (sortType) {
            case 'bgColor':
                const hue = c => {
                    if (!c) return 0;
                    const v = parseInt(c.slice(1), 16);
                    const r = (v >> 16) & 255;
                    const g = (v >> 8) & 255;
                    const b = v & 255;

                    const max = Math.max(r, g, b);
                    const min = Math.min(r, g, b);
                    if (max === min) return 0;

                    let h;
                    if (max === r) h = (g - b) / (max - min);
                    else if (max === g) h = 2 + (b - r) / (max - min);
                    else h = 4 + (r - g) / (max - min);

                    return (h * 60 + 360) % 360;
                };

                valueA = hue(a.bgColor);
                valueB = hue(b.bgColor);                break;
            case 'totalSkills':
                valueA = (a.skillBuilder || 0) + (a.skillForager || 0) + (a.skillWorker || 0);
                valueB = (b.skillBuilder || 0) + (b.skillForager || 0) + (b.skillWorker || 0);
                break;
            case 'build':
                valueA = a.skillBuilder || 0;
                valueB = b.skillBuilder || 0;
                break;
            case 'forage':
                valueA = a.skillForager || 0;
                valueB = b.skillForager || 0;
                break;
            case 'work':
                valueA = a.skillWorker || 0;
                valueB = b.skillWorker || 0;
                break;
            case 'name':
                valueA = a.name || '';
                valueB = b.name || '';
                return ascending ? valueA.localeCompare(valueB) : valueB.localeCompare(valueA);
            default:
                return 0;
        }

        const primaryComparison = ascending ? valueA - valueB : valueB - valueA;

        // If primary values are equal, sort by name (always ascending for secondary sort)
        if (primaryComparison === 0) {
            const nameA = a.name || '';
            const nameB = b.name || '';
            return nameA.localeCompare(nameB);
        }

        return primaryComparison;
    });
}



// The roster is unlocked by an upgrade. Until then, its button and hotkey stay hidden.
function updateRosterButtonVisibility() {
    const button = document.getElementById('open-person-roster-btn');
    if (button)
        button.hidden = !UnlockedFeatures.includes('roster-of-the-realm');
}

// Opened by pressing the search button
document.addEventListener('OnGameStart', () => {
    updateRosterButtonVisibility();
    document.getElementById('open-person-roster-btn').addEventListener('click', () => {
        if (!UnlockedFeatures.includes('roster-of-the-realm'))
            return;
        createUIElement(UIElementPersonRoster, {});
    });
}, {once: true});

document.addEventListener('OnGameLoaded', updateRosterButtonVisibility);
document.addEventListener('OnNewUnlockedFeature', updateRosterButtonVisibility);

// Opened by the hotkey F
document.addEventListener('keydown', (event) => {
    if (!eventMatchesShortcut(event, 'roster'))
        return;

    if (!UnlockedFeatures.includes('roster-of-the-realm'))
        return;

    // Check if the active element is an input or textarea
    const activeElement = document.activeElement;
    if (
        activeElement.tagName === 'INPUT' ||
        activeElement.tagName === 'TEXTAREA' ||
        activeElement.isContentEditable
    ) {
        return;
    }

    event.preventDefault();

    createUIElement(UIElementPersonRoster, {});
});

// Restore pinned UI elements of this class on initialization
document.addEventListener('OnGameStartLate', function() {
    if (UnlockedFeatures.includes('roster-of-the-realm'))
        restorePinnedUIElements(UIElementPersonRoster);
}, { once: true });



function handleSpecialCommand(inputValue) {
    const value = (inputValue || '').trim();
    for (const cmd of SPECIAL_COMMANDS) {
        if (cmd.match.test(value)) {
            document.dispatchEvent(new CustomEvent(cmd.event));
            return true;
        }
    }
    return false;
}

// ##################################################################
// ########## FROM HERE ON OUT: SEARCH EXPRESSION LOGIC #############
// ##################################################################

function evaluateSearchExpression(person, searchQuery) {
    if (!searchQuery) return true;

    try {
        const tokens = tokenizeSearchQuery(searchQuery);
        const ast = parseExpression(tokens);
        return evaluateAST(person, ast);
    } catch (error) {
        // If parsing fails, fall back to simple text search
        return performSimpleTextSearch(person, searchQuery);
    }
}

function tokenizeSearchQuery(query) {
    const tokens = [];
    let current = '';
    let i = 0;
    let inQuotes = false;

    while (i < query.length) {
        const char = query[i];

        if (char === '"' || char === "'") {
            if (inQuotes) {
                // End of quoted string
                if (current) {
                    tokens.push(current);
                    current = '';
                }
                inQuotes = false;
            } else {
                // Start of quoted string
                if (current) {
                    tokens.push(current);
                    current = '';
                }
                inQuotes = true;
            }
        } else if (inQuotes) {
            // Inside quotes, add everything including spaces
            current += char;
        } else if (char === ' ') {
            if (current) {
                tokens.push(current);
                current = '';
            }
        } else if (char === '(' || char === ')') {
            if (current) {
                tokens.push(current);
                current = '';
            }
            tokens.push(char);
        } else if (char === '>' || char === '<' || char === '=') {
            if (current) {
                tokens.push(current);
                current = '';
            }
            if (query[i + 1] === '=') {
                tokens.push(char + '=');
                i++;
            } else {
                tokens.push(char);
            }
        } else {
            current += char;
        }
        i++;
    }

    if (current) {
        tokens.push(current);
    }

    return tokens.filter(token => token.trim());
}

function parseExpression(tokens) {
    let index = 0;

    function parseOr() {
        let left = parseAnd();

        while (index < tokens.length && tokens[index].toLowerCase() === 'or') {
            index++; // consume 'or'
            const right = parseAnd();
            left = { type: 'or', left, right };
        }

        return left;
    }

    function parseAnd() {
        let left = parseNot();

        while (index < tokens.length && tokens[index].toLowerCase() === 'and') {
            index++; // consume 'and'
            const right = parseNot();
            left = { type: 'and', left, right };
        }

        return left;
    }

    function parseNot() {
        if (index < tokens.length && tokens[index].toLowerCase() === 'not') {
            index++; // consume 'not'
            const operand = parsePrimary();
            return { type: 'not', operand };
        }

        return parsePrimary();
    }

    function parsePrimary() {
        if (index < tokens.length && tokens[index] === '(') {
            index++; // consume '('
            const expr = parseOr();
            if (index < tokens.length && tokens[index] === ')') {
                index++; // consume ')'
            }
            return expr;
        }

        return parseComparison();
    }

    function parseComparison() {
        if (index >= tokens.length) return null;

        const field = tokens[index].toLowerCase();

        // Check if this is a skill comparison
        if (['build', 'forage', 'work', 'food', 'hunger', 'wage', 'denar', 'skillcount', 'traitcount', 'buffcount'].includes(field) &&
            index + 2 < tokens.length &&
            ['>', '<', '=', '>=', '<='].includes(tokens[index + 1])) {

            const operator = tokens[index + 1];
            const value = parseFloat(tokens[index + 2]);
            index += 3;

            const fieldMapping = {
                'build': 'skillBuilder',
                'forage': 'skillForager',
                'work': 'skillWorker',
                'food': 'hunger',
                'hunger': 'hunger',
                'wage': 'wage',
                'denar': 'wage',
                'skillcount': 'skillcount',
                'traitcount': 'traitcount',
                'buffcount': 'buffcount'
            };

            return {
                type: 'comparison',
                field: fieldMapping[field],
                operator,
                value
            };
        }

        // Otherwise treat as text search
        const term = tokens[index];
        index++;
        return { type: 'text', term };
    }

    return parseOr();
}

function evaluateAST(person, ast) {
    if (!ast) return true;

    switch (ast.type) {
        case 'and':
            return evaluateAST(person, ast.left) && evaluateAST(person, ast.right);

        case 'or':
            return evaluateAST(person, ast.left) || evaluateAST(person, ast.right);

        case 'not':
            return !evaluateAST(person, ast.operand);

        case 'comparison':
            let personValue;
            if (ast.field === 'traitcount') {
                personValue = person.specialTraits ? person.specialTraits.length : 0;
            } else if (ast.field === 'buffcount') {
                personValue = person.buffs ? person.buffs.length : 0;
            }
            else if (ast.field === 'skillcount') {
                personValue = person.skillBuilder + person.skillForager + person.skillWorker || 0;
            }
            else {
                personValue = person[ast.field] || 0;
            }
            switch (ast.operator) {
                case '>': return personValue > ast.value;
                case '<': return personValue < ast.value;
                case '=': return personValue === ast.value;
                case '>=': return personValue >= ast.value;
                case '<=': return personValue <= ast.value;
                default: return false;
            }

        case 'text':
            return performSimpleTextSearch(person, ast.term);

        default:
            return true;
    }
}

function performSimpleTextSearch(person, searchQuery) {
    const query = searchQuery.toLowerCase();

    // Search in name
    if (person.name?.toLowerCase().includes(query)) {
        return true;
    }

    // Search in profession
    if (person.profession?.toLowerCase().includes(query)) {
        return true;
    }

    // Search in reportStyle
    if (person.reportStyle?.toLowerCase().includes(query)) {
        return true;
    }

    // Search in specialTraits array
    if (person.specialTraits?.some(trait =>
        (Traits[trait]?.name ?? trait)?.toLowerCase().includes(query)
    )) {
        return true;
    }

    // Search in buffs array
    if (person.buffs?.some(buff =>
        Buffs[buff]?.name?.toLowerCase().includes(query)
    )) {
        return true;
    }

    // Search in assignment
    const building = Buildings[person.assignment];
    if (building) {
        if (building?.name.toLowerCase().includes(query))
        {
            return true;
        }
    }

    return false;
}