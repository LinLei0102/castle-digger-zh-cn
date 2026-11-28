import {Persons, PersonSkillMax} from './state.db96310d5d48.js';
import {createImage} from './ui-html.deb034b8b25e.js';
import {getNewAndUsefulInnovationKey} from './innovations-system.b2a8c197b46e.js';
import {getPersonRewardId} from './adventure-calculate-rewards.c685ef4b3f69.js';
import {createRewardDisplay, Reward} from './reward-system.1db2161125a4.js';
import {PrefabPersons, Buffs} from './_game-data.edf2159c5424.js';
import {t} from './i18n.8124385e0815.js';


document.addEventListener('OnBuildingConstructionFinish', function(event) {
    if (!event.detail.isNew)
        return;

    const previousBuildingId = event.detail.building.previousBuildingId;
    /* A construction can finish without a worker, and then there is nobody to
     * send exploring. */
    const personId = event.detail.previousWorkers?.[0];
    if (!personId)
        return;
    switch (previousBuildingId) { //not using a pattern here, because it's not certain if all ruins will use this pattern
        case 'rock-addon-ruins-1':
            sendMessageForClaimingRuins(1,1, personId);
            break;
        case 'rock-addon-ruins-2':
            sendMessageForClaimingRuins(2,1, personId);
            break;
        case 'rock-addon-ruins-3':
            sendMessageForClaimingRuins(3,2, personId);
            break;
        case 'rock-addon-ruins-4':
            sendMessageForClaimingRuins(4,2, personId);
            break;
        case 'rock-addon-ruins-5':
            sendMessageForClaimingRuins(5,3, personId);
            break;
        case 'rock-addon-ruins-6':
            sendMessageForClaimingRuins(6,3, personId);
            break;
    }
});


