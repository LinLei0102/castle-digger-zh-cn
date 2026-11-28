import {UIElement, createUIElement, restorePinnedUIElements, enrichContentWithTooltips} from './ui-element.f1830a9ffb6a.js';
import {Adventures, Buildings, CurrentDay, Persons, PersonSkillMax} from './state.db96310d5d48.js';
import {createImage} from './ui-html.deb034b8b25e.js';
import {calculateWage, traitLabel} from "./person-system.f4ea6dae0347.js";
import {PrefabPersons, Buffs, BUILDING_SKILL_LABELS, FORAGING_SKILL_LABELS, WORKING_SKILL_LABELS} from './_game-data.edf2159c5424.js';
import {t} from './i18n.a04ffa4ca42e.js';

const DEFAULT_WIDTH = Math.min(window.innerWidth * 0.9, 400);
const topscreenBar = document.querySelector("#topscreen-bar");

class UIElementPersonProfile extends UIElement {
    constructor(options = {}) {
        super({
            width: DEFAULT_WIDTH,
            minWidth: 75,
            minHeight: 125,
            draggable: true,
            resizable: true,
            minimizable: true,
            pinnable: true,
            closable: true,
            locatable: true,
            contentClass: 'person-profile',
            ...options
        });

        this.person = Persons[options.contentState.personId];
        this.contentState = options.contentState;


        this.setupContent();
        window.UIPositionManager.constrainUIelement(this);

        this._onPersonChanged = this._onPersonChanged.bind(this);
        this._checkForClicks = this._checkForClicks.bind(this);
        document.addEventListener('OnPersonSkillsChanged', this._onPersonChanged);
        document.addEventListener('OnPersonSkillBuffsApplied', this._onPersonChanged);
        document.addEventListener('OnPersonSkillBuffsAppliedBulk', this._onPersonChanged);
        document.addEventListener('OnPersonReportStyleChanged', this._onPersonChanged);
        document.addEventListener('OnPersonPortraitChanged', this._onPersonChanged);
        document.addEventListener('OnPersonAssignedAsWorker', this._onPersonChanged);
        document.addEventListener('OnPersonAssignedAsAdventurer', this._onPersonChanged);
        document.addEventListener('OnPersonUnassigned', this._onPersonChanged);
        document.addEventListener('OnPersonRemoved', this._onPersonChanged);
        document.addEventListener('OnPersonColorChange', this._onPersonChanged);

        this._onRelevantContextChanged = this._onRelevantContextChanged.bind(this);
        document.addEventListener('OnNewDay', this._onRelevantContextChanged);

        this.contentArea.addEventListener('click', this._checkForClicks);
    }

    setupContent() {
        if (!this.person)
            return;

        const personImg = createImage(this.person.imageName, "profile-person-portrait", "", {bgColor: this.person.bgColor});
        this.setTitle(this.person.name);
        const personCanLeave = !this.person.specialTraits.includes('undead');

        const content = `
            <div class="top-area">
                <figure class="person-assignment-token clone-draggable" data-tooltip-keys="@person" data-prefab-id="${this.person.prefabId}" data-tooltip-no-undock="true">
                    ${personImg}
                </figure>
                <button class="profile-action profile-action-color-picker" data-person-id="${this.person.prefabId}" data-tooltip="${t('ui.person.changeColor')}">
                    <svg xmlns="http://www.w3.org/2000/svg" height="24px" viewBox="0 -960 960 960" width="24px" fill="#e8eaed"><path d="M240-120q-45 0-89-22t-71-58q26 0 53-20.5t27-59.5q0-50 35-85t85-35q50 0 85 35t35 85q0 66-47 113t-113 47Zm0-80q33 0 56.5-23.5T320-280q0-17-11.5-28.5T280-320q-17 0-28.5 11.5T240-280q0 23-5.5 42T220-202q5 2 10 2h10Zm230-160L360-470l358-358q11-11 27.5-11.5T774-828l54 54q12 12 12 28t-12 28L470-360Zm-190 80Z"/></svg>
                </button>
                <div class="flavor-text">${this.person.invisibleTags?.includes('dungeonZombie') ? t('ui.person.zombieFlavor', {name: this.person.name}) : this.person.flavorText}${getJoinDayLabel(this.person)}${createIconsForInvisibleTags(this.person.invisibleTags, personCanLeave)}</div>
            </div>
            <hr/>
            <div class="flavor-skills-box">
                <div>
                    <span class="small-heading">${t('ui.person.beforeTheBurn')}</span>
                    <span class='profession'>${this.person.invisibleTags?.includes('dungeonZombie') ? t('ui.general.unknown') : this.person.profession}</span>
                </div>
                <div class="report-style">
                    <span class="small-heading">${t('ui.person.mentalState')}</span>
                    <span data-tooltip-title='${t('ui.person.mentalStateTitle')}' data-tooltip='${t('ui.person.mentalStateHelp')}'>${getReportStyleLabel(this.person.reportStyle)}</span>
                </div>
            </div>
            <div class="assignment-box">
                <span class="small-heading">${t('ui.person.assignment')}</span>
                <span class='current-assignment'>${getAssignmentLabel(this.person)}</span>
            </div>
            <div class="skills">${enrichContentWithTooltips(createSkillsTraitsWagesDOM(this.person))}</div>
            <div class="buffs">${enrichContentWithTooltips(createBuffsDOM(this.person))}</div>
            <div class="actions">${createActionsDOM(this.person)}</div>
        `;

        this.replaceContent(content);
    }

