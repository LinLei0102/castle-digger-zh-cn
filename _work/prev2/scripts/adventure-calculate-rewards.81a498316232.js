import {InventoryItems, PersonTraitsMax, Persons, PersonsEncounteredThisRun, PersonSkillMax, UnlockedInnovations, UnlockedRegions, UnlockedUniqueBuildings, UnlockedVisitors} from './state.db96310d5d48.js';
import {interpolateAndRoundToNearestPositiveInt} from './utils.147fef576016.js';
import {getNextHelpfulBuildingBlueprint} from './progression-suggestion.e8b1f2a041bc.js';


function getRandomArbitrary(min, max) {
    return Math.random() * (max - min) + min;
}


import {Reward, getRandomElement, buildRewardObjects} from './reward-system.b4a7ee1c5f72.js';
import {PrefabBuildings, PrefabPersons, Buffs} from './_game-data.edf2159c5424.js';

export function calculateAdventureRewards(adventure, outcome, isDoubleReward = false, adventureId = null) {

    let rewards = [];
    let rewardCount = 0;
    let firstRewardWithThisTagWasGiven = false;

    for (let rewardIndex in adventure.possibleRewards) {
        const reward = adventure.possibleRewards[rewardIndex];

        if (Math.random() > reward.randomChance)
            continue;

        if (firstRewardWithThisTagWasGiven && reward.onlyFirstRewardWithThisTag)
            continue;

        if (outcome === 'bad' && reward.onlyOnSuccess)
            continue;

        if (outcome !== 'bad' && reward.onlyOnFail)
            continue;

        let outcomeFactor = getRandomArbitrary(0.75, 1.00); // regular
        if (outcome === 'bad') {
            outcomeFactor = getRandomArbitrary(0.1, 0.25); // bad
        } else if (outcome === 'good') {
            outcomeFactor = getRandomArbitrary(1.25, 1.5); // good
        } else if (outcome === 'critical') {
            outcomeFactor = getRandomArbitrary(1.75, 2); // critical
        }

        // Diminishing returns (higher chance to get the first items in the reward list)
        outcomeFactor = outcomeFactor - 0.05 * rewardCount;
        outcomeFactor = (outcomeFactor < 0) ? 0 : outcomeFactor;
        outcomeFactor = (outcomeFactor > 1) ? 1 : outcomeFactor;

        let maxAmount = reward.maxAmount;

        // Clamp the maximum amount of loot for bad outcomes (this is useful when baseAmount and maxAmount have a large range)
        if (outcome === 'bad' && maxAmount > 1 + reward.baseAmount * 1.5) {
            maxAmount = 1 + reward.baseAmount * 1.5;
        }

        // The second reward roll from 'search every nook and cranny' should not be identical to the first one.
        // Therefor, make it slightly better or slightly worse, randomly per item.
        if (isDoubleReward) {
            if (Math.random() > 0.5)
                maxAmount *= 0.9;
            else
                maxAmount *= 1.1;
        }

        let rewardAmount = interpolateAndRoundToNearestPositiveInt(reward.baseAmount, maxAmount, outcomeFactor);

        let rememberRewardsLength = rewards.length;

        switch (reward.type) {
            case 'resource':
                rewards.push(...buildRewardObjects([{...reward, amount: rewardAmount}]));
                break;
            case 'skill':
                rewards.push(...buildRewardObjects([{...reward}], {
                    rewardAmount,
                    excludeRecipientAfterUse: false,
                    getViableRecipients: () => getUnrewardedAdventurers(adventure, rewards).filter(id => isViableForSkillIncrease(id, reward.id))
                }));
                break;
            case 'trait':
                rewards.push(...buildRewardObjects([{...reward}], {
                    rewardAmount,
                    excludeRecipientAfterUse: true,
                    getViableRecipients: () => getUnrewardedAdventurers(adventure, rewards).filter(id => isViableForTraitGain(id, reward.id))
                }));
                break;
            case 'trait-loss':
                rewards.push(...buildRewardObjects([{...reward}], {
                    rewardAmount,
                    excludeRecipientAfterUse: true,
                    getViableRecipients: () => getUnrewardedAdventurers(adventure, rewards).filter(id => isViableForTraitLoss(id, reward.id))
                }));
                break;
            case 'buff':
                rewards.push(...buildRewardObjects([{...reward}], {
                    rewardAmount,
                    excludeRecipientAfterUse: true,
                    getViableRecipients: () => getUnrewardedAdventurers(adventure, rewards).filter(id => isViableForBuff(id, reward.id))
                }));
                break;
            case 'buff-remove':
                rewards.push(...buildRewardObjects([{...reward}], {
                    rewardAmount,
                    excludeRecipientAfterUse: true,
                    getViableRecipients: () => getUnrewardedAdventurers(adventure, rewards).filter(id => isViableForBuffRemoval(id, reward.id))
                }));
                break;
            case 'report-style-change': {
                let resolvedStyleId = null;
                rewards.push(...buildRewardObjects([{...reward}], {
                    rewardAmount,
                    excludeRecipientAfterUse: true,
                    shouldSkip: () => isDoubleReward,
                    getViableRecipients: () => getUnrewardedAdventurers(adventure, rewards).filter(id => isViableForReportStyle(id, reward.id)),
                    resolveId: (def) => {
                        if (resolvedStyleId === null) {
                            resolvedStyleId = def.id === 'any' ? getRandomElement(['lunatic', 'sad']) : def.id;
                        }
                        return resolvedStyleId;
                    },
                    resolveContent: (def, recipient) => def.content || (Persons[recipient].name + ' became ' + def.id)
                }));
                break;
            }
            case 'portrait-change':
                rewards.push(...buildRewardObjects([{...reward}], {
                    rewardAmount,
                    excludeRecipientAfterUse: true,
                    getViableRecipients: () => getUnrewardedAdventurers(adventure, rewards).filter(id => isViableForPortraitChange(id))
                }));
                break;
            case 'portrait-change-undead':
                rewards.push(...buildRewardObjects([{...reward}], {
                    rewardAmount,
                    excludeRecipientAfterUse: true,
                    shouldSkip: () => isDoubleReward,
                    getViableRecipients: () => getUnrewardedAdventurers(adventure, rewards).filter(id => isViableForPortraitChange(id)),
                    resolveId: (def, recipient) => Persons[recipient].imageName.replace('.webp', '-undead.webp'),
                    resolveContent: (def, recipient) => Persons[recipient].name + ' ' + def.content,
                    extraRewards: (def, recipient) => [Reward.trait('Undead', recipient)]
                }));
                break;
            case 'portrait-change-heal-undead':
                rewards.push(...buildRewardObjects([{...reward}], {
                    rewardAmount,
                    excludeRecipientAfterUse: true,
                    getViableRecipients: () => getUnrewardedAdventurers(adventure, rewards).filter(id => isViableForPortraitChangeWithTrait(id, ['Undead'])),
                    resolveId: (def, recipient) => PrefabPersons[recipient].imageName,
                    resolveContent: (def, recipient) => Persons[recipient].name + ' ' + def.content,
                    extraRewards: (def, recipient) => [Reward.traitLoss('Undead', recipient)]
                }));
                break;
            case 'portrait-change-heal-animal':
                rewards.push(...buildRewardObjects([{...reward}], {
                    rewardAmount,
                    excludeRecipientAfterUse: true,
                    getViableRecipients: () => getUnrewardedAdventurers(adventure, rewards).filter(id => isViableForPortraitChangeWithTrait(id, ['Animal'])),
                    resolveId: (def, recipient) => PrefabPersons[recipient].imageName,
                    resolveContent: (def, recipient) => Persons[recipient].name + ' ' + def.content,
                    extraRewards: (def, recipient) => [Reward.traitLoss('Animal', recipient)]
                }));
                break;
            case 'building': {
                // Soft limit for rewardAmount of buildings (getting more than one will be very rare)
                if (rewardAmount > adventure.possibleRewardsBase[rewardIndex]?.amount)
                    rewardAmount = Math.round(adventure.possibleRewardsBase[rewardIndex].amount + rewardAmount / 10);
                rewards.push(...buildRewardObjects([{...reward, type: 'building'}], {
                    rewardAmount,
                    resolveBuildingId: (id, currentRewards) => getBuildingRewardId([id], currentRewards)
                }));
                break;
            }
            case 'person': {
                const amount = adjustRewardAmountForNewPersons(rewardAmount, reward, adventure, rewardIndex);
                rewards.push(...buildRewardObjects([{...reward, type: 'person'}], {
                    rewardAmount: amount,
                    resolvePersonId: (id, currentRewards) => {
                        const newPerson = getPersonRewardId([id], currentRewards);
                        PersonsEncounteredThisRun.push(newPerson);
                        return newPerson;
                    }
                }));
                break;
            }
            case 'person-undead': {
                const amount = adjustRewardAmountForNewPersons(rewardAmount, reward, adventure, rewardIndex);
                rewards.push(...buildRewardObjects([{...reward, type: 'person-undead'}], {
                    rewardAmount: amount,
                    resolvePersonId: (id, currentRewards) => {
                        const newPerson = getPersonRewardId([id], currentRewards);
                        PersonsEncounteredThisRun.push(newPerson);
                        return newPerson;
                    }
                }));
                break;
            }
            case 'region':
                rewards.push(...buildRewardObjects([{...reward}], {
                    isRegionUnlocked: (id) => UnlockedRegions.includes(id)
                }));
                break;
            case 'visitor':
                rewards.push(...buildRewardObjects([{...reward}], {
                    isVisitorUnlocked: (id) => UnlockedVisitors.includes(id) || !UnlockedUniqueBuildings.includes('building-visitors-hall')
                }));
                break;
            case 'innovation':
                rewards.push(...buildRewardObjects([{...reward}], {
                    shouldSkip: () => isDoubleReward,
                    isInnovationUnlocked: (id) => UnlockedInnovations.includes(id)
                }));
                break;
            case 'text':
                rewards.push(...buildRewardObjects([{...reward}], {
                    rewardAmount,
                    shouldSkip: () => isDoubleReward
                }));
                break;
            default:
                console.log("Unknown reward type in adventure " + (adventureId ?? 'unknown'));
        }

        if (rewards.length > rememberRewardsLength && reward.onlyFirstRewardWithThisTag) {
            firstRewardWithThisTagWasGiven = true;
        }
        if (rewards.length > rememberRewardsLength)
            rewardCount++;
    }

    return rewards;
}

