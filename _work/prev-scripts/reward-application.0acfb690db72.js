import {Persons, UnlockedRegions} from './state.db96310d5d48.js';
import {zombifyName} from './text-manufactory.2ad4f3954287.js';
import {addResource} from './resource-system.877ce7ae0dc5.js';
import {addPersonTrait, receiveNewPerson, removePersonTrait, setPersonPortrait, setPersonReportStyle, setPersonSkills} from './person-system.3261498d89b6.js';
import {addBuffToPerson, removeBuffFromPerson} from './person-buff-system.4cffc0783b81.js';
import {addToInventory} from './inventory.212a7cd966f3.js';
import {unlockVisitor} from './visitor-unlock.c4252c5827dd.js';
import {addInnovation} from './innovations-system.b2a8c197b46e.js';
import {PrefabPersons} from './_game-data.edf2159c5424.js';


// Turns rewards into game state.
// reward-system.js only knows what a reward looks like, how to build one and how to draw one.
// reward-application.js knows all the specific game systems and applies the game state changes.
// This solves an import cycle.

export function claimRewards(rewards) {
    for (let index in rewards) {
        const reward = rewards[index];
        switch(reward.type) {
            case 'resource':
                addResource(reward.id, reward.amount);
                break;
            case 'skill':
                const oldBaseValue = Persons[reward.recipient][reward.id + 'Base'];
                setPersonSkills(reward.recipient, reward.id, oldBaseValue + 1);
                break;
            case 'trait':
                addPersonTrait(reward.recipient, reward.id);
                break;
            case 'trait-loss':
                removePersonTrait(reward.recipient, reward.id);
                break;
            case 'buff':
                addBuffToPerson(Persons[reward.recipient], reward.id);
                break;
            case 'buff-remove':
                removeBuffFromPerson(Persons[reward.recipient], reward.id);
                break;
            case 'report-style-change':
                setPersonReportStyle(reward.recipient, reward.id);
                break;
            case 'portrait-change':
                if (Persons[reward.recipient].reportStyle === 'zombie') {
                    setPersonReportStyle(reward.recipient, PrefabPersons[reward.recipient].reportStyle);
                    if (Persons[reward.recipient].invisibleTags)
                        Persons[reward.recipient].invisibleTags = Persons[reward.recipient].invisibleTags.filter(item => item !== 'dungeonZombie');
                    Persons[reward.recipient].name = PrefabPersons[reward.recipient].name;
                }
                if (Persons[reward.recipient].reportStyle === 'cursed-animal')
                    setPersonReportStyle(reward.recipient, PrefabPersons[reward.recipient].reportStyle);

                setPersonPortrait(reward.recipient, reward.id);

                if (reward.id.includes('undead'))
                    setPersonReportStyle(reward.recipient, 'zombie');
                if (reward.id.includes('animal'))
                    setPersonReportStyle(reward.recipient, 'cursed-animal');
                break;
            case 'building':
                addToInventory(reward.id);
                break;
            case 'person':
                receiveNewPerson(reward.id);
                break;
            case 'person-undead': {
                receiveNewPerson(reward.id);
                const person = Persons[reward.id];
                if (!person)
                    break;
                setPersonPortrait(reward.id, person.imageName.replace('.webp', '-undead.webp'));
                setPersonReportStyle(reward.id, 'zombie');
                addPersonTrait(reward.id, 'Undead');
                person.name = zombifyName(PrefabPersons[reward.id].name);
                person.invisibleTags.push('dungeonZombie');
                break;
            }
            case 'region':
                if (!UnlockedRegions.includes(reward.id)) {
                    UnlockedRegions.push(reward.id);
                    document.dispatchEvent(new CustomEvent('OnAdventureRegionReveal', {detail: {regionId: reward.id}}));
                }
                break;
            case 'visitor':
                unlockVisitor(reward.id);
                break;
            case 'innovation':
                addInnovation(reward.id);
                break;
            case 'text':
                break;
            default:
                console.log("Unknown reward type " + reward.type);
        }
    }

    document.dispatchEvent(new CustomEvent('OnRewardsClaimed', { detail: {rewards: rewards}}));
}