    _checkForClicks(event) {
        // The break seal is a button element itself, so it has to be checked before the generic button branch below.
        // Otherwise, it would be swallowed by the OnUIElementBtn dispatch instead of being removed.
        const shield = event.target.closest('.button-shield');
        if (shield) {
            shield.remove();
            return;
        }

        const btn = event.target.tagName === 'button' || event.target.closest('button');
        if (btn) {
            document.dispatchEvent(new CustomEvent('OnUIElementBtn', {detail: {target: btn}}));
            // this.close();
            return;
        }
    }

    _onPersonChanged(event) {
        if (event.detail?.person?.prefabId === this.contentState.personId) {
            this.setupContent();
        }
        else if (event.detail?.personId === this.contentState.personId) {
            this.setupContent();
        }
        else if (event.detail?.prefabId === this.contentState.personId) {
            this.setupContent();
        }
        /* A batch, which stands for a walk over the whole cast rather than for one
         * person: the profile is open for one of them, so it is that one it is
         * looking for in the list. */
        else if (Array.isArray(event.detail?.prefabIds) && event.detail.prefabIds.includes(this.contentState.personId)) {
            this.setupContent();
        }
    }

    _onRelevantContextChanged() {
        this.setupContent();
    }

    onDestroy() {
        document.removeEventListener('OnPersonSkillsChanged', this._onPersonChanged);
        document.removeEventListener('OnPersonSkillBuffsApplied', this._onPersonChanged);
        document.removeEventListener('OnPersonSkillBuffsAppliedBulk', this._onPersonChanged);
        document.removeEventListener('OnPersonReportStyleChanged', this._onPersonChanged);
        document.removeEventListener('OnPersonPortraitChanged', this._onPersonChanged);
        document.removeEventListener('OnPersonAssignedAsWorker', this._onPersonChanged);
        document.removeEventListener('OnPersonAssignedAsAdventurer', this._onPersonChanged);
        document.removeEventListener('OnPersonUnassigned', this._onPersonChanged);
        document.removeEventListener('OnPersonRemoved', this._onPersonChanged);
        document.removeEventListener('OnPersonColorChange', this._onPersonChanged);

        document.removeEventListener('OnNewDay', this._onRelevantContextChanged);
        this.contentArea.removeEventListener('click', this._checkForClicks);
    }

    onLocate() {
        if (this.person.assignment === 'pending') {
            const gate = document.querySelector(`[data-structure-id="overworld-structure-gate"]`);
            if (gate) {
                this.behaviors.get('locate').locateElement(gate);
                this.behaviors.get('locate').highlightElement(gate);
            }
            return;
        }

        if (Adventures[this.person.assignment]) {
            const camp = document.querySelector(`[data-structure-id="overworld-structure-camp"]`);
            if (camp) {
                this.behaviors.get('locate').locateElement(camp);
                this.behaviors.get('locate').highlightElement(camp);
            }
            return;
        }

        if (this.person.assignment !== null)
            this.behaviors.get('locate').locateElement(this.person.Element);

        if (Buildings[this.person.assignment]) {
            this.behaviors.get('locate').highlightElement(Buildings[this.person.assignment].Element, true);
        }
        else {
            this.behaviors.get('locate').highlightElement(this.person.Element.querySelector('img'));
            topscreenBar.classList.remove("minimized");
            topscreenBar.classList.remove('menu-resources');
            topscreenBar.classList.add('menu-people');
        }
    }