let personRewardFrustrationCounterCounter = 0; /* Counter for countering frustration */
const frustrationLimit = 7; /* If a player had this many chances of earning a person, but did not, just give it to him already - they earned it */
function adjustRewardAmountForNewPersons (rewardAmount, reward, adventure, rewardIndex) {
    // Soft limit for rewardAmount of persons (getting more than one will be very rare)
    if (rewardAmount > adventure.possibleRewardsBase[rewardIndex].amount)
        rewardAmount = Math.round(adventure.possibleRewardsBase[rewardIndex].amount + rewardAmount / 10);
    // Soft limit the rewardAmount of persons if the player already has more than X persons idling. It's still possible, but very unlikely.
    const countUnassignedPersons = Object.values(Persons).filter(person => person.assignment === null).length;
    if (countUnassignedPersons >= 7)
        rewardAmount -= 0.5;
    if (countUnassignedPersons >= 10)
        rewardAmount -= 0.5;

    // Counter frustration with a counter
    if (rewardAmount < 1)
        personRewardFrustrationCounterCounter++;
    else
        personRewardFrustrationCounterCounter = 0;
    if (personRewardFrustrationCounterCounter > frustrationLimit) {
        personRewardFrustrationCounterCounter = 0;
        rewardAmount = 1;
    }

    // do respect the base reward
    if (rewardAmount < reward.baseAmount)
        rewardAmount = reward.baseAmount;

    return rewardAmount;
}

