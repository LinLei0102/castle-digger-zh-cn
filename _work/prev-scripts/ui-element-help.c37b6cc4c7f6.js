import {UIElement, createUIElement, setSingletonUIElement, restorePinnedUIElements, getUIElementsOfType, enrichContentWithTooltips} from './ui-element.a3f954a294d3.js';
import {Traits, Buffs, TooltipEnrichments} from './_game-data.edf2159c5424.js';
import {eventMatchesShortcut, keyHtml, shortcutKeysHtml, shortcutTableRowsHtml} from './input-hints.139fda7e2897.js';
import {t} from './i18n.8124385e0815.js';


class UiElementHelp extends UIElement {
    constructor(options = {}) {
        super({
            width: 1000,
            height: 900,
            minWidth: 380,
            minHeight: 220,
            draggable: true,
            resizable: true,
            minimizable: true,
            pinnable: true,
            closable: true,
            locatable: false,
            contentClass: 'help-content',
            ...options
        });

        setSingletonUIElement('UiElementHelp');
        this.setupContent();
    }

    setupContent() {
        const content = `
<h1>${t('help.title')}</h1>
<p>${t('help.intro')}</p>
<br/>
<p>${t('help.intro.search')}</p>

<div class="help-search">
    <input type="search" id="help-search-input" placeholder="${t('help.search.placeholder')}" aria-label="${t('help.search.aria')}" autocomplete="off" spellcheck="false">
    <p class="help-search-status" role="status" aria-live="polite"></p>
</div>

<h2 id="help-quick-start">${t('help.quickStart.title')}</h2>
<ol>
    <li>${t('help.quickStart.dig')}</li>
    <li>${t('help.quickStart.build')}</li>
    <li>${t('help.quickStart.assign')}</li>
    <li>${t('help.quickStart.recruit')}</li>
    <li>${t('help.quickStart.upkeep')}</li>
    <li>${t('help.quickStart.grow')}</li>
</ol>

<nav class="help-toc background-box" aria-label="${t('help.toc.aria')}">
    <strong>${t('help.toc.title')}</strong>
    <ol>
        <li><a href="#help-castle">${t('help.toc.castle')}</a></li>
        <li><a href="#help-subjects">${t('help.toc.subjects')}</a></li>
        <li><a href="#help-adventures">${t('help.toc.adventures')}</a></li>
        <li><a href="#help-resources">${t('help.toc.resources')}</a></li>
        <li><a href="#help-upkeep">${t('help.toc.upkeep')}</a></li>
        <li><a href="#help-progress">${t('help.toc.progress')}</a></li>
        <li><a href="#help-visitors">${t('help.toc.visitors')}</a></li>
        <li><a href="#help-controls">${t('help.toc.controls')}</a></li>
        <li><a href="#help-tips">${t('help.toc.tips')}</a></li>
        <li><a href="#help-glossary">${t('help.toc.glossary')}</a></li>
    </ol>
</nav>

<h2 id="help-castle">${t('help.castle.title')}</h2>
<p>${t('help.castle.intro')}</p>

<h3 id="help-digging">${t('help.digging.title')}</h3>
<ul>
    <li>${t('help.digging.reach')}</li>
    <li>${t('help.digging.yield')}</li>
    <li>${t('help.digging.tunnel')}</li>
    <li>${t('help.digging.finds')}</li>
</ul>

<h3 id="help-building">${t('ui.general.building')}</h3>
<ul>
    <li>${t('help.building.place')}</li>
    <li>${t('help.building.cost')}</li>
    <li>${t('help.building.requirements')}</li>
    <li>${t('help.building.slots')}</li>
    <li>${t('help.building.recipes')}</li>
    <li>${t('help.building.demolish')}</li>
</ul>

<h3 id="help-depth">${t('help.depth.title')}</h3>
<p>${t('help.depth.intro')}</p>

<h2 id="help-subjects">${t('help.subjects.title')}</h2>
<p>${t('help.subjects.intro')}</p>
<ul>
    <li>${t('help.subjects.build')}</li>
    <li>${t('help.subjects.forage')}</li>
    <li>${t('help.subjects.work')}</li>
</ul>
<p>${t('help.subjects.practice')}</p>

<h3 id="help-assigning">${t('help.assigning.title')}</h3>
<ul>
    <li>${t('help.assigning.oneAtATime')}</li>
    <li>${t('help.assigning.drag')}</li>
    <li>${t('help.assigning.rightClick')}</li>
    <li>${t('help.assigning.rosterShortcut', {keys: shortcutKeysHtml('roster')})}</li>
    <li>${t('help.assigning.anywhere')}</li>
</ul>

<h3 id="help-traits">${t('help.traits.title')}</h3>
<p>${t('help.traits.intro')}</p>

<h2 id="help-adventures">${t('help.adventures.title')}</h2>
<p>${t('help.adventures.intro')}</p>

<h3>${t('help.adventures.starting.title')}</h3>
<ol>
    <li>${t('help.adventures.starting.choose')}</li>
    <li>${t('help.adventures.starting.assign')}</li>
    <li>${t('help.adventures.starting.options')}</li>
</ol>
<p>${t('help.adventures.starting.upgrades')}</p>
<p>${t('help.adventures.starting.abort')}</p>

<h3 id="help-dice">${t('help.dice.title')}</h3>
<ul>
    <li>${t('help.dice.checks')}</li>
    <li>${t('help.dice.odds')}</li>
    <li>${t('help.dice.natural')}</li>
    <li>${t('help.dice.outcomes')}</li>
</ul>
<p>${t('help.dice.tooHard')}</p>

<h3>${t('help.adventures.after.title')}</h3>
<ul>
    <li>${t('help.adventures.after.report')}</li>
    <li>${t('help.adventures.after.claim')}</li>
    <li>${t('help.adventures.after.followUp')}</li>
    <li>${t('help.adventures.after.several')}</li>
    <li>${t('help.adventures.after.reroll')}</li>
</ul>

<h2 id="help-resources">${t('help.resources.title')}</h2>
<h3>${t('help.resources.resources.title')}</h3>
<p>${t('help.resources.resources.intro')}</p>

<h3 id="help-storage">${t('ui.general.storage')}</h3>
<p>${t('help.storage.intro')}</p>

<h3 id="help-money">${t('help.money.title')}</h3>
<p>${t('help.money.intro')}</p>

<h2 id="help-upkeep">${t('help.upkeep.title')}</h2>
<p>${t('help.upkeep.intro')}</p>
<ul>
    <li>${t('help.upkeep.beds')}</li>
    <li>${t('help.upkeep.food')}</li>
    <li>${t('help.upkeep.wages')}</li>
</ul>

<p>${t('help.upkeep.flee')}</p>

<h2 id="help-progress">${t('help.progress.title')}</h2>
<h3 id="help-innovations">${t('ui.general.innovations')}</h3>
<p>${t('help.innovations.intro')}</p>

<h3>${t('help.overworld.title')}</h3>
<p>${t('help.overworld.intro')}</p>

<h3>${t('help.newGame.title')}</h3>
<p>${t('help.newGame.intro')}</p>
<p>${t('help.newGame.prestige')}</p>

<h2 id="help-visitors">${t('help.visitors.title')}</h2>
<p>${t('help.visitors.intro')}</p>
<ul>
    <li>${t('help.visitors.offers')}</li>
    <li>${t('help.visitors.value')}</li>
    <li>${t('help.visitors.money')}</li>
    <li>${t('help.visitors.decisions')}</li>
    <li>${t('help.visitors.turnAway')}</li>
</ul>

<h2 id="help-controls">${t('help.controls.title')}</h2>
<h3>${t('help.camera.title')}</h3>
<ul>
    <li>${t('help.camera.pan')}</li>
    <li>${t('help.camera.keys')}</li>
    <li>${t('help.camera.zoom', {keys: shortcutKeysHtml('zoom')})}</li>
    <li>${t('help.camera.resetZoom', {keys: shortcutKeysHtml('resetZoom')})}</li>
    <li>${t('help.camera.touch')}</li>
</ul>

<h3>${t('help.shortcuts.title')}</h3>
<table class="help-keys">
    <thead>
        <tr><th>${t('help.shortcuts.key')}</th><th>${t('help.shortcuts.action')}</th></tr>
    </thead>
    <tbody>
        ${shortcutTableRowsHtml()}
    </tbody>
</table>

<h3>${t('help.windows.title')}</h3>
<ul>
    <li>${t('help.windows.drag')}</li>
    <li>${t('help.windows.pin')}</li>
    <li>${t('help.windows.minimize')}</li>
    <li>${t('help.windows.locate')}</li>
    <li>${t('help.windows.tooltips')}</li>
</ul>

<h3>${t('help.saving.title')}</h3>
<p>${t('help.saving.intro')}</p>

<h3>${t('ui.general.exportImport')}</h3>
<p>${t('help.exportImport.intro')}</p>

<h3>${t('ui.general.mods')}</h3>
<p>${t('help.mods.intro')}</p>

<h2 id="help-tips">${t('help.troubleshooting.title')}</h2>
<table class="help-keys help-diagnosis">
    <thead>
        <tr><th>${t('help.troubleshooting.symptom')}</th><th>${t('help.troubleshooting.check')}</th><th>${t('help.troubleshooting.see')}</th></tr>
    </thead>
    <tbody>
        <tr>
            <td>${t('help.troubleshooting.nothing.symptom')}</td>
            <td>${t('help.troubleshooting.nothing.check')}</td>
            <td><a href="#help-controls">${t('help.troubleshooting.nothing.shortcuts')}</a>, <a href="#help-assigning">${t('help.troubleshooting.nothing.assigning')}</a>, <a href="#help-storage">${t('ui.general.storage')}</a></td>
        </tr>
        <tr>
            <td>${t('help.troubleshooting.slow.symptom')}</td>
            <td>${t('help.troubleshooting.slow.check')}</td>
            <td><a href="#help-upkeep">${t('ui.general.upkeep')}</a></td>
        </tr>
        <tr>
            <td>${t('help.troubleshooting.money.symptom')}</td>
            <td>${t('help.troubleshooting.money.check')}</td>
            <td><a href="#help-upkeep">${t('ui.general.upkeep')}</a></td>
        </tr>
        <tr>
            <td>${t('help.troubleshooting.place.symptom')}</td>
            <td>${t('help.troubleshooting.place.check')}</td>
            <td><a href="#help-building">${t('ui.general.building')}</a></td>
        </tr>
        <tr>
            <td>${t('help.troubleshooting.adventure.symptom')}</td>
            <td>${t('help.troubleshooting.adventure.check')}</td>
            <td><a href="#help-dice">${t('help.troubleshooting.adventure.see')}</a></td>
        </tr>
        <tr>
            <td>${t('help.troubleshooting.wrong.symptom')}</td>
            <td>${t('help.troubleshooting.wrong.check')}</td>
            <td><a href="#help-footer">${t('help.troubleshooting.wrong.see')}</a></td>
        </tr>
        <tr>
            <td>${t('help.troubleshooting.content.symptom')}</td>
            <td>${t('help.troubleshooting.content.check')}</td>
            <td><a href="https://discord.gg/CxV8ftGfBZ" target="_blank">${t('help.troubleshooting.content.see')}</a></td>
        </tr>
    </tbody>
</table>

<h2 id="help-glossary">${t('help.glossary.title')}</h2>
<dl class="help-glossary">
    <dt>${t('help.glossary.assignment.term')}</dt>
    <dd>${t('help.glossary.assignment.definition')}</dd>
    <dt>${t('help.glossary.party.term')}</dt>
    <dd>${t('help.glossary.party.definition')}</dd>
    <dt>${t('help.glossary.buff.term')}</dt>
    <dd>${t('help.glossary.buff.definition')}</dd>
    <dt>${t('help.glossary.ruler.term')}</dt>
    <dd>${t('help.glossary.ruler.definition')}</dd>
    <dt>${t('help.glossary.tarte.term')}</dt>
    <dd>${t('help.glossary.tarte.definition')}</dd>
    <dt>${t('help.glossary.blueprint.term')}</dt>
    <dd>${t('help.glossary.blueprint.definition')}</dd>

</dl>

<p class="help-footer" id="help-footer">${t('help.footer')}</p>
        `;

        this.contentArea.innerHTML = enrichContentWithTooltips(content);
        this.contentArea.querySelectorAll('h2, h3, a, .no-enrichment').forEach((noEnrichment) => {
            noEnrichment.querySelectorAll('[data-tooltip-title], [data-tooltip], [data-tooltip-keys]').forEach((element) => {
                element.replaceWith(document.createTextNode(element.textContent));
            });
            noEnrichment.normalize();
        });
        this.populateGlossary();
        this.setupSearch();
    }

