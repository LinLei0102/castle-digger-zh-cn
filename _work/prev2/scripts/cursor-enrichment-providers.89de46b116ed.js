import {Adventures, Buildings, CurrentResources, Persons} from './state.db96310d5d48.js';
import {PrefabBuildings, Resources, decodeGameDataText} from './_game-data.edf2159c5424.js';
import {resourceIcon} from './ui-html.deb034b8b25e.js';
import {getConstructionTimeAtDepth} from './building-rules-economy.d6949d99d4f3.js';
import {getBuildingDimensionsFromCenter} from './building-rules-grid.490482464cef.js';
import {previewBuildingAttribute} from './bonus-system.da67e477d9d1.js';
import {buildingPersonIdsAfterAssignment, buildingPersonSlotCount, planAdventurePersonSlotAssignment} from './person-slots.85d2026f0bfb.js';
import {personSlotIndexAt} from './person-slot-placement.788e38629a59.js';
import {buildingPersonSlotIndexAt} from './webgl-renderer-overlays.1389e343fb90.js';
import {registerCursorEnrichmentProvider} from './cursor-enrichment.e32822ecea06.js';
import {t} from './i18n.a04ffa4ca42e.js';


const SKILLS = [
    {key: 'skillBuilder', labelKey: 'ui.adventure.skillName.build', icon: 'images/icon-build.svg'},
    {key: 'skillForager', labelKey: 'ui.adventure.skillName.forage', icon: 'images/icon-forage.svg'},
    {key: 'skillWorker', labelKey: 'ui.adventure.skillName.work', icon: 'images/icon-work.svg'}
];

registerCursorEnrichmentProvider({
    id: 'person-drag',
    priority: 20,
    contextKey: context => personDragSlotKey(context),
    render: context => renderPersonDrag(context)
});

registerCursorEnrichmentProvider({
    id: 'building-drag',
    priority: 10,
    render: context => renderBuildingDrag(context)
});

/* ############### Person drag ############### */

function describeDropVerdict(person, building) {
    if (!building)
        return {kind: 'allow'};

    // Rocks and ruins: can start digging if reachable and empty
    if (building.isRock) {
        if (building.inConstruction) {
            return {kind: 'allow'};
        }
        const reachable = building.Element?.classList.contains('reachable-for-excavation');
        if (building.assignedWorkers.length === 0 && reachable) {
            // Check person restrictions for ruins
            if (building.prefabId.includes('rock-addon-ruins') && person.invisibleTags?.includes('canNotBeBuffed')) {
                return {kind: 'blocked', reason: 'canNotBeBuffed'};
            }
            return {kind: 'dig'};
        }
        return {kind: 'blocked', reason: reachable ? 'occupied' : 'unreachable'};
    }

    // Schools
    if (building.special?.school) {
        if (building.special.school.started)
            return {kind: 'blocked', reason: 'schoolStarted'};
        if (person.invisibleTags?.includes('canNotLevel'))
            return {kind: 'blocked', reason: 'canNotLevel'};
        return {kind: 'allow'};
    }

    // No slots available (tunnels, empty tiles, decorative)
    if (building.slots <= 0)
        return {kind: 'blocked', reason: 'noSlots'};

    // Full building but swap is possible - allowed
    return {kind: 'allow'};
}

function personDragSlotKey(context) {
    if (!context.element?.classList.contains('person-assignment-token'))
        return '';
    const building = buildingForDropzone(context.dropzone);
    if (building)
        return slotIndexUnderPointer(building, context) ?? '';
    const adventure = adventureForDropzone(context.dropzone);
    if (adventure)
        return adventurePersonSlotIndexUnderPointer(context.dropzone, context) ?? '';
    return '';
}

function slotIndexUnderPointer(building, context) {
    if (!building?.Element)
        return undefined;
    const slotIndex = buildingPersonSlotIndexAt(building, context.x, context.y);
    return slotIndex >= 0 ? slotIndex : undefined;
}

function adventureForDropzone(dropzone) {
    if (!dropzone?.classList.contains('adventure-modal'))
        return null;
    return Adventures[dropzone.dataset.dropZoneId] ?? null;
}

function adventurePersonSlotIndexUnderPointer(dropzone, context) {
    return personSlotIndexAt(dropzone, context.x, context.y);
}

