import {Persons} from './state.db96310d5d48.js';
import {skillName} from './text-manufactory.2ad4f3954287.js';
import {createImage, resourceIcon} from './ui-html.deb034b8b25e.js';
import {enrichContentWithTooltips} from './ui-element.a3f954a294d3.js';
import {PrefabBuildings, PrefabPersons, Buffs, Innovations, Resources, Visitors, Traits} from './_game-data.edf2159c5424.js';
import {t} from './i18n.8124385e0815.js';


// The shape of a reward, the rewards themselves and their presentation.
// Nothing here changes the game state. Applying a reward is the job of reward-application.js.
// This solves an import cycle.

export class Reward {
    constructor(type, properties = {}) {
        this.type = type;
        this.id = properties.id || null;
        this.amount = properties.amount || null;
        this.recipient = properties.recipient || null;
        this.content = properties.content || null;
        this.validate();
    }

    validate() {
        const required = {
            resource: ['id', 'amount'],
            skill: ['id', 'recipient'],
            trait: ['id', 'recipient'],
            'trait-loss': ['id', 'recipient'],
            buff: ['id', 'recipient'],
            'buff-remove': ['id', 'recipient'],
            'report-style-change': ['id', 'recipient'],
            'portrait-change': ['id', 'recipient'],
            building: ['id'],
            person: ['id'],
            'person-undead': ['id'],
            region: ['id'],
            visitor: ['id'],
            innovation: ['id'],
            text: ['content']
        };

        const missing = required[this.type]?.filter(field => !this[field]);
        if (missing?.length) {
            console.error(`Reward of type '${this.type}' is missing required fields: ${missing.join(', ')}`);
        }
    }

    static resource(id, amount) {
        return new Reward('resource', {id, amount});
    }

    static skill(id, recipient) {
        return new Reward('skill', {id, recipient});
    }

    static trait(id, recipient) {
        return new Reward('trait', {id, recipient});
    }

    static traitLoss(id, recipient) {
        return new Reward('trait-loss', {id, recipient});
    }

    static buff(id, recipient, content) {
        return new Reward('buff', {id, recipient, content});
    }

    static buffRemove(id, recipient, content) {
        return new Reward('buff-remove', {id, recipient, content});
    }

    static reportStyleChange(id, recipient, content) {
        return new Reward('report-style-change', {id, recipient, content});
    }

    static portraitChange(id, recipient, content) {
        return new Reward('portrait-change', {id, recipient, content});
    }

    static building(id) {
        return new Reward('building', {id});
    }

    static person(id) {
        return new Reward('person', {id});
    }

    static personUndead(id) {
        return new Reward('person-undead', {id});
    }

    static region(id, content) {
        return new Reward('region', {id, content});
    }

    static visitor(id) {
        return new Reward('visitor', {id});
    }

    static innovation(id) {
        return new Reward('innovation', {id});
    }

    static text(content) {
        return new Reward('text', {content});
    }
}

export function resolveRewardId(id) {
    if (Array.isArray(id))
        return getRandomElement(id);
    return id;
}