    getTitle() {
        return t('ui.person.profileTitle');
    }
}

document.addEventListener('OnExistingPersonRecreated', (event) => {
    const person = event.detail.person;
    person.Element.addEventListener('click', (event) => {
        createUIElement(UIElementPersonProfile, {
            x: window.innerWidth - event.clientX - DEFAULT_WIDTH,
            y: event.clientY,
            contentState: {
                personId: person.prefabId
            }
        });
    });
});


document.addEventListener('OnUIElementPersonProfileRequested', (event) => {
    const person = Persons[event.detail.prefabId];
    if (!person)
        return;
    const x = event.detail.x || 0;
    const y = event.detail.y || 0;
    createUIElement(UIElementPersonProfile, {
        x: window.innerWidth - x - DEFAULT_WIDTH - 15,
        y: y + 15,
        contentState: {
            personId: person.prefabId
        }
    });
});


// When undocking a person, no regular undocked element is created by ui-element-undocked-Tooltip.js.
// Instead, this UIElementPersonProfile is created.
document.addEventListener('OnTooltipUndockingRequest', (event) => {
    const person = Persons[event.detail.prefabId];
    if (!person)
        return;
    const x = event.detail.x || 0;
    const y = event.detail.y || 0;
    createUIElement(UIElementPersonProfile, {
        x: window.innerWidth - x - DEFAULT_WIDTH - 15,
        y: y + 15,
        contentState: {
            personId: person.prefabId
        }
    });
});

// Restore pinned UI elements of this class on initialization
document.addEventListener('OnGameStartLate', function() {
    restorePinnedUIElements(UIElementPersonProfile);
}, { once: true });


function getReportStyleLabel(reportStyle) {
    switch (reportStyle) {
        case 'first-person':
            return t('ui.person.reportStyle.royal');
        case 'cursed-animal':
            return t('ui.person.reportStyle.feral');
        case 'zombie':
            return t('ui.person.reportStyle.dulled');
        case 'default':
            return t('ui.person.reportStyle.ordinary');
        default:
            return String(reportStyle).charAt(0).toUpperCase() + String(reportStyle).slice(1);
    }
}

function getJoinDayLabel(person) {
    if (person.prefabId === 'ruler-0')
        return t('ui.person.rulerJoinDays', {days: CurrentDay});
    else
        return t('ui.person.joinedDaysAgo', {days: CurrentDay - person.joinDay})
}

function getAssignmentLabel(person) {
    if (!person.assignment)
        return t('ui.general.idle');
    else if (Buildings[person.assignment]) {
        const building = Buildings[person.assignment];
        const coords = building.buildingOriginX + ',' + building.buildingOriginY;
        return `<span data-tooltip-keys="@building" data-prefab-id="${building.prefabId}" data-coords="${coords}">${building.name} [${coords}]</span>`;
    }
    else if (Adventures[person.assignment])
        return `<span>${Adventures[person.assignment].currentName}</span>`;
    else if (person.assignment === 'removed')
        return t('ui.general.unknown');
    else if (person.assignment === 'pending')
        return t('ui.person.waitingAtGate');
}