    populateGlossary() {
        const list = this.contentArea.querySelector('.help-glossary');
        if (!list)
            return;

        const entries = [];
        const children = Array.from(list.children);
        for (let index = 0; index < children.length; index++) {
            const term = children[index];
            if (term.tagName !== 'DT')
                continue;

            const definition = term.nextElementSibling;
            if (!definition || definition.tagName !== 'DD')
                continue;

            entries.push({name: term.textContent.trim(), description: definition.innerHTML});
        }

        const seen = new Set(entries.map(entry => entry.name.toLowerCase()));
        const addNames = (names, description, suffix = '') => {
            const displayNames = [];
            names.forEach((name, index) => {
                const trimmed = name.trim();
                const key = trimmed.toLowerCase();
                if (seen.has(key))
                    return;

                seen.add(key);
                displayNames.push(trimmed + (index === 0 ? suffix : ''));
            });

            if (displayNames.length)
                entries.push({name: displayNames.join(' / '), description: description || ''});
        };

        const addEntries = (items, {suffix = '', includeAliases = false} = {}) => {
            Object.values(items || {}).forEach((item) => {
                if (!item || !item.name)
                    return;

                addNames([item.name, ...(includeAliases ? (item.aliases || []) : [])], item.description, suffix);
            });
        };

        addEntries(TooltipEnrichments, {includeAliases: true});
        addEntries(Traits, {suffix: t('help.glossary.traitSuffix'), includeAliases: true});

        const tieredBuffIds = new Set();
        const tieredBuffTiers = new Map();
        Object.keys(Buffs).forEach((id) => {
            const match = id.match(/^(.*)-(\d+)$/);
            if (!match || !Buffs[match[1] + '-x'])
                return;

            const base = match[1];
            tieredBuffIds.add(id);
            if (!tieredBuffTiers.has(base))
                tieredBuffTiers.set(base, []);
            tieredBuffTiers.get(base).push(Number(match[2]));
        });
        tieredBuffTiers.forEach((tiers, base) => tieredBuffIds.add(base + '-x'));

        // Champion buffs come in many names but only a few effects, so group the
        // names that share an effect into one entry.
        const championBuffs = new Map();
        Object.entries(Buffs).forEach(([id, buff]) => {
            if (tieredBuffIds.has(id))
                return;

            if (!/champion/i.test(id)) {
                addNames([buff.name], buff.description, t('help.glossary.buffSuffix'));
                return;
            }

            const effect = buff.description || '';
            if (!championBuffs.has(effect))
                championBuffs.set(effect, []);
            championBuffs.get(effect).push(buff.name);
        });
        championBuffs.forEach((names, effect) => {
            addNames(names.sort((a, b) => a.localeCompare(b)), effect, t('help.glossary.buffSuffix'));
        });

        tieredBuffTiers.forEach((tiers, base) => {
            const baseBuff = Buffs[base + '-x'];
            const names = [baseBuff.name, ...tiers.sort((a, b) => a - b).map(tier => Buffs[base + '-' + tier].name)];
            addNames(names, baseBuff.description, t('help.glossary.buffSuffix'));
        });

        entries.sort((a, b) => a.name.localeCompare(b.name));

        list.replaceChildren();
        entries.forEach((entry) => {
            const term = document.createElement('dt');
            term.textContent = entry.name;
            const definition = document.createElement('dd');
            definition.innerHTML = entry.description;
            list.append(term, definition);
        });
    }