window.sendMessageForClaimingRuins = function sendMessageForClaimingRuins (ruinId, rewardLevel, personId) {
    const ruinNames = [
        'ui.general.unknown',
        'message.ruins.name.sunkenVault',
        'message.ruins.name.forgottenHollow',
        'message.ruins.name.deep',
        'message.ruins.name.buriedBastion',
        'message.ruins.name.blackenedReliquary',
        'message.ruins.name.echoingCrypts'
    ];
    const person = Persons[personId];
    let text = t('message.ruins.explored.body', {name: person.name});
    let rewards = [];

    text += `<div class="rewards-adventurers"><figure class="person-ui-token" data-tooltip-keys="@person" data-prefab-id="${personId}">${createImage(person.imageName, "mission-report-adventurer", `alt="${personId}"`, {bgColor: person.bgColor})}<figcaption>${t('message.ruins.mindAged', {name: person.name, years: Math.round(Math.random() * 50 + 3)})}</figcaption></figure></div>`;

    // 1. ######### Champion title #########
    rewards.push(Reward.buff(`ruin-champion-${ruinId}`, personId, t('message.ruins.championBuff', {title: Buffs[`ruin-champion-${ruinId}`].name})));



    // 2. ######### Old Knowledge discovered #########
    const usefulInnovationKey = getNewAndUsefulInnovationKey("dungeon-ruin");
    if (usefulInnovationKey)
        rewards.push(Reward.innovation(usefulInnovationKey));
    else
        console.log('Could not reward any new and useful innovation.');
    

    // ######### Add some flavor text #########

    text += `           
            <div class="parchment">
                <div class="background"></div>
                <p>${generateFlavorText(ruinId)}</p>
                <span class="signature">~${Persons[personId].name}</span>
                <div class="folds"></div>
            </div>
        `;

    // 3. ######### Add some weirdness to the rewards #########

    let valid = false;
    let attempts = 0;
    const maxAttempts = 10;

    while (!valid && attempts < maxAttempts) {
        let choice = Math.floor(Math.random() * 12);
        switch (choice) {
            case 0:
                if (!Persons['special-pet-rock']) {
                    rewards.push(Reward.person('special-pet-rock'));
                    valid = true;
                }
                else if (!Persons['special-companion-rock']) {
                    rewards.push(Reward.person('special-companion-rock'));
                    valid = true;
                }
                break;
            case 1:
                if (!Persons['special-archmagus']) {
                    rewards.push(Reward.person('special-archmagus'));
                    valid = true;
                }
                break;
            case 2:
                if (!Persons['special-archpriestess']) {
                    rewards.push(Reward.person('special-archpriestess'));
                    valid = true;
                }
                break;
            case 3:
                if (!Persons['special-archdame']) {
                    rewards.push(Reward.person('special-archdame'));
                    valid = true;
                }
                break;
            case 4:
                rewards.push(Reward.personUndead(getPersonRewardId('any', rewards)));
                valid = true;
                break;
            case 5:
                if (!Persons['special-golem']) {
                    rewards.push(Reward.person('special-golem'));
                    valid = true;
                }
                break;
            case 6:
                // Turn into an undead
                if (Persons[personId].imageName === PrefabPersons[personId].imageName && !Persons[personId].imageName.includes('special')) {
                    rewards.push(Reward.portraitChange(Persons[personId].imageName.replace('.webp', '-undead.webp'), personId, t('message.ruins.killed', {name: Persons[personId].name})));
                    rewards.push(Reward.trait('Undead', personId));
                    valid = true;
                }
                break;
            case 7:
                // Turn into a random animal
                const animalPortraits = ['portraits/webp/special-animal-1.webp','portraits/webp/special-animal-2.webp', 'portraits/webp/special-animal-3.webp', 'portraits/webp/special-animal-4.webp', 'portraits/webp/special-animal-5.webp',
                    'portraits/webp/special-animal-6.webp', 'portraits/webp/special-animal-7.webp', 'portraits/webp/special-animal-8.webp', 'portraits/webp/special-animal-9.webp', 'portraits/webp/special-animal-10.webp',
                    'portraits/webp/special-animal-11.webp', 'portraits/webp/special-animal-12.webp', 'portraits/webp/special-animal-13.webp', 'portraits/webp/special-animal-14.webp', 'portraits/webp/special-animal-15.webp'];
                if (!Persons[personId].imageName.includes('undead') && !Persons[personId].imageName.includes('special')) {
                    rewards.push(Reward.portraitChange(getRandomElement(animalPortraits), personId, t('message.ruins.morphed', {name: Persons[personId].name})));
                    rewards.push(Reward.trait('Animal', personId));
                    valid = true;
                }
                break;
            case 8:
                if (!Persons[personId].buffs.includes('ascetic')){
                    rewards.push(Reward.buff('ascetic', personId, t('message.ruins.ascetic')));
                    valid = true;
                }
                break;
            case 9:
                if (!Persons[personId].buffs.includes('great-builder')){
                    rewards.push(Reward.buff('great-builder', personId));
                    valid = true;
                }
                break;
            case 10:
                if (!Persons[personId].buffs.includes('great-forager')){
                    rewards.push(Reward.buff('great-forager', personId));
                    valid = true;
                }
                break;
            case 11:
                if (!Persons[personId].buffs.includes('great-worker')){
                    rewards.push(Reward.buff('great-worker', personId));
                    valid = true;
                }
                break;
            default:
                rewards.push(Reward.personUndead(getPersonRewardId('any', rewards)));
                valid = true;
                break;
        }

        attempts++;
        if (attempts >= maxAttempts) {
            rewards.push(Reward.personUndead(getPersonRewardId('any', rewards)));
            valid = true;
        }
    }

    // Change report style (or not)
    let choice = Math.floor(Math.random() * 5);
    switch (choice) {
        case 0:
            if (Persons[personId].reportStyle === 'default')
                rewards.push(Reward.reportStyleChange('lunatic', personId, t('message.ruins.lunatic', {name: Persons[personId].name})));
            break;
        case 1:
            if (Persons[personId].reportStyle === 'default')
                rewards.push(Reward.reportStyleChange('sad', personId, t('message.ruins.sad', {name: Persons[personId].name})));
            break;
        default:
            break;
    }


    // 4. ######### Resources based on skill #########
    const skillFactor = (Persons[personId].skillBuilder + Persons[personId].skillForager + Persons[personId].skillWorker) / (PersonSkillMax * 3);
    rewards.push(Reward.resource('money-florin', Math.ceil((Math.random() + skillFactor * 2) * rewardLevel)));
    rewards.push(Reward.resource('iron-ore', Math.ceil((Math.random() * 50 + skillFactor * 100) * rewardLevel)));
    rewards.push(Reward.resource('silver-ore', Math.ceil((Math.random() * 25 + skillFactor * 50) * rewardLevel)));
    rewards.push(Reward.resource('gold-ore', Math.ceil((Math.random() * 12 + skillFactor * 25) * rewardLevel)));
    rewards.push(Reward.resource('sun-crystal', Math.ceil((Math.random() * 0.5 + skillFactor) * rewardLevel)));


    text += t('message.ruins.collapsed');

    const ruinName = t(ruinNames[ruinId]);
    MessageQueue.addMessage(t('message.ruins.explored.heading', {ruinName: ruinName}), text + createRewardDisplay(rewards), 'ClaimRewards', {closeButtonText: t('message.ruins.close'), rewards: rewards});

    const ruinsClaimedEvent = new CustomEvent('OnRuinsClaimed', { detail: { ruinName: ruinName, championName: Persons[personId].name} });
    document.dispatchEvent(ruinsClaimedEvent);
}