function renderPersonDrag(context) {
    if (context.mode !== 'drag')
        return null;

    const element = context.element;
    if (!element?.classList.contains('person-assignment-token'))
        return null;

    const person = Persons[element.dataset.prefabId];
    if (!person)
        return null;

    /* Over an adventure, only the party comparison is useful; the person's own
     * skill rows would just repeat what the party section already compares. */
    const adventure = adventureForDropzone(context.dropzone);
    if (adventure && adventure.state !== 'started' && adventure.state !== 'completed') {
        const adventurePersonSlotIndex = adventurePersonSlotIndexUnderPointer(context.dropzone, context);
        const adventureAssignment = describeAdventureAssignment(person, adventure, adventurePersonSlotIndex);
        if (adventureAssignment)
            return {html: adventureAssignment.html};
    }

    let html = `<div class="ce-title">${safeText(person.name)}</div>`;
    for (const skill of SKILLS) {
        html += `
            <div class="ce-row ce-skill-row">
                <img class="ce-icon" src="${skill.icon}" alt="">
                <span class="ce-label">${t(skill.labelKey)}</span>
                <span class="ce-value">${formatSkill(person[skill.key])}</span>
            </div>`;
    }

    const building = buildingForDropzone(context.dropzone);
    const verdict = building ? describeDropVerdict(person, building) : {kind: 'allow'};
    const slotIndex = slotIndexUnderPointer(building, context);
    const assignment = (building && verdict.kind !== 'blocked') ? describeAssignment(person, building, slotIndex) : null;

    if (assignment) {
        html += `<div class="ce-separator"></div>`;
        html += assignment.html;
    }

    if (verdict.kind === 'dig') {
        const builderSkill = Number(person.skillBuilder) || 0;
        const efficiency = builderSkill * 100;
        const totalSeconds = Number(building.constructionTimeTotal) || 0;
        const digSeconds = builderSkill > 0 ? totalSeconds / builderSkill : totalSeconds;
        html += `<div class="ce-separator"></div>`;
        html += speedRow(t('tooltip.enrichment.startDigging'), 0, efficiency, SKILLS[0].icon);
        html += `
            <div class="ce-row">
                <span class="ce-label">${t('tooltip.enrichment.digTime')}</span>
                <span class="ce-value">${formatDuration(digSeconds)}</span>
            </div>`;
    }
    else if (verdict.kind === 'blocked') {
        html += `<div class="ce-note is-negative">${t('tooltip.enrichment.cannotAssignHere')}</div>`;
    }

    return {html: html};
}

/* ############### Building blueprint drag ############### */

function renderBuildingDrag(context) {
    if (context.mode !== 'drag')
        return null;

    const element = context.element;
    if (!element?.classList.contains('inventory-item'))
        return null;

    const prefabId = element.dataset.prefabId;
    const prefab = PrefabBuildings[prefabId];
    if (!prefab)
        return null;

    const cost = (prefab.cost?.length)
        ? prefab.cost.map(entry => resourceIcon(Resources[entry.resource], entry.value)).join(' ')
        : t('tooltip.enrichment.free');

    const depth = context.dropzone ? originYForDropzone(context.dropzone, prefab) : null;
    const seconds = depth === null ? null : constructionSecondsAtDepth(prefab, depth);

    const canDrop = !context.dropzone || context.dropzone.classList.contains('drop-target');

    let html = `<div class="ce-title">${safeText(prefab.name)}</div>`;
    html += `<div class="ce-row ce-cost-row"><span class="ce-label">${t('tooltip.enrichment.cost')}</span><span class="ce-cost">${cost}</span></div>`;
    html += `
        <div class="ce-row">
            <span class="ce-label">${t('tooltip.enrichment.size')}</span>
            <span class="ce-value"><span class="ce-size-icon" style="background-image:url('images/webp/size-icon-${prefab.width}x${prefab.height}.webp')"></span></span>
        </div>`;

    if (seconds !== null) {
        const canConstruct = context.dropzone.classList.contains('fits-here');
        html += `
            <div class="ce-row">
                <span class="ce-label">${t('tooltip.enrichment.buildTime')}</span>
                <span class="ce-value">${formatDuration(seconds)}</span>
            </div>`;
        if (!canConstruct) {
            html += `<div class="ce-note is-negative">${t('tooltip.enrichment.invalidLocation')}</div>`;
        }
    }
    else {
        html += `<div class="ce-note">${t('tooltip.enrichment.hoverFreeTile')}</div>`;
    }

    if (!canDrop) {
        html += `<div class="ce-note is-negative">${t('tooltip.enrichment.cannotAssignHere')}</div>`;
    }

    return {html: html};
}

function originYForDropzone(dropzone, prefab) {
    const coords = dropzone?.dataset?.coords;
    if (!coords)
        return null;

    const [x, y] = coords.split(',').map(Number);
    if (!Number.isFinite(x) || !Number.isFinite(y))
        return null;

    const cells = getBuildingDimensionsFromCenter(x, y, prefab.width, prefab.height);
    if (cells.length === 0)
        return null;
    return Math.min(...cells.map(cell => cell[1]));
}