export function createRewardDisplay (rewards) {
    let rewardDisplay = '<div class="rewards-wrap">';
    for (let index in rewards) {
        const reward = rewards[index];
        switch(reward.type) {
            case 'resource':
                const thisResourceIcon = resourceIcon(Resources[reward.id], reward.amount ?? reward.baseAmount, false);
                rewardDisplay += `<div class="reward-item reward-resource" data-tooltip-keys="@resource" data-prefab-id="${reward.id}">${thisResourceIcon}</div>`;
                break;
            case 'skill':
                const skillDisplayName = skillName(reward.id);
                const skillReceiver = Persons[reward.recipient]?.name ?? t('ui.general.unknown');
                const skillReceiverBgColor = Persons[reward.recipient]?.bgColor ?? "#7c7c7c";
                const iconMap = { skillBuilder: 'icon-build.svg', skillForager: 'icon-forage.svg', skillWorker: 'icon-work.svg', };
                rewardDisplay += `<div class="reward-item"><div class="reward-text-icon" style="background-color:${skillReceiverBgColor}"><img src="../images/${iconMap[reward.id]}" class="reward-skill-icon"></div>${t('game.reward.skillImproved', {skill: skillDisplayName, person: skillReceiver})}</div>`;
                break;
            case 'trait':
                const traitReceiver = Persons[reward.recipient]?.name ?? t('ui.general.unknown');
                const traitReceiverBgColor = Persons[reward.recipient]?.bgColor ?? "#7c7c7c";
                rewardDisplay += `<div class="reward-item"><div class="reward-text-icon" style="background-color:${traitReceiverBgColor}"><img src="../images/icon-trait.svg" class="reward-trait-icon"></div>${t('game.reward.traitGained', {trait: (Traits[reward.id]?.name ?? reward.id), person: traitReceiver})}</div>`;
                break;
            case 'trait-loss':
                const traitLossTarget = Persons[reward.recipient]?.name ?? t('ui.general.unknown');
                const traitLossBgColor = Persons[reward.recipient]?.bgColor ?? "#7c7c7c";
                rewardDisplay += `<div class="reward-item"><div class="reward-text-icon" style="background-color:${traitLossBgColor}"><img src="../images/icon-trait.svg" class="reward-trait-icon"></div>${t('game.reward.traitLost', {person: traitLossTarget, trait: (Traits[reward.id]?.name ?? reward.id)})}</div>`;
                break;
            case 'buff':
                const buffRecipientName = Persons[reward.recipient]?.name ?? t('ui.general.unknown');
                const buffRecipientBgColor = Persons[reward.recipient]?.bgColor ?? "#7c7c7c";
                const buffName = Buffs[reward.id]?.name ?? t('game.reward.aStatusEffect');
                const buffDescription = Buffs[reward.id]?.description ?? t('ui.general.unknown');
                rewardDisplay += `
                    <div class="reward-item" data-tooltip="${buffDescription}">
                        <div class="reward-text-icon" style="background-color:${buffRecipientBgColor}"><svg xmlns="http://www.w3.org/2000/svg" height="1em" viewBox="0 -960 960 960" width="1em" fill="#e8eaed"><path d="M440-727 256-544l-56-56 280-280 280 280-56 57-184-184v287h-80v-287Zm0 487v-120h80v120h-80Zm0 160v-80h80v80h-80Z"/></svg></div>
                        ${reward.content ? t('game.reward.buffGainedWithContent', {person: buffRecipientName, content: reward.content}) : t('game.reward.buffGained', {person: buffRecipientName, buff: buffName})}
                    </div>`;
                break;
            case 'buff-remove':
                const buffRemovalRecipientName = Persons[reward.recipient]?.name ?? t('ui.general.unknown');
                const buffRemovalRecipientBgColor = Persons[reward.recipient]?.bgColor ?? "#7c7c7c";
                const buffRemovalName = Buffs[reward.id]?.name ?? t('game.reward.aStatusEffect');
                const buffRemovalDescription = Buffs[reward.id]?.description ?? t('ui.general.unknown');
                rewardDisplay += `
                    <div class="reward-item" data-tooltip="${buffRemovalDescription}">
                        <div class="reward-text-icon" style="background-color:${buffRemovalRecipientBgColor}"><svg xmlns="http://www.w3.org/2000/svg" height="1em" viewBox="0 -960 960 960" width="1em" fill="#e8eaed"><path d="M480-80 200-360l56-57 184 184v-287h80v287l184-183 56 56L480-80Zm-40-520v-120h80v120h-80Zm0-200v-80h80v80h-80Z"/></svg></div>
                        ${reward.content ? t('game.reward.buffRemovedWithContent', {person: buffRemovalRecipientName, content: reward.content}) : t('game.reward.buffRemoved', {person: buffRemovalRecipientName, buff: buffRemovalName})}
                    </div>`;
                break;
            case 'report-style-change':
                const reportStyleChangeContent = reward.content ?? t('game.reward.mindAltering');
                const reportStyleChangeBgColor = Persons[reward.recipient]?.bgColor ??  "#7c7c7c";
                rewardDisplay +=
                    `<div class="reward-item">
                        <div class="reward-text-icon" style="background-color:${reportStyleChangeBgColor}"><svg xmlns="http://www.w3.org/2000/svg" height="1em" viewBox="0 -960 960 960" width="1em" fill="#e8eaed"><path d="M320-160q-33 0-56.5-23.5T240-240v-120h120v-90q-35-2-66.5-15.5T236-506v-44h-46L60-680q36-46 89-65t107-19q27 0 52.5 4t51.5 15v-55h480v520q0 50-35 85t-85 35H320Zm120-200h240v80q0 17 11.5 28.5T720-240q17 0 28.5-11.5T760-280v-440H440v24l240 240v56h-56L510-514l-8 8q-14 14-29.5 25T440-464v104ZM224-630h92v86q12 8 25 11t27 3q23 0 41.5-7t36.5-25l8-8-56-56q-29-29-65-43.5T256-684q-20 0-38 3t-36 9l42 42Zm376 350H320v40h286q-3-9-4.5-19t-1.5-21Zm-280 40v-40 40Z"/></svg></div><em>${reportStyleChangeContent}</em>
                    </div>`;
                break;
            case 'portrait-change':
                rewardDisplay += `<div class="reward-item">
                        <figure class="person-ui-token" data-tooltip-keys="@person" data-prefab-id="${reward.recipient}">
                        ${createImage(reward.id, "reward-person", "", {bgColor: Persons[reward.recipient].bgColor})}
                        <figcaption>${reward.content}</figcaption>
                        </figure>
                        </div>`;
                break;
            case 'building':
                if (!PrefabBuildings[reward.id])
                    break;
                const buildingName = PrefabBuildings[reward.id]?.name ?? t('game.reward.hidden');
                const buildingImgName = getRandomElement(PrefabBuildings[reward.id]?.imageName) ?? "buildings/webp/unknown-building-fallback.webp";
                rewardDisplay += `<div class="reward-item">
                        <figure class="building-ui-token" data-tooltip-keys="@building" data-prefab-id="${reward.id}">
                        ${createImage(buildingImgName, "reward-building", "")}
                        <figcaption>${t('game.reward.buildingUnlocked', {building: buildingName})}</figcaption>
                        </figure>
                        </div>`;
                break;
            case 'person':
                const personName = PrefabPersons[reward.id]?.name ?? t('game.reward.hidden');
                const personImgName = PrefabPersons[reward.id]?.imageName ?? "portraits/webp/unknown-person-fallback.webp";
                const personBgColor = PrefabPersons[reward.id]?.bgColor ?? "#7c7c7c";
                rewardDisplay += `<div class="reward-item">
                        <figure class="person-ui-token" data-tooltip-keys="@person" data-prefab-id="${reward.id}">
                        ${createImage(personImgName, "reward-person", "", {bgColor: personBgColor})}
                        <figcaption>${t('game.reward.person', {person: personName})}</figcaption>
                        </figure>
                        </div>`;
                break;
            case 'person-undead':
                const undeadImgName = PrefabPersons[reward.id]?.imageName?.replace('.webp', '-undead.webp') ?? "portraits/webp/unknown-person-fallback.webp";
                const undeadBgColor = PrefabPersons[reward.id]?.bgColor ?? "#7c7c7c";
                rewardDisplay += `<div class="reward-item">
                        <figure class="person-ui-token" data-tooltip-keys="@person" data-prefab-id="${reward.id}">
                        ${createImage(undeadImgName, "reward-person", "", {bgColor: undeadBgColor})}
                        <figcaption>${t('game.reward.personUndead')}</figcaption>
                        </figure>
                        </div>`;
                break;
            case 'region':
                rewardDisplay += `<div class="reward-item reward-text"><div class="reward-text-icon"><svg xmlns="http://www.w3.org/2000/svg" height="1em" viewBox="0 -960 960 960" width="1em" fill="#e8eaed"><path d="M320-160q-33 0-56.5-23.5T240-240v-120h120v-90q-35-2-66.5-15.5T236-506v-44h-46L60-680q36-46 89-65t107-19q27 0 52.5 4t51.5 15v-55h480v520q0 50-35 85t-85 35H320Zm120-200h240v80q0 17 11.5 28.5T720-240q17 0 28.5-11.5T760-280v-440H440v24l240 240v56h-56L510-514l-8 8q-14 14-29.5 25T440-464v104ZM224-630h92v86q12 8 25 11t27 3q23 0 41.5-7t36.5-25l8-8-56-56q-29-29-65-43.5T256-684q-20 0-38 3t-36 9l42 42Zm376 350H320v40h286q-3-9-4.5-19t-1.5-21Zm-280 40v-40 40Z"/></svg></div><em>${reward.content}</em></div>`;
                break;
            case 'visitor':
                const visitorName = Visitors[reward.id].name;
                const visitorProfession = Visitors[reward.id].profession;
                const visitorImg = getRandomElement(Visitors[reward.id].imageName);
                rewardDisplay += `<div class="reward-item">
                        <figure class="building-ui-token">
                        ${createImage(visitorImg, "reward-building", "")}
                        <figcaption>${t('game.reward.visitor', {visitor: visitorName, profession: visitorProfession})}</figcaption>
                        </figure>
                        </div>`;
                break;
            case 'innovation':
                const innovationName = Innovations[reward.id].name;
                if (Innovations[reward.id].target === 'building') {
                    const affectedBuildingImg = getRandomElement(PrefabBuildings[Innovations[reward.id].affectedBuildings[0]].imageName);
                    const affectedBuildingName = PrefabBuildings[Innovations[reward.id].affectedBuildings[0]].name;
                    rewardDisplay += `<div class="reward-item">
                        <figure class="building-ui-token">
                        ${createImage(affectedBuildingImg, "reward-building", "")}
                        <figcaption>${t('game.reward.innovationBuilding', {innovation: innovationName, building: affectedBuildingName})}</figcaption>
                        </figure>
                        </div>`;
                }
                else {
                    rewardDisplay += `<div class="reward-item reward-text"><div class="reward-text-icon"><svg xmlns="http://www.w3.org/2000/svg" height="1em" viewBox="0 -960 960 960" width="1em" fill="#e8eaed"><path d="M320-160q-33 0-56.5-23.5T240-240v-120h120v-90q-35-2-66.5-15.5T236-506v-44h-46L60-680q36-46 89-65t107-19q27 0 52.5 4t51.5 15v-55h480v520q0 50-35 85t-85 35H320Zm120-200h240v80q0 17 11.5 28.5T720-240q17 0 28.5-11.5T760-280v-440H440v24l240 240v56h-56L510-514l-8 8q-14 14-29.5 25T440-464v104ZM224-630h92v86q12 8 25 11t27 3q23 0 41.5-7t36.5-25l8-8-56-56q-29-29-65-43.5T256-684q-20 0-38 3t-36 9l42 42Zm376 350H320v40h286q-3-9-4.5-19t-1.5-21Zm-280 40v-40 40Z"/></svg></div>${t('game.reward.innovation', {innovation: innovationName, category: Innovations[reward.id].category[0]})}</div>`;
                }
                break;
            case 'text':
                rewardDisplay += `<div class="reward-item reward-text"><div class="reward-text-icon"><svg xmlns="http://www.w3.org/2000/svg" height="1em" viewBox="0 -960 960 960" width="1em" fill="#e8eaed"><path d="M320-160q-33 0-56.5-23.5T240-240v-120h120v-90q-35-2-66.5-15.5T236-506v-44h-46L60-680q36-46 89-65t107-19q27 0 52.5 4t51.5 15v-55h480v520q0 50-35 85t-85 35H320Zm120-200h240v80q0 17 11.5 28.5T720-240q17 0 28.5-11.5T760-280v-440H440v24l240 240v56h-56L510-514l-8 8q-14 14-29.5 25T440-464v104ZM224-630h92v86q12 8 25 11t27 3q23 0 41.5-7t36.5-25l8-8-56-56q-29-29-65-43.5T256-684q-20 0-38 3t-36 9l42 42Zm376 350H320v40h286q-3-9-4.5-19t-1.5-21Zm-280 40v-40 40Z"/></svg></div><em>${reward.content}</em></div>`;
                break;
            default:
                console.log("Unknown reward type " + reward.type);
        }
    }
    rewardDisplay += "</div>";
    return enrichContentWithTooltips(rewardDisplay);
}

export function buildRewardObjects(rewardDefs, options = {}) {
    const rewards = [];
    const recipientTypes = new Set(['buff', 'trait', 'trait-loss', 'skill', 'buff-remove', 'report-style-change', 'portrait-change']);
    const rewardAmount = options.rewardAmount ?? 1;
    const excludeRecipientAfterUse = options.excludeRecipientAfterUse ?? true;

    for (let rewardDef of rewardDefs) {
        if (Array.isArray(rewardDef.id)) {
            rewardDef = { ...rewardDef, id: resolveRewardId(rewardDef.id) };
        }
        if (options.shouldSkip?.(rewardDef)) {
            if (rewardDef.type === 'trait')
                console.warn('Trait reward skipped because no recipient available:', rewardDef.id);
            continue;
        }

        switch (rewardDef.type) {
            case 'resource': {
                let amount;
                if (rewardDef.amount !== undefined) {
                    amount = rewardDef.amount;
                } else if (rewardDef.fixedAmount) {
                    amount = rewardDef.baseAmount;
                } else {
                    amount = Math.floor(Math.random() * (rewardDef.maxAmount - rewardDef.baseAmount + 1)) + rewardDef.baseAmount;
                }
                if (amount > 0) rewards.push(Reward.resource(rewardDef.id, amount));
                break;
            }
            case 'person': {
                for (let i = 0; i < rewardAmount; i++) {
                    const resolvedId = options.resolvePersonId ? options.resolvePersonId(rewardDef.id, rewards) : (Array.isArray(rewardDef.id) ? getRandomElement(rewardDef.id) : rewardDef.id);
                    if (resolvedId)
                        rewards.push(Reward.person(resolvedId));
                }
                break;
            }
            case 'building': {
                for (let i = 0; i < rewardAmount; i++) {
                    const resolvedId = options.resolveBuildingId ? options.resolveBuildingId(rewardDef.id, rewards) : (Array.isArray(rewardDef.id) ? getRandomElement(rewardDef.id) : rewardDef.id);
                    if (resolvedId)
                        rewards.push(Reward.building(resolvedId));
                }
                break;
            }
            case 'text':
                for (let i = 0; i < rewardAmount; i++)
                    rewards.push(Reward.text(rewardDef.content));
                break;
            case 'region':
                if (options.isRegionUnlocked?.(rewardDef.id)) break;
                rewards.push(Reward.region(rewardDef.id, rewardDef.content));
                break;
            case 'visitor':
                if (options.isVisitorUnlocked?.(rewardDef.id)) break;
                rewards.push(Reward.visitor(rewardDef.id));
                break;
            case 'innovation':
                if (options.isInnovationUnlocked?.(rewardDef.id)) break;
                rewards.push(Reward.innovation(rewardDef.id));
                break;
            case 'buff': {
                const pool = options.getViableRecipients ? options.getViableRecipients(rewardDef) : null;
                for (let i = 0; i < rewardAmount; i++) {
                    const recipient = pickRecipient(rewardDef, options, pool);
                    if (!recipient) break;
                    rewards.push(Reward.buff(rewardDef.id, recipient, rewardDef.content));
                    if (options.extraRewards) {
                        const extras = options.extraRewards(rewardDef, recipient);
                        if (extras) rewards.push(...extras);
                    }
                }
                break;
            }
            case 'trait': {
                const pool = options.getViableRecipients ? options.getViableRecipients(rewardDef) : null;
                for (let i = 0; i < rewardAmount; i++) {
                    const recipient = pickRecipient(rewardDef, options, pool);
                    if (!recipient) break;
                    rewards.push(Reward.trait(rewardDef.id, recipient));
                    if (options.extraRewards) {
                        const extras = options.extraRewards(rewardDef, recipient);
                        if (extras) rewards.push(...extras);
                    }
                }
                break;
            }
            case 'trait-loss': {
                const pool = options.getViableRecipients ? options.getViableRecipients(rewardDef) : null;
                for (let i = 0; i < rewardAmount; i++) {
                    const recipient = pickRecipient(rewardDef, options, pool);
                    if (!recipient) break;
                    rewards.push(Reward.traitLoss(rewardDef.id, recipient));
                    if (options.extraRewards) {
                        const extras = options.extraRewards(rewardDef, recipient);
                        if (extras) rewards.push(...extras);
                    }
                }
                break;
            }
            case 'skill': {
                const pool = options.getViableRecipients ? options.getViableRecipients(rewardDef) : null;
                for (let i = 0; i < rewardAmount; i++) {
                    const recipient = pickRecipient(rewardDef, options, pool);
                    if (!recipient) break;
                    rewards.push(Reward.skill(rewardDef.id, recipient));
                    if (options.extraRewards) {
                        const extras = options.extraRewards(rewardDef, recipient);
                        if (extras) rewards.push(...extras);
                    }
                }
                break;
            }
            case 'buff-remove': {
                const pool = options.getViableRecipients ? options.getViableRecipients(rewardDef) : null;
                for (let i = 0; i < rewardAmount; i++) {
                    const recipient = pickRecipient(rewardDef, options, pool);
                    if (!recipient) break;
                    rewards.push(Reward.buffRemove(rewardDef.id, recipient, rewardDef.content));
                    if (options.extraRewards) {
                        const extras = options.extraRewards(rewardDef, recipient);
                        if (extras) rewards.push(...extras);
                    }
                }
                break;
            }
            case 'report-style-change': {
                const pool = options.getViableRecipients ? options.getViableRecipients(rewardDef) : null;
                for (let i = 0; i < rewardAmount; i++) {
                    const styleId = options.resolveId ? options.resolveId(rewardDef) : rewardDef.id;
                    if (styleId) {
                        const recipient = pickRecipient(rewardDef, options, pool);
                        if (!recipient) break;
                        const content = options.resolveContent ? options.resolveContent({...rewardDef, id: styleId}, recipient) : rewardDef.content;
                        rewards.push(Reward.reportStyleChange(styleId, recipient, content));
                        if (options.extraRewards) {
                            const extras = options.extraRewards(rewardDef, recipient);
                            if (extras) rewards.push(...extras);
                        }
                    }
                }
                break;
            }
            case 'portrait-change': {
                const pool = options.getViableRecipients ? options.getViableRecipients(rewardDef) : null;
                for (let i = 0; i < rewardAmount; i++) {
                    const recipient = pickRecipient(rewardDef, options, pool);
                    if (!recipient) break;
                    const resolvedDef = options.resolveId ? { ...rewardDef, id: options.resolveId(rewardDef, recipient), content: rewardDef.content } : rewardDef;
                    const content = options.resolveContent ? options.resolveContent(resolvedDef, recipient) : resolvedDef.content;
                    rewards.push(Reward.portraitChange(resolvedDef.id, recipient, content));
                    if (options.extraRewards) {
                        const extras = options.extraRewards(resolvedDef, recipient);
                        if (extras) rewards.push(...extras);
                    }
                }
                break;
            }
            case 'person-undead': {
                for (let i = 0; i < rewardAmount; i++) {
                    const resolvedId = options.resolvePersonId ? options.resolvePersonId(rewardDef.id, rewards) : rewardDef.id;
                    if (resolvedId)
                        rewards.push(Reward.personUndead(resolvedId));
                }
                break;
            }
        }

        function pickRecipient(def, opts, pool) {
            if (!recipientTypes.has(def.type))
                return null;
            let recipient;
            if (pool) {
                if (pool.length === 0)
                    return null;
                recipient = getRandomElement(pool);
                if (excludeRecipientAfterUse) {
                    const idx = pool.indexOf(recipient);
                    if (idx >= 0) pool.splice(idx, 1);
                }
            } else {
                recipient = opts.getRecipient?.(def);
            }
            if (!recipient && def.type === 'trait')
                console.warn('Trait reward skipped because no recipient available:', def.id);
            return recipient;
        }
    }
    return rewards;
}

export function getRandomElement(array) {
    return array[Math.floor(Math.random() * array.length)];
}