function createIconsForInvisibleTags(invisibleTags, personCanLeave) {
    if (!invisibleTags)
        return '';
    let tagIconsHtml = '<br/>';
    invisibleTags.forEach(tag => {
        switch (tag) {
            case 'canNotLevel':
                tagIconsHtml += `<svg class="invisible-tag-icon" data-tooltip="${t('ui.person.tag.cannotLevel')}" xmlns="http://www.w3.org/2000/svg" height="20px" viewBox="0 -960 960 960" width="20px" fill="#808080"><path d="M192-288v-120h576v120H192Zm0-264v-120h576v120H192Z"/></svg>`;
                break;
            case 'canNotBeBuffed':
                tagIconsHtml += `<svg class="invisible-tag-icon" data-tooltip="${t('ui.person.tag.cannotBuff')}" xmlns="http://www.w3.org/2000/svg" height="20px" viewBox="0 -960 960 960" width="20px" fill="#808080"><path d="M480-96 216-360l51-51 177 177v-294h72v294l177-177 51 51L480-96Zm-36-504v-120h72v120h-72Zm0-192v-72h72v72h-72Z"/></svg>`;
                break;
            case 'canNotAdventureAlone':
                tagIconsHtml += `<svg class="invisible-tag-icon" data-tooltip="${t('ui.person.tag.cannotAdventureAlone')}" xmlns="http://www.w3.org/2000/svg" height="20px" viewBox="0 -960 960 960" width="20px" fill="#808080"><path d="m298-96 93-476-79 34v106h-72v-154l185-78q10-4 19.5-6t18.5-2q26 0 46 11.5t34 31.5l9 13q23 35 51.5 73.5T720-504v72q-65 0-115.5-24T527-522l-21 114 70 70v242h-72v-215l-73-56-62 271h-71Zm230-600q-35 0-59.5-24.5T444-780q0-35 24.5-59.5T528-864q35 0 59.5 24.5T612-780q0 35-24.5 59.5T528-696Z"/></svg>`;
                break;
            case 'willLeaveIfUnderpaid':
                if (personCanLeave)
                    tagIconsHtml += `<svg class="invisible-tag-icon" data-tooltip="${t('ui.person.tag.leaveUnderpaid')}" xmlns="http://www.w3.org/2000/svg" height="20px" viewBox="0 -960 960 960" width="20px" fill="#808080"><path d="M349-144q-85 0-145-60t-60-145q0-35 11.5-68t32.5-60l130-165-72-174h468l-73 174 131 165q21 27 32.5 60t11.5 68q0 85-60 145t-145 60H349Zm131-180q-35 0-59.5-24.5T396-408q0-35 24.5-59.5T480-492q35 0 59.5 24.5T564-408q0 35-24.5 59.5T480-324Zm-96-348h192l30-72H354l30 72Zm-35 456h262q55 0 94-39t39-94q0-23-7.5-44T715-432L583-600H377L245-432q-14 18-21.5 39t-7.5 44q0 55 39 94t94 39Z"/></svg>`;
                break;
            case 'willLeaveIfSubjectSoldIntoSlavery':
                if (personCanLeave)
                    tagIconsHtml += `<svg class="invisible-tag-icon" data-tooltip="${t('ui.person.tag.leaveImmoral')}" xmlns="http://www.w3.org/2000/svg" height="20px" viewBox="0 -960 960 960" width="20px" fill="#808080"><path d="m816-245-72-72v-415q0-15.3 10.29-25.65Q764.58-768 779.79-768t25.71 10.35Q816-747.3 816-732v487ZM360-701l-72-72v-7q0-15.3 10.29-25.65Q308.58-816 323.79-816t25.71 10.35Q360-795.3 360-780v79Zm152 152-72-72v-255q0-15.3 10.29-25.65Q460.58-912 475.79-912t25.71 10.35Q512-891.3 512-876v327Zm152 79h-72v-358q0-15.3 10.29-25.65Q612.58-864 627.79-864t25.71 10.35Q664-843.3 664-828v358Zm57 333L360-498v225l-167-99 201 243q4 4 8.5 6.5t9.5 2.5h260q17 0 29-4.5t20-12.5ZM412-48q-21.95 0-40.98-9Q352-66 338-83L48-434l27-28q17-17 41.5-20.5T162-473l126 74v-171L90-768l51-51 712 712-51 51-32-31q-9 11-34 25t-64 14H412Zm128-270Zm52-152Z"/></svg>`;
                break;
            case 'willLeaveIfHungry':
                if (personCanLeave)
                    tagIconsHtml += `<svg class="invisible-tag-icon" data-tooltip="${t('ui.person.tag.leaveHungry')}" xmlns="http://www.w3.org/2000/svg" height="20px" viewBox="0 -960 960 960" width="20px" fill="#808080"><path d="M252-96v-389q-48-12-78-51.01-30-39-30-87.99v-240h72v216h36v-216h72v216h36v-216h72v240q0 48.99-30 87.99Q372-497 324-485v389h-72Zm372 0v-354q-53-17-86.5-74.08Q504-581.17 504-653.64 504-742 549.5-803 595-864 660-864t110.5 61Q816-742 816-653.55 816-581 782.5-524 749-467 696-450.26V-96h-72Z"/></svg>`;
                break;
            case 'dungeonZombie':
                tagIconsHtml += `<svg class="invisible-tag-icon" data-tooltip="${t('ui.person.tag.zombie')}" xmlns="http://www.w3.org/2000/svg" height="20px" viewBox="0 -960 960 960" width="20px" fill="#808080"><path d="M428-360q0-72 14.5-107.5T503-543q43-37 58-59.5t15-50.5q0-38-27-62.5T480-740q-37 0-65 23t-40 63l-96-40q21-66 76.5-106T480-840q89 0 145 51.5T681-656q0 42-18.5 76.5T596-500q-41 38-50.5 60.5T535-360H428Zm52 216q-30 0-51-21t-21-51q0-30 21-51t51-21q30 0 51 21t21 51q0 30-21 51t-51 21Z"/></svg>`;
                break;
            default:
                console.warn('unknown invisibleTag', tag);
                return '';
        }
    });
    return tagIconsHtml;
}