function constructionSecondsAtDepth(prefab, depth) {
    const constructionTime = Number(prefab.time) || 0;
    let seconds = getConstructionTimeAtDepth(Math.max(0, depth), constructionTime, prefab.isEmpty);
    if (CurrentResources.bedsUsage === 1)
        seconds *= 0.5;
    return seconds;
}

/* ############### Shared preview logic ############### */

function buildingForDropzone(dropzone) {
    const coords = dropzone?.dataset?.coords;
    if (!coords)
        return null;

    const building = Buildings[coords];
    if (!building)
        return null;

    if (building.partOfLargerBuilding)
        return Buildings[`${building.buildingOriginX},${building.buildingOriginY}`] ?? building;

    return building;
}

function describeAssignment(person, building, slotIndex) {
    let result = null;
    if (building.inConstruction)
        result = describeConstructionAssignment(person, building, slotIndex);
    else if (building.special?.school)
        result = describeSchoolAssignment(person, building, slotIndex);
    else if (building.special?.production)
        result = describeProductionAssignment(person, building, slotIndex);
    if (!result)
        return null;

    const next = buildingPersonIdsAfterAssignment(building, person.prefabId, slotIndex);
    if (next.replaced)
        result.html += `<div class="ce-note">${t('tooltip.enrichment.replacesWorker', {name: safeText(Persons[next.replaced]?.name ?? t('tooltip.enrichment.currentWorker'))})}</div>`;
    return result;
}

function describeConstructionAssignment(person, building, slotIndex) {
    const next = buildingPersonIdsAfterAssignment(building, person.prefabId, slotIndex);
    const currentBuilder = firstWorkerSkill(building, 'skillBuilder');
    const nextBuilder = firstWorkerSkill({assignedWorkers: next.ids}, 'skillBuilder');

    let html = `<div class="ce-section-title">${safeText(building.name)}</div>`;
    html += speedRow(t('tooltip.enrichment.buildSpeed'), currentBuilder * 100, nextBuilder * 100, SKILLS[0].icon);

    return {html: html};
}

function describeSchoolAssignment(person, building, slotIndex) {
    const school = building.special.school;
    if (!school)
        return null;

    const skillKey = school.subject;
    if (!skillKey)
        return null;

    // A school only raises the base skill, so the preview must compare base values.
    const baseKey = skillKey + 'Base';
    const personSkill = Number(person[baseKey]) || 0;
    const next = buildingPersonIdsAfterAssignment(building, person.prefabId, slotIndex);
    const teacherId = nextTeacherId(next.ids, skillKey);
    const teacherSkill = teacherId ? Number(Persons[teacherId]?.[baseKey]) || 0 : 0;
    const improvement = teacherId === person.prefabId ? 0 : teacherSkill - personSkill;

    let html = `<div class="ce-section-title">${safeText(building.name)}</div>`;

    if (improvement > 0) {
        html += valueRow(t('tooltip.enrichment.skillWithName', {skill: skillLabel(skillKey)}), personSkill, teacherSkill, skillIcon(skillKey));
        html += `<div class="ce-note">${t('tooltip.enrichment.teacher', {name: safeText(Persons[teacherId]?.name ?? t('tooltip.enrichment.unknown')), skill: teacherSkill})}</div>`;
    }
    else {
        html += singleValueRow(t('tooltip.enrichment.skillWithName', {skill: skillLabel(skillKey)}), personSkill, skillIcon(skillKey));
    }

    return {html: html};
}

function describeProductionAssignment(person, building, slotIndex) {
    if (buildingPersonSlotCount(building) <= 0)
        return null;

    const recipe = building.special.production[building.selectedRecipe ?? 0];
    if (!recipe)
        return null;

    const next = buildingPersonIdsAfterAssignment(building, person.prefabId, slotIndex);
    const baseWorkingSkill = Number(recipe.baseWorkingSkill) || 0;
    const currentWork = sumSkill(building.assignedWorkers, 'skillWorker') + baseWorkingSkill;
    const nextWork = sumSkill(next.ids, 'skillWorker') + baseWorkingSkill;
    const timeMultiplier = productionTimeMultiplier(building, recipe);
    const currentSpeed = currentWork * 100 * timeMultiplier;
    const nextSpeed = nextWork * 100 * timeMultiplier;

    let html = `<div class="ce-section-title">${safeText(building.name)}</div>`;
    html += speedRow(t('tooltip.enrichment.speed'), currentSpeed, nextSpeed, SKILLS[2].icon);

    if (building.special.collector) {
        const currentValue = Number(recipe.value) || 0;
        const nextValue = previewBuildingAttribute(building, 'production.value', building.selectedRecipe ?? 0, {assignedWorkers: next.ids});

        html += valueRow(t('tooltip.enrichment.amount'), currentValue, nextValue, SKILLS[1].icon);
    }

    return {html: html};
}