function getUnrewardedAdventurers (adventure, rewards) {
    const adventurers = adventure.assignedPersonIds;
    const unrewardedAdventurers = adventurers.filter(key => {
        return !rewards?.some(reward => reward.recipient === key); // remove all adventurers that are already being rewarded
    });

    // Usually we do not want the same person to gain more than one reward at once.
    // But for unique adventures it is fine to reward the same persons with multiple rewards as a fallback.
    // This is better than missing out on rewards that would otherwise be impossible to obtain.
    // I.e., there are minor adventures that allow only one assigned person, but have two personal rewards like 1x buff 1x report-style-change.
    if (unrewardedAdventurers.length > 0)
        return unrewardedAdventurers;
    else if (adventure.onlyOnce === true)
        return adventurers;
    else
        return [];
}

// Predicate variants for generic viable-recipient checks
function isViableForSkillIncrease(personId, skillName) {
    return Persons[personId][skillName + 'Base'] < PersonSkillMax &&
           !Persons[personId].invisibleTags?.includes('canNotLevel');
}

function isViableForTraitGain(personId, traitName) {
    return Persons[personId].specialTraits.length < PersonTraitsMax &&
           !Persons[personId].invisibleTags?.includes('canNotLevel') &&
           !Persons[personId].specialTraits.includes(traitName);
}