function createSkillsTraitsWagesDOM(person) {
    const baseComparisonBuilder = baseSkillComparison(person.skillBuilder, person.skillBuilderBase);
    const baseComparisonForager = baseSkillComparison(person.skillForager, person.skillForagerBase);
    const baseComparisonWorker = baseSkillComparison(person.skillWorker, person.skillWorkerBase);
    const baseComparisonWage = baseSkillComparison(calculateWage(person.prefabId), person.wage);
    const baseComparisonHunger = baseSkillComparison(PrefabPersons[person.prefabId].hunger, person.hunger);

    let specialTraits = "";
    if (person.specialTraits) {
        for (let i = 0; i < person.specialTraits.length; i++) {
            const traitId = person.specialTraits[i];
            // It's to be expected that players will use the customization feature to get rid of unwanted portraits.
            // I will not stop them. But the corresponding traits should be renamed.
            let options = {};
            if (person.prefabId === 'ruler-0') {
                if (traitId === 'undead' && !person.imageName.includes('undead'))
                    options = {variant: 'brain'};
                else if (traitId === 'animal' && !person.imageName.includes('animal'))
                    options = {variant: 'heart'};
            }
            specialTraits += `<div class="skill special-trait">${traitLabel(traitId, options)}</div>`;
        }
    }

    // Calculate detailed skill breakdowns
    const builderBreakdown = calculateSkillBreakdown(person, 'skillBuilder', person.skillBuilderBase);
    const foragerBreakdown = calculateSkillBreakdown(person, 'skillForager', person.skillForagerBase);
    const workerBreakdown = calculateSkillBreakdown(person, 'skillWorker', person.skillWorkerBase);

    person.wage = calculateWage(person.prefabId);

    const builderFlavorText = person.name + ' ' + BUILDING_SKILL_LABELS[Math.min(Math.round(person.skillBuilder), BUILDING_SKILL_LABELS.length - 1)];
    const foragerFlavorText = person.name + ' ' + FORAGING_SKILL_LABELS[Math.min(Math.round(person.skillForager), FORAGING_SKILL_LABELS.length - 1)];
    const workerFlavorText = person.name + ' ' + WORKING_SKILL_LABELS[Math.min(Math.round(person.skillWorker), WORKING_SKILL_LABELS.length - 1)];

    const html = `
        <div class='skill-wrap'>
            <div class="small-heading">${t('ui.person.skills')}:</div>
            <div class='skill-builder'>
                <img src='../images/icon-build.svg' class='person-skill-icon'>
                <span class='person-skill-label'>${t('ui.person.build')}:</span><span class='align-right base-comparison-${baseComparisonBuilder}'>${person.skillBuilder}</span>
                <span class='skill-breakdown' data-tooltip='<span class="flavor-text">${builderFlavorText}</span><br/>${`${t('ui.person.baseLevel')}: <span class="align-right">${person.skillBuilderBase}/${PersonSkillMax}</span><br/>` + builderBreakdown.buffNames}' data-tooltip-title='${person.name}: ${t('ui.person.buildBuffs')}'>${builderBreakdown.calculation}</span>
            </div>
            <div class='skill-forager'>
                <img src='../images/icon-forage.svg' class='person-skill-icon'>
                <span class='person-skill-label'>${t('ui.person.forage')}:</span><span class='align-right base-comparison-${baseComparisonForager}'>${person.skillForager}</span>
                <span class='skill-breakdown' data-tooltip='<span class="flavor-text">${foragerFlavorText}</span><br/>${`${t('ui.person.baseLevel')}: <span class="align-right">${person.skillForagerBase}/${PersonSkillMax}</span><br/>` + foragerBreakdown.buffNames}' data-tooltip-title='${person.name}: ${t('ui.person.forageBuffs')}'>${foragerBreakdown.calculation}</span>
            </div>        
            <div class='skill-worker'>
                <img src='../images/icon-work.svg' class='person-skill-icon'>
                <span class='person-skill-label'>${t('ui.person.work')}:</span><span class='align-right base-comparison-${baseComparisonWorker}'>${person.skillWorker}</span>
                <span class='skill-breakdown' data-tooltip='<span class="flavor-text">${workerFlavorText}</span><br/>${`${t('ui.person.baseLevel')}: <span class="align-right">${person.skillWorkerBase}/${PersonSkillMax}</span><br/>` + workerBreakdown.buffNames}' data-tooltip-title='${person.name}: ${t('ui.person.workBuffs')}'>${workerBreakdown.calculation}</span>
            </div>        
        </div>        
        ${specialTraits.length > 0 ? `
                <div class="small-heading">${t('ui.person.traits')}:</div>
                <div class="skill-wrap">
                    <div class="special-traits">${specialTraits}</div>
                </div>
        ` : ''}
        <div class="small-heading">${t('ui.person.wages')}:</div>
        <div class='skill-wrap'>
            <div class='skill skill-wage'>Denar: <span class='align-right base-comparison-${baseComparisonWage}'>${person.wage}</span></div>
            <div class='skill skill-hunger'>${t('ui.person.food')}: <span class='align-right base-comparison-${baseComparisonHunger}'>${person.hunger}</span></div>
        </div>`;
    return html;
}