function describeAdventureAssignment(person, adventure, slotIndex) {
    const next = planAdventurePersonSlotAssignment(adventure, person.prefabId, slotIndex);
    if (!next.changed)
        return null;

    let html = `<div class="ce-section-title">${t('tooltip.enrichment.adventureParty')}</div>`;
    for (const skill of SKILLS) {
        const current = sumSkill(adventure.assignedPersonIds, skill.key);
        const after = sumSkill(next.ids, skill.key);
        if (current === 0 && after === 0)
            continue;
        html += valueRow(t(skill.labelKey), formatSkill(current), formatSkill(after), skill.icon);
    }

    if (next.replaced)
        html += `<div class="ce-note">${t('tooltip.enrichment.replacesAdventurer', {name: safeText(Persons[next.replaced]?.name ?? t('tooltip.enrichment.currentAdventurer'))})}</div>`;

    return {html: html};
}

function nextTeacherId(workerIds, skillKey) {
    return workerIds
        .slice()
        .sort((a, b) => (Number(Persons[b]?.[skillKey]) || 0) - (Number(Persons[a]?.[skillKey]) || 0))[0];
}

function firstWorkerSkill(building, skill) {
    const workerId = building.assignedWorkers?.[0];
    return workerId ? Number(Persons[workerId]?.[skill]) || 0 : 0;
}

function sumSkill(workerIds, skill) {
    let sum = 0;
    for (const workerId of workerIds) {
        sum += Number(Persons[workerId]?.[skill]) || 0;
    }
    return sum;
}

function productionTimeMultiplier(building, recipe) {
    const prefabRecipe = PrefabBuildings[building.prefabId]?.special?.production?.[building.selectedRecipe ?? 0];
    const baseTime = Number(prefabRecipe?.baseTime ?? prefabRecipe?.time) || 0;
    const currentTime = Number(recipe.time) || 0;
    return currentTime > 0 && baseTime > 0 ? baseTime / currentTime : 1;
}

/* ############### Formatting ############### */

function speedRow(label, current, next, icon) {
    return `
        <div class="ce-row">
            ${skillIconHtml(icon)}
            <span class="ce-label">${label}</span>
            <span class="ce-value">${Math.round(current)}% → ${Math.round(next)}%</span>
            <span class="ce-delta ${deltaClass(next - current)}">${formatSigned(Math.round(next) - Math.round(current))}%</span>
        </div>`;
}

function valueRow(label, current, next, icon) {
    return `
        <div class="ce-row">
            ${skillIconHtml(icon)}
            <span class="ce-label">${label}</span>
            <span class="ce-value">${current} → ${next}</span>
            <span class="ce-delta ${deltaClass(next - current)}">${formatSigned(next - current)}</span>
        </div>`;
}

function singleValueRow(label, value, icon) {
    return `
        <div class="ce-row">
            ${skillIconHtml(icon)}
            <span class="ce-label">${label}</span>
            <span class="ce-value">${value}</span>
        </div>`;
}

function skillIconHtml(icon) {
    return icon ? `<img class="ce-icon" src="${icon}" alt="">` : '';
}

function skillIcon(key) {
    return SKILLS.find(skill => skill.key === key)?.icon ?? '';
}

function skillLabel(key) {
    const skill = SKILLS.find(skill => skill.key === key);
    return skill ? t(skill.labelKey) : key;
}

function deltaClass(delta) {
    const rounded = Math.round(delta);
    if (rounded > 0)
        return 'is-positive';
    if (rounded < 0)
        return 'is-negative';
    return 'is-neutral';
}

function formatSigned(value) {
    const rounded = Math.round(value * 10) / 10;
    return `${rounded > 0 ? '+' : ''}${rounded}`;
}

function formatSkill(value) {
    const number = Number(value);
    if (!Number.isFinite(number))
        return '0';
    return Math.round(number * 10) / 10;
}

function formatDuration(seconds) {
    const rounded = Math.max(0, Math.round(seconds));
    if (rounded >= 3600) {
        const hours = rounded / 3600;
        return `${hours >= 10 ? Math.round(hours) : Math.round(hours * 10) / 10} h`;
    }
    if (rounded >= 60) {
        const minutes = rounded / 60;
        return `${minutes >= 10 ? Math.round(minutes) : Math.round(minutes * 10) / 10} min`;
    }
    return `${rounded} s`;
}

function safeText(value) {
    return escapeHtml(decodeGameDataText(value));
}

function escapeHtml(value) {
    return String(value ?? '').replace(/[&<>"']/g, character => ({
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#39;'
    })[character]);
}