    setupSearch() {
        const input = this.contentArea.querySelector('#help-search-input');
        const status = this.contentArea.querySelector('.help-search-status');
        this.contentArea.querySelectorAll('ol').forEach((list) => {
            Array.from(list.children)
                .filter(child => child.tagName === 'LI')
                .forEach((item, index) => item.setAttribute('value', index + 1));
        });
        const tocLinks = Array.from(this.contentArea.querySelectorAll('.help-toc a[href^="#help-"]'));
        const headings = Array.from(this.contentArea.querySelectorAll('h2[id^="help-"]'));

        const sections = headings.map((heading) => {
            const nodes = [heading];
            const textNodes = [heading];
            let node = heading.nextElementSibling;
            while (node && node.tagName !== 'H2') {
                textNodes.push(node);
                if (!node.classList.contains('help-footer'))
                    nodes.push(node);
                node = node.nextElementSibling;
            }

            return {
                heading: heading,
                nodes: nodes,
                tocItem: tocLinks.find(link => link.getAttribute('href') === '#' + heading.id)?.closest('li'),
                text: textNodes.map(element => element.textContent).join(' ').toLowerCase()
            };
        });

        const clearHighlights = () => {
            const parents = new Set();

            this.contentArea.querySelectorAll('mark.help-search-highlight').forEach((mark) => {
                const parent = mark.parentNode;
                if (!parent)
                    return;

                parent.replaceChild(document.createTextNode(mark.textContent), mark);
                parents.add(parent);
            });

            parents.forEach(parent => parent.normalize());
            this.contentArea.querySelectorAll('.help-search-match').forEach(element => element.classList.remove('help-search-match'));
        };

        const highlightMatches = (root, regex) => {
            const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
            const textNodes = [];
            let node;

            while ((node = walker.nextNode())) {
                if (node.nodeValue.trim() !== '' && !node.parentElement?.closest('.help-search'))
                    textNodes.push(node);
            }

            textNodes.forEach((textNode) => {
                const text = textNode.nodeValue;
                const fragment = document.createDocumentFragment();
                let lastIndex = 0;
                let match;
                let found = false;

                regex.lastIndex = 0;
                while ((match = regex.exec(text)) !== null) {
                    found = true;

                    if (match.index > lastIndex)
                        fragment.appendChild(document.createTextNode(text.slice(lastIndex, match.index)));

                    const mark = document.createElement('mark');
                    mark.className = 'help-search-highlight';
                    mark.textContent = match[0];
                    fragment.appendChild(mark);

                    lastIndex = match.index + match[0].length;
                    if (match[0].length === 0)
                        regex.lastIndex++;
                }

                if (!found)
                    return;

                if (lastIndex < text.length)
                    fragment.appendChild(document.createTextNode(text.slice(lastIndex)));

                textNode.replaceWith(fragment);
            });
        };

        const isHeading = (node) => node.tagName === 'H2' || node.tagName === 'H3';
        const containsQuery = (node, query) => node.textContent.toLowerCase().includes(query);

        const glossaryEntries = Array.from(this.contentArea.querySelectorAll('.help-glossary > dt'));
        const showAllGlossaryEntries = () => {
            glossaryEntries.forEach((term) => {
                term.hidden = false;
                const definition = term.nextElementSibling;
                if (definition?.tagName === 'DD')
                    definition.hidden = false;
            });
        };
        const filterGlossaryEntries = (query) => {
            let matches = 0;

            glossaryEntries.forEach((term) => {
                const definition = term.nextElementSibling;
                const entryMatches = containsQuery(term, query) ||
                    (definition?.tagName === 'DD' && containsQuery(definition, query));

                term.hidden = !entryMatches;
                if (definition?.tagName === 'DD')
                    definition.hidden = !entryMatches;

                if (entryMatches)
                    matches++;
            });

            return matches;
        };

        const applyFilter = () => {
            const query = input.value.trim().toLowerCase();
            const regex = query === '' ? null : new RegExp(query.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi');
            let matches = 0;

            clearHighlights();
            showAllGlossaryEntries();

            sections.forEach((section) => {
                const sectionMatches = query === '' || section.text.includes(query);

                if (section.tocItem)
                    section.tocItem.hidden = !sectionMatches;

                if (!sectionMatches) {
                    section.nodes.forEach(node => node.hidden = true);
                    return;
                }

                matches++;

                if (query === '') {
                    section.nodes.forEach(node => node.hidden = false);
                    return;
                }

                const blockMatches = section.nodes.map(node => !isHeading(node) && containsQuery(node, query));
                const headingMatches = section.nodes.map(node => isHeading(node) && containsQuery(node, query));

                const visibleHeadings = section.nodes.map((node, index) => {
                    if (node.tagName === 'H2')
                        return true;
                    if (node.tagName !== 'H3')
                        return false;
                    if (headingMatches[index])
                        return true;

                    for (let next = index + 1; next < section.nodes.length && !isHeading(section.nodes[next]); next++) {
                        if (blockMatches[next])
                            return true;
                    }

                    return false;
                });

                const sectionHeadingMatches = headingMatches[0];
                let insideMatchingHeading = false;
                section.nodes.forEach((node, index) => {
                    if (sectionHeadingMatches) {
                        node.hidden = false;
                    }
                    else if (node.tagName === 'H2') {
                        insideMatchingHeading = false;
                        node.hidden = false;
                    }
                    else if (node.tagName === 'H3') {
                        insideMatchingHeading = headingMatches[index];
                        node.hidden = !visibleHeadings[index];
                    }
                    else if (node.classList.contains('help-glossary')) {
                        node.hidden = filterGlossaryEntries(query) === 0;
                    }
                    else {
                        node.hidden = !(blockMatches[index] || insideMatchingHeading);
                    }

                    if (!node.hidden)
                        highlightMatches(node, regex);
                });

                section.heading.classList.add('help-search-match');
                if (section.tocItem) {
                    section.tocItem.classList.add('help-search-match');
                    highlightMatches(section.tocItem, regex);
                }
            });

            if (query === '')
                status.textContent = '';
            else if (matches === 1)
                status.textContent = t('help.search.matchOne');
            else if (matches > 1)
                status.textContent = t('help.search.matchMany', {count: matches});
            else
                status.textContent = t('help.search.matchNone');

            this.updateContentHeight();
        };

        input.addEventListener('input', applyFilter);

        input.addEventListener('keydown', (event) => {
            if (event.key !== 'Escape')
                return;

            event.stopPropagation();
            input.value = '';
            applyFilter();
        });

        this.contentArea.addEventListener('click', (event) => {
            if (!event.target.closest('a') || input.value.trim() === '')
                return;

            input.value = '';
            applyFilter();
        });
    }

    getTitle() {
        return t('help.title');
    }
}


function focusHelpSearch(element) {
    queueMicrotask(() => element.contentArea.querySelector('#help-search-input')?.focus());
}

function openHelp() {
    const existing = Array.from(getUIElementsOfType('UiElementHelp'));
    if (existing.length) {
        if (existing[0].isMinimized)
            existing[0].behaviors.get('minimize').toggleMinimize();
        existing[0].focus();
        focusHelpSearch(existing[0]);
        return;
    }

    const element = createUIElement(UiElementHelp, {id: 'ui-element-help'});
    focusHelpSearch(element);
}

document.addEventListener('OnGameStart', () => {
    document.getElementById('bottomscreen-btn-help').addEventListener('click', openHelp);
}, {once: true});

// Opened by the hotkeys H and Tab
document.addEventListener('keydown', (event) => {
    if (event.ctrlKey || event.metaKey || event.altKey)
        return;

    if (!eventMatchesShortcut(event, 'help'))
        return;

    const activeElement = document.activeElement;
    if (
        activeElement.tagName === 'INPUT' ||
        activeElement.tagName === 'TEXTAREA' ||
        activeElement.isContentEditable
    ) {
        return;
    }

    event.preventDefault();
    openHelp();
});


document.addEventListener('OnGameStartLate', function() {
    restorePinnedUIElements(UiElementHelp);
}, { once: true });