function calculateSkillBreakdown(person, skillProperty, baseSkill) {
    const skillPropertyMap = {
        'skillBuilder': 0,
        'skillForager': 1,
        'skillWorker': 2
    };
    const skillIndex = skillPropertyMap[skillProperty];
    if (skillIndex === undefined) return { calculation: '', buffNames: '' };

    let totalAdditives = 0;
    let totalMultiplicatives = 0;
    let affectingBuffs = [];

    // Process all buffs for this person
    if (person.buffs && person.buffs.length > 0) {
        for (let i = 0; i < person.buffs.length; i++) {
            const buffId = person.buffs[i];
            const buff = Buffs[buffId];
            if (!buff) continue;

            // Skip if buff is not applicable to this person
            if (buff.notApplicable && person.specialTraits) {
                let skip = false;
                for (let j = 0; j < buff.notApplicable.length; j++) {
                    if (person.specialTraits.includes(buff.notApplicable[j])) {
                        skip = true;
                        break;
                    }
                }
                if (skip) continue;
            }

            // Check if this buff affects the current skill
            const propertyIndex = buff.properties.indexOf(skillProperty);
            if (propertyIndex === -1) continue; // This buff doesn't affect this skill

            const addition = buff.additions?.[propertyIndex] || 0;
            const multiplier = buff.multiplierBonuses?.[propertyIndex] || 0;

            // Only add to affecting buffs if it actually affects this skill
            if (addition !== 0 || multiplier !== 0) {
                let buffEffect = `<span class="align-left">${buff.name}:</span>`;
                let effects = [];

                if (addition !== 0) {
                    if (addition > 0) {
                        effects.push(`+${addition.toFixed(1)}`);
                    } else {
                        effects.push(`${addition.toFixed(1)}`);
                    }
                }

                if (multiplier !== 0) {
                    if (multiplier > 0) {
                        effects.push(`+${(multiplier * 100).toFixed(0)}%`);
                    } else {
                        effects.push(`${(multiplier * 100).toFixed(0)}%`);
                    }
                }

                if (effects.length > 0) {
                    buffEffect += `<span class="align-right"> ${effects.join(', ')}</span>`;
                }
                affectingBuffs.push(buffEffect);
            }

            // Sum all additives and multiplicatives
            totalAdditives += addition;
            totalMultiplicatives += multiplier;
        }
    }

    // Format the breakdown string
    let breakdown = `(${baseSkill}`;
    if (totalAdditives >= 0) {
        breakdown += ` + ${totalAdditives.toFixed(1)})`;
    } else {
        breakdown += ` - ${Math.abs(totalAdditives).toFixed(1)})`;
    }
    breakdown += ` × ${(1 + totalMultiplicatives).toFixed(2)}`;
    breakdown += '&nbsp;=&nbsp;';

    // Create buff names tooltip
    const buffNames = affectingBuffs.length > 0 ? affectingBuffs.join('<br/>') : t('ui.person.noBuffs');

    return {
        calculation: breakdown,
        buffNames: buffNames
    };
}