function getRandomElement(array) {
    return array[Math.floor(Math.random() * array.length)];
}

function generateFlavorText(ruinId) {
    if (!dungeonFlavorText[ruinId]) {
        return t('message.ruins.unknownFlavor');
    }

    const ruin = dungeonFlavorText[ruinId];
    const opening = t(ruin.opening[Math.floor(Math.random() * ruin.opening.length)]);
    const middle = t(ruin.middle[Math.floor(Math.random() * ruin.middle.length)]);
    const closing = t(ruin.closing[Math.floor(Math.random() * ruin.closing.length)]);
    const realityBlend = t(realityBlendVariants[Math.floor(Math.random() * realityBlendVariants.length)]);

    return `${opening} ${middle} ${closing} ${realityBlend}`;
}


const dungeonFlavorText = {
    1: {
        opening: [
            "message.ruins.flavor.1.opening.0",
            "message.ruins.flavor.1.opening.1",
            "message.ruins.flavor.1.opening.2",
            "message.ruins.flavor.1.opening.3",
            "message.ruins.flavor.1.opening.4",
            "message.ruins.flavor.1.opening.5",
            "message.ruins.flavor.1.opening.6",
            "message.ruins.flavor.1.opening.7",
            "message.ruins.flavor.1.opening.8",
            "message.ruins.flavor.1.opening.9"
        ],
        middle: [
            "message.ruins.flavor.1.middle.0",
            "message.ruins.flavor.1.middle.1",
            "message.ruins.flavor.1.middle.2",
            "message.ruins.flavor.1.middle.3",
            "message.ruins.flavor.1.middle.4",
            "message.ruins.flavor.1.middle.5",
            "message.ruins.flavor.1.middle.6",
            "message.ruins.flavor.1.middle.7",
            "message.ruins.flavor.1.middle.8",
            "message.ruins.flavor.1.middle.9"
        ],
        closing: [
            "message.ruins.flavor.1.closing.0",
            "message.ruins.flavor.1.closing.1",
            "message.ruins.flavor.1.closing.2",
            "message.ruins.flavor.1.closing.3",
            "message.ruins.flavor.1.closing.4",
            "message.ruins.flavor.1.closing.5",
            "message.ruins.flavor.1.closing.6",
            "message.ruins.flavor.1.closing.7",
            "message.ruins.flavor.1.closing.8",
            "message.ruins.flavor.1.closing.9"
        ]
    },
    2: {
        opening: [
            "message.ruins.flavor.2.opening.0",
            "message.ruins.flavor.2.opening.1",
            "message.ruins.flavor.2.opening.2",
            "message.ruins.flavor.2.opening.3",
            "message.ruins.flavor.2.opening.4",
            "message.ruins.flavor.2.opening.5",
            "message.ruins.flavor.2.opening.6",
            "message.ruins.flavor.2.opening.7",
            "message.ruins.flavor.2.opening.8",
            "message.ruins.flavor.2.opening.9"
        ],
        middle: [
            "message.ruins.flavor.2.middle.0",
            "message.ruins.flavor.2.middle.1",
            "message.ruins.flavor.2.middle.2",
            "message.ruins.flavor.2.middle.3",
            "message.ruins.flavor.2.middle.4",
            "message.ruins.flavor.2.middle.5",
            "message.ruins.flavor.2.middle.6",
            "message.ruins.flavor.2.middle.7",
            "message.ruins.flavor.2.middle.8",
            "message.ruins.flavor.2.middle.9"
        ],
        closing: [
            "message.ruins.flavor.2.closing.0",
            "message.ruins.flavor.2.closing.1",
            "message.ruins.flavor.2.closing.2",
            "message.ruins.flavor.2.closing.3",
            "message.ruins.flavor.2.closing.4",
            "message.ruins.flavor.2.closing.5",
            "message.ruins.flavor.2.closing.6",
            "message.ruins.flavor.2.closing.7",
            "message.ruins.flavor.2.closing.8",
            "message.ruins.flavor.2.closing.9"
        ]
    },
    3: {
        opening: [
            "message.ruins.flavor.3.opening.0",
            "message.ruins.flavor.3.opening.1",
            "message.ruins.flavor.3.opening.2",
            "message.ruins.flavor.3.opening.3",
            "message.ruins.flavor.3.opening.4",
            "message.ruins.flavor.3.opening.5",
            "message.ruins.flavor.3.opening.6",
            "message.ruins.flavor.3.opening.7",
            "message.ruins.flavor.3.opening.8",
            "message.ruins.flavor.3.opening.9"
        ],
        middle: [
            "message.ruins.flavor.3.middle.0",
            "message.ruins.flavor.3.middle.1",
            "message.ruins.flavor.3.middle.2",
            "message.ruins.flavor.3.middle.3",
            "message.ruins.flavor.3.middle.4",
            "message.ruins.flavor.3.middle.5",
            "message.ruins.flavor.3.middle.6",
            "message.ruins.flavor.3.middle.7",
            "message.ruins.flavor.3.middle.8",
            "message.ruins.flavor.3.middle.9"
        ],
        closing: [
            "message.ruins.flavor.3.closing.0",
            "message.ruins.flavor.3.closing.1",
            "message.ruins.flavor.3.closing.2",
            "message.ruins.flavor.3.closing.3",
            "message.ruins.flavor.3.closing.4",
            "message.ruins.flavor.3.closing.5",
            "message.ruins.flavor.3.closing.6",
            "message.ruins.flavor.3.closing.7",
            "message.ruins.flavor.3.closing.8",
            "message.ruins.flavor.3.closing.9"
        ]
    },
    4: {
        opening: [
            "message.ruins.flavor.4.opening.0",
            "message.ruins.flavor.4.opening.1",
            "message.ruins.flavor.4.opening.2",
            "message.ruins.flavor.4.opening.3",
            "message.ruins.flavor.4.opening.4",
            "message.ruins.flavor.4.opening.5",
            "message.ruins.flavor.4.opening.6",
            "message.ruins.flavor.4.opening.7",
            "message.ruins.flavor.4.opening.8",
            "message.ruins.flavor.4.opening.9"
        ],
        middle: [
            "message.ruins.flavor.4.middle.0",
            "message.ruins.flavor.4.middle.1",
            "message.ruins.flavor.4.middle.2",
            "message.ruins.flavor.4.middle.3",
            "message.ruins.flavor.4.middle.4",
            "message.ruins.flavor.4.middle.5",
            "message.ruins.flavor.4.middle.6",
            "message.ruins.flavor.4.middle.7",
            "message.ruins.flavor.4.middle.8",
            "message.ruins.flavor.4.middle.9"
        ],
        closing: [
            "message.ruins.flavor.4.closing.0",
            "message.ruins.flavor.4.closing.1",
            "message.ruins.flavor.4.closing.2",
            "message.ruins.flavor.4.closing.3",
            "message.ruins.flavor.4.closing.4",
            "message.ruins.flavor.4.closing.5",
            "message.ruins.flavor.4.closing.6",
            "message.ruins.flavor.4.closing.7",
            "message.ruins.flavor.4.closing.8",
            "message.ruins.flavor.4.closing.9"
        ]
    },
    5: {
        opening: [
            "message.ruins.flavor.5.opening.0",
            "message.ruins.flavor.5.opening.1",
            "message.ruins.flavor.5.opening.2",
            "message.ruins.flavor.5.opening.3",
            "message.ruins.flavor.5.opening.4",
            "message.ruins.flavor.5.opening.5",
            "message.ruins.flavor.5.opening.6",
            "message.ruins.flavor.5.opening.7",
            "message.ruins.flavor.5.opening.8",
            "message.ruins.flavor.5.opening.9"
        ],
        middle: [
            "message.ruins.flavor.5.middle.0",
            "message.ruins.flavor.5.middle.1",
            "message.ruins.flavor.5.middle.2",
            "message.ruins.flavor.5.middle.3",
            "message.ruins.flavor.5.middle.4",
            "message.ruins.flavor.5.middle.5",
            "message.ruins.flavor.5.middle.6",
            "message.ruins.flavor.5.middle.7",
            "message.ruins.flavor.5.middle.8",
            "message.ruins.flavor.5.middle.9"
        ],
        closing: [
            "message.ruins.flavor.5.closing.0",
            "message.ruins.flavor.5.closing.1",
            "message.ruins.flavor.5.closing.2",
            "message.ruins.flavor.5.closing.3",
            "message.ruins.flavor.5.closing.4",
            "message.ruins.flavor.5.closing.5",
            "message.ruins.flavor.5.closing.6",
            "message.ruins.flavor.5.closing.7",
            "message.ruins.flavor.5.closing.8",
            "message.ruins.flavor.5.closing.9"
        ]
    },
    6: {
        opening: [
            "message.ruins.flavor.6.opening.0",
            "message.ruins.flavor.6.opening.1",
            "message.ruins.flavor.6.opening.2",
            "message.ruins.flavor.6.opening.3",
            "message.ruins.flavor.6.opening.4",
            "message.ruins.flavor.6.opening.5",
            "message.ruins.flavor.6.opening.6",
            "message.ruins.flavor.6.opening.7",
            "message.ruins.flavor.6.opening.8",
            "message.ruins.flavor.6.opening.9"
        ],
        middle: [
            "message.ruins.flavor.6.middle.0",
            "message.ruins.flavor.6.middle.1",
            "message.ruins.flavor.6.middle.2",
            "message.ruins.flavor.6.middle.3",
            "message.ruins.flavor.6.middle.4",
            "message.ruins.flavor.6.middle.5",
            "message.ruins.flavor.6.middle.6",
            "message.ruins.flavor.6.middle.7",
            "message.ruins.flavor.6.middle.8",
            "message.ruins.flavor.6.middle.9"
        ],
        closing: [
            "message.ruins.flavor.6.closing.0",
            "message.ruins.flavor.6.closing.1",
            "message.ruins.flavor.6.closing.2",
            "message.ruins.flavor.6.closing.3",
            "message.ruins.flavor.6.closing.4",
            "message.ruins.flavor.6.closing.5",
            "message.ruins.flavor.6.closing.6",
            "message.ruins.flavor.6.closing.7",
            "message.ruins.flavor.6.closing.8",
            "message.ruins.flavor.6.closing.9"
        ]
    }
};

const realityBlendVariants = [
    "message.ruins.flavor.reality.0",
    "message.ruins.flavor.reality.1",
    "message.ruins.flavor.reality.2",
    "message.ruins.flavor.reality.3",
    "message.ruins.flavor.reality.4",
    "message.ruins.flavor.reality.5",
    "message.ruins.flavor.reality.6",
    "message.ruins.flavor.reality.7",
    "message.ruins.flavor.reality.8",
    "message.ruins.flavor.reality.9",
    "message.ruins.flavor.reality.10",
    "message.ruins.flavor.reality.11",
    "message.ruins.flavor.reality.12",
    "message.ruins.flavor.reality.13",
    "message.ruins.flavor.reality.14",
    "message.ruins.flavor.reality.15",
    "message.ruins.flavor.reality.16",
    "message.ruins.flavor.reality.17",
    "message.ruins.flavor.reality.18",
    "message.ruins.flavor.reality.19"
];