function isViableForTraitLoss(personId, traitName) {
    return Persons[personId].specialTraits.includes(traitName);
}

function isViableForBuff(personId, buffName) {
    const person = Persons[personId];
    if (person.buffs.includes(buffName)) return false;
    if (person.invisibleTags?.includes('canNotBeBuffed')) return false;
    if (buffName.includes('-x') && person.buffs.includes(buffName.replace('-x', '-' + Buffs[buffName].maxLevel))) return false;
    if (Buffs[buffName].notApplicable.some(b => person.specialTraits.includes(b))) return false;
    return true;
}

function isViableForBuffRemoval(personId, buffName) {
    return Persons[personId].buffs.includes(buffName);
}

function isViableForReportStyle(personId, styleName) {
    const rs = Persons[personId].reportStyle;
    return rs !== styleName && rs !== 'first-person';
}

function isViableForPortraitChange(personId) {
    const p = Persons[personId];
    if (p.imageName !== PrefabPersons[personId].imageName) return false;
    if (p.imageName.includes('special')) return false;
    if (p.imageName.includes('undead')) return false;
    return true;
}

function isViableForPortraitChangeWithTrait(personId, requiredTraits) {
    if (!Persons[personId].specialTraits.some(a => requiredTraits.includes(a))) return false;
    if (Persons[personId].imageName.includes('special')) return false;
    return true;
}


export function getBuildingRewardId (rewardIds, rewards) {
    if (rewardIds === 'any' || rewardIds[0] === 'any'){

        // In half of all cases, the next logical building blueprint should be the one that is rewarded.
        // But not in all cases, to allow for people to experience unique stories each playthrough.
        if (Math.random() > 0.5)
            return getNextHelpfulBuildingBlueprint();

        const allBuildings = Object.keys(PrefabBuildings);

        const filteredBuildings = allBuildings.filter(key => {
            const unlockAllowed = PrefabBuildings[key].allowRandomUnlock;
            const isNotInInventory = !InventoryItems.some(item => item.prefabId === key);
            const isNotRewardAlready = !rewards.some(reward => reward.id === key);
            const isNotUnlockedUnique = !UnlockedUniqueBuildings.includes(key);
            return unlockAllowed && isNotInInventory && isNotRewardAlready && isNotUnlockedUnique;
        });

        if (filteredBuildings.length > 0) {
            return getRandomElement(filteredBuildings);
        } else {
            console.log("Tried to provide random building reward, but couldn't find a viable one.");
            return null;
        }
    }

    const buildingReward = getRandomElement(rewardIds);
    if (!InventoryItems.some(item => item.prefabId === buildingReward) &&
        !rewards.some(reward => reward.id === buildingReward) &&
        !UnlockedUniqueBuildings.includes(buildingReward)
    ) {
        return buildingReward;
    }

    return null;
}

export function getPersonRewardId (rewardIds, rewards) {
    if (rewardIds === 'any' || rewardIds[0] === 'any'){
        const allPersons = Object.keys(PrefabPersons);

        const filteredPersons = allPersons.filter(key => {
            const unlockAllowed = PrefabPersons[key].allowRandomUnlock;
            const isNotUnlockedAlready = !Persons.hasOwnProperty(key);
            const isNotRewardAlready = !rewards.some(reward => reward.id === key);
            const isNotEncounteredThisRun = !PersonsEncounteredThisRun.includes(key);
            return unlockAllowed && isNotUnlockedAlready && isNotRewardAlready && isNotEncounteredThisRun;
        });

        if (filteredPersons.length > 0) {
            return getRandomElement(filteredPersons);
        } else {
            console.log("Tried to provide random person reward, but couldn't find a viable one.");
            return null;
        }
    }

    rewardIds = rewardIds.filter(id => !PersonsEncounteredThisRun.includes(id));
    if (rewardIds.length === 0) {
        console.log("Tried to provide a specific person reward, but couldn't find a viable one.");
        return null;
    }

    const personReward = getRandomElement(rewardIds);
    if (!Persons.hasOwnProperty(personReward)) {
        if (!rewards.some(reward => reward.id === personReward))
            return personReward;
    }
    else
        return null;
}