function baseSkillComparison (currentSkill, baseSkill) {
    let result = "same";
    if (baseSkill > currentSkill)
        result = "worse";
    else if (baseSkill < currentSkill)
        result = "better";
    return result;
}

function createBuffsDOM(person) {
    if (!person.buffs)
        return '';

    let buffDisplay = person.buffs.length > 0 && `<div class="small-heading">${t('ui.person.affectedBy')}:</div>` || '';

    if (person.buffs.length > 0)
        buffDisplay += `<span class="buff-list-header"></span>`;

    // Sort buffs alphabetically by their name
    const sortedBuffs = [...person.buffs].sort((a, b) => {
        const buffA = Buffs[a];
        const buffB = Buffs[b];
        return buffA.name.localeCompare(buffB.name);
    });

    for (let i = 0; i < sortedBuffs.length; i++) {
        const buff = Buffs[sortedBuffs[i]];
        buffDisplay += `<div class="buff ${sortedBuffs[i]} positive-${buff.positive} ${buff.globalBuff ? 'global-buff' : ''}">${buff.name}</div>`;
    }

    return buffDisplay;
}

function createActionsDOM(person) {
    let actionsDOM = '';
    if (person.buffs.includes('underpaid'))
        actionsDOM += `<button class="push-button profile-action profile-action-payout" data-person-id="${person.prefabId}" data-tooltip="${t('ui.person.payoutDuesTooltip', {wage: person.wage})}" data-tooltip-title="${t('ui.person.payoutDues')}"><span>${t('ui.person.payoutDues')}</span></button>`;
    if (person.buffs.includes('imprisoned'))
        actionsDOM += `<button class="push-button profile-action profile-action-emancipate" data-person-id="${person.prefabId}" data-tooltip="${t('ui.person.emancipateTooltip')}" data-tooltip-title="${t('ui.person.emancipate')}"><span>${t('ui.person.emancipate')}</span></button>`;
    if (person.assignment === null && person.prefabId !== 'ruler-0')
        actionsDOM += `<button class="push-button profile-action profile-action-banish" data-person-id="${person.prefabId}" data-tooltip="${t('ui.person.banishTooltip')}" data-tooltip-title="${t('ui.person.banishForever')}"><span>${t('ui.person.banishForever')}</span></button><button class="button-shield">${t('ui.options.import.seal')}<small>(${t('ui.person.banishForever')})</small></button>`;

    return actionsDOM;
}

document.addEventListener('OnUIElementBtn', (event) => {
    const btn = event.detail.target.closest('.profile-action') || event.detail.target.closest('.profile-action');
    if (!btn)
        return;

    if (btn.classList.contains('profile-action-payout'))
        document.dispatchEvent(new CustomEvent('OnPersonRequestIndividualWagePayout', {detail: {personId: btn.dataset.personId}}));
    else if (btn.classList.contains('profile-action-emancipate'))
        document.dispatchEvent(new CustomEvent('OnPersonRequestEmancipation', {detail: {personId: btn.dataset.personId}}));
    else if (btn.classList.contains('profile-action-banish'))
        document.dispatchEvent(new CustomEvent('OnPersonRequestBanish', {detail: {personId: btn.dataset.personId}}));
});