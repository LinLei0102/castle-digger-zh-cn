import {Buildings, CurrentResources, CurrentVisitor, CurrentVisitorId, CurrentVisitorProgress, NextVisitorProgress, Persons, PersonsEncounteredThisRun, RememberLastVisitors, setState, UnlockedUniqueBuildings, UnlockedVisitors, VisitorMemory} from './state.db96310d5d48.js';
import {getNextHelpfulBuildingBlueprint, getNextViableDrifterInnovation} from './progression-suggestion.e8b1f2a041bc.js';
import {createImage} from './ui-html.deb034b8b25e.js';
import {timeFormatDisplay} from './utils.147fef576016.js';
import {addResource, removeResource} from './resource-system.877ce7ae0dc5.js';
import {updatePersonAssignmentDisplay} from './person-token-representation.d694983c23cd.js';
import {receiveNewPerson, setPersonSkills, turnPersonIntoThrall} from './person-system.3261498d89b6.js';
import {addBuffToPerson} from './person-buff-system.4cffc0783b81.js';
import {trySetPersonAssignment, unassignPerson} from './person-assignment.e93329f0e2e8.js';
import {addToInventory} from './inventory.212a7cd966f3.js';
import {addInnovation} from './innovations-system.b2a8c197b46e.js';
import {updateCountdownDisplay} from './countdown.0e600fba6daf.js';
import {Resources, Buffs, PrefabBuildings, PrefabPersons, Visitors, Innovations} from './_game-data.edf2159c5424.js';
import {t} from './i18n.8124385e0815.js';


const minTimeBetweenVisits = 450;
const minVisitDuration = 300;
const maxVisitDuration = 600;
let visitorHallAvailable = false;
let visitorsHallBuilding = null;

document.addEventListener('OnGameStart', function() {
    visitorsHallBuilding = Object.values(Buildings).find(building =>
        building.prefabId === "building-visitors-hall" &&
        !building.inConstruction &&
        !building.partOfLargerBuilding
    );

    if (visitorsHallBuilding) {
        visitorHallAvailable = true;
        visitorsHallBuilding.Element.dataset.tooltipVisitorsHallStatus = t('game.visitor.hall.waiting');
    }
}, { once: true });
document.addEventListener('OnBuildingConstructionFinish', function(event) {
    if (event.detail.building.special?.visitorsHall) {
        visitorHallAvailable = true;
        visitorsHallBuilding = event.detail.building;
        visitorsHallBuilding.Element.dataset.tooltipVisitorsHallStatus = t('game.visitor.hall.waiting');
    }
});
document.addEventListener('OnBuildingChange', function(event) {
    if (!event.detail.previousBuilding.special?.visitorsHall)
        return;
    if (event.detail.previousBuilding.partOfLargerBuilding)
        return;
    visitorHallAvailable = false;
    if (event.detail.newBuilding.Element?.dataset?.tooltipVisitorsHallStatus) {
        delete event.detail.newBuilding.Element.dataset.tooltipVisitorsHallStatus;
    }
});

function updateProgressCounter () {
    visitorsHallBuilding = Object.values(Buildings).filter(building => building.prefabId === "building-visitors-hall" && !building.inConstruction && !building.partOfLargerBuilding)[0];
    if (!visitorsHallBuilding)
        return;
    const timer = visitorsHallBuilding.Element?.querySelector(".visitor-wrap .time-left");
    if (timer)
        updateCountdownDisplay(timer, CurrentVisitorProgress, CurrentVisitor.visitDuration);

    const counter = visitorsHallBuilding.Element?.querySelector('.visitor-stay-in-progress .time-left .counter');
    if (counter)
        counter.innerText = timeFormatDisplay(CurrentVisitor.visitDuration - CurrentVisitorProgress, counter, 120).toString();
}

document.addEventListener('OnTick', function() {
    if (!UnlockedUniqueBuildings.includes('building-visitors-hall'))
        return;

    if (visitorHallAvailable && visitorsHallBuilding && visitorsHallBuilding?.Element) {
        if (CurrentVisitor && CurrentVisitor.visitTimerStarted)
            visitorsHallBuilding.Element.dataset.tooltipVisitorsHallStatus = t('game.visitor.hall.visiting', {name: CurrentVisitor.name, seconds: CurrentVisitor.visitDuration - CurrentVisitorProgress});
        else if (CurrentVisitor?.name)
            visitorsHallBuilding.Element.dataset.tooltipVisitorsHallStatus = t('game.visitor.hall.waitingAudience', {name: CurrentVisitor.name.toUpperCase()});
        else
            visitorsHallBuilding.Element.dataset.tooltipVisitorsHallStatus = t('game.visitor.hall.waiting');
    }

    if (CurrentVisitor) {

        // The visit only starts after the first audience.
        // I want a chill game, where you are not punished by looking away from the screen.
        if (CurrentVisitor.visitTimerStarted)
            setState('CurrentVisitorProgress', CurrentVisitorProgress + 1);

        if (!CurrentVisitor.visitDuration)
            CurrentVisitor.visitDuration = minVisitDuration;

        updateProgressCounter();
        if (CurrentVisitorProgress > CurrentVisitor.visitDuration) {
            trySendAwayVisitor();
        }
        return;
    }

    if (!visitorHallAvailable)
        return;

    if (Math.random() > 0.5)
        return;
    setState('NextVisitorProgress', NextVisitorProgress + 1);

    if (NextVisitorProgress >= minTimeBetweenVisits) {
        findNextVisitor();
        setState('NextVisitorProgress', 0);
    }
});

document.addEventListener('OnTickFastForward', function(e) {
    if (e.detail.seconds >= 3600 && !CurrentVisitor)
        setState('NextVisitorProgress', NextVisitorProgress + 250);
});


function findNextVisitor() {
    // Blocked visitors stay in the rotation on purpose: a blocked visitor that is
    // selected simply wastes this visitor chance instead of making the remaining
    // visitors appear more often.
    const filteredVisitors = UnlockedVisitors.filter(
        visitorId =>
            VisitorMemory[visitorId]?.removed !== true
            && !RememberLastVisitors.includes(visitorId)
    );

    if (filteredVisitors.length === 0)
        return;

    let nextVisitorId = filteredVisitors[Math.floor(Math.random() * filteredVisitors.length)];

    // Someone that is already one of the most common visitors should be less likely (re-roll once).
    const sortedByVisitCount = filteredVisitors.sort(
        (a, b) => (VisitorMemory[b]?.visitCount || 0) - (VisitorMemory[a]?.visitCount || 0)
    );
    const mostFrequentVisitors = sortedByVisitCount.slice(0, Math.ceil(sortedByVisitCount.length / 4));
    if (mostFrequentVisitors.includes(nextVisitorId)) {
        nextVisitorId = filteredVisitors[Math.floor(Math.random() * filteredVisitors.length)];
    }

    // The drifter should come more often if the player has accumulated money, and if he has an innovation to sell. That guy really likes the smell of coin.
    if (filteredVisitors.includes('trader-drifter-1') && getNextViableDrifterInnovation() !== null && !mostFrequentVisitors.includes('trader-drifter-1')){
        if (CurrentResources['money-florin'] > 100 && Math.random() > 0.5)
            nextVisitorId = 'trader-drifter-1';
        else if (CurrentResources['money-florin'] > 200  && Math.random() > 0.2)
            nextVisitorId = 'trader-drifter-1';
    }

    if (VisitorMemory[nextVisitorId]?.blocked === true)
        return;

    setVisitor(nextVisitorId);
}

export function setVisitorAppearanceAllowed(visitorId, allowed) {
    if (allowed === (VisitorMemory[visitorId]?.blocked !== true))
        return;

    if (!allowed && !VisitorMemory[visitorId])
        VisitorMemory[visitorId] = {blocked: true};
    else
        VisitorMemory[visitorId].blocked = !allowed;

    document.dispatchEvent(new CustomEvent('OnVisitorAppearanceChanged', {
        detail: {visitorId, allowed}
    }));
}

document.addEventListener('OnPressedVisitorDismissButton', function() {
    if (!CurrentVisitor)
        return;
    trySendAwayVisitor(false);
})

document.addEventListener('OnUIElementBtn', (event) => {
    if (event.detail.target.classList.contains('btn-refuse-visitor'))
        trySendAwayVisitor(false);
});

function trySendAwayVisitor (leaveMsg = true) {
    // Visitor must not leave while the popup is open
    if (document.querySelector('[data-ui-element-id="popup-visitor"]')) {
        console.log('Cannot remove visitor because the popup is still opened.');
        return;
    }
    setState('CurrentVisitorProgress', 0);
    if (CurrentVisitor && leaveMsg) {
        const imageName = CurrentVisitor.imageName?.[0];
        MessageQueue.addMessage(t('message.visitor.departed.heading', {name: CurrentVisitor.name}), t('message.visitor.departed.body', {image: (imageName) ? createImage(imageName, "", "") : '', name: CurrentVisitor.name, profession: CurrentVisitor.profession}), 'RemoveThisMessage', {
            closeButtonText: t('message.close.soBeIt'),
            manualRemovalId: 'current-visitor'
        });
    }
    else if (!leaveMsg) {
        MessageQueue.removeMessageManually('current-visitor');
    }
    setState('CurrentVisitor', null);
    setState('CurrentVisitorId', null);
    document.dispatchEvent(new CustomEvent('OnVisitorLeft'));
}

window.setVisitor = function setVisitor (visitorId) {
    setState('RememberLastVisitors', [...RememberLastVisitors.slice(-1), visitorId]); //remember the last two visitors. These can not be the next visitor.
    let rememberAlreadyOfferedPersons = [];
    setState('CurrentVisitor', structuredClone(Visitors[visitorId]));
    setState('CurrentVisitorId', visitorId);
    CurrentVisitor.denarAmount = roundPrice(Visitors[visitorId].moneyDenarBase * (1 + Math.random() / 10));

    if (VisitorMemory[visitorId]?.visitCount !== undefined) {
        VisitorMemory[visitorId].visitCount += 1;
    }
    else {
        VisitorMemory[visitorId] = {
            ...VisitorMemory[visitorId],
            happiness: VisitorMemory[visitorId]?.happiness ?? 0,
            visitCount: 0,
            miscValue: VisitorMemory[visitorId]?.miscValue ?? 0
        };
    }
    CurrentVisitor.visitCount = VisitorMemory[visitorId].visitCount;
    CurrentVisitor.happiness = VisitorMemory[visitorId].happiness;
    CurrentVisitor.visitDuration = Math.round(minVisitDuration + Math.random() * (maxVisitDuration - minVisitDuration));
    CurrentVisitor.visitTimerStarted = false;


    // misc value can be used to unlock certain trades
    for (let i=0; i < CurrentVisitor.trade.length; i++) {
        if (!CurrentVisitor.trade[i].options?.miscCost)
            continue;
        if (VisitorMemory[visitorId]?.miscValue < CurrentVisitor.trade[i].options.miscCost) {
            CurrentVisitor.trade[i].toRemove = true;
        }
        else {
            VisitorMemory[visitorId].miscValue -= CurrentVisitor.trade[i].options.miscCost;
        }
    }
    CurrentVisitor.trade = CurrentVisitor.trade.filter(item => !item.toRemove);

    // set up the trade values of CurrentVisitor from prefab base values and VisitorMemory
    for (let i=0; i < CurrentVisitor.trade.length; i++) {
        switch (CurrentVisitor.trade[i].type) {
            case 'resource':
                CurrentVisitor.trade[i].amount = CurrentVisitor.trade[i].amountBase;
                CurrentVisitor.trade[i].priceMultiplier *= 1 + ((Math.random() - 0.5) / 4); //+- 12.5 % of the multiplier in both directions
                break;
            case 'building':
                if (CurrentVisitor.trade[i].id === 'next')
                    CurrentVisitor.trade[i].id = getNextHelpfulBuildingBlueprint();
                CurrentVisitor.trade[i].priceMultiplier *= 1 + ((Math.random() - 0.5) / 2); //+- 25 % of the multiplier in both directions
                break;
            case 'person':
                if (CurrentVisitor.trade[i].id === 'any') {
                    const notUnlockedPersons = Object.keys(PrefabPersons).filter(key => {
                        const unlockAllowed = PrefabPersons[key].allowRandomUnlock;
                        const isNotUnlockedAlready = !Persons.hasOwnProperty(key);
                        const isNotEncounteredThisRun = !PersonsEncounteredThisRun.includes(key);
                        return unlockAllowed && isNotUnlockedAlready && isNotEncounteredThisRun && !rememberAlreadyOfferedPersons.includes(key);
                    });
                    const personId = notUnlockedPersons[Math.floor(Math.random() * notUnlockedPersons.length)];
                    rememberAlreadyOfferedPersons.push(personId);
                    CurrentVisitor.trade[i].id = personId;
                }
                else {
                    const availableIds = CurrentVisitor.trade[i].id.filter(id => !Persons.hasOwnProperty(id) && !rememberAlreadyOfferedPersons.includes(id));
                    const personId = availableIds[Math.floor(Math.random() * availableIds.length)];
                    rememberAlreadyOfferedPersons.push(personId);
                    CurrentVisitor.trade[i].id = personId;
                }
                CurrentVisitor.trade[i].priceMultiplier *= 1 + ((Math.random() - 0.5) / 2); //+- 25 % of the multiplier in both directions
                break;
            case 'person-remove':
                CurrentVisitor.trade[i].priceMultiplier *= 1 + ((Math.random() - 0.5) / 4); //+- 12.5 % of the multiplier in both directions
                break;
            case 'person-buff':
                const buffId = CurrentVisitor.trade[i].id[Math.floor(Math.random() * CurrentVisitor.trade[i].id.length)];
                CurrentVisitor.trade[i].id = buffId;
                CurrentVisitor.trade[i].amount = CurrentVisitor.trade[i].amountBase + Math.round((Math.random() - 0.5) * 2); //+- 1
                CurrentVisitor.trade[i].description = CurrentVisitor.trade[i].description.replace('[BUFF]', Buffs[buffId].name);
                if (CurrentVisitor.trade[i].amount < 1)
                    CurrentVisitor.trade[i].amount = 1;
                CurrentVisitor.trade[i].priceMultiplier *= 1 + ((Math.random() - 0.5)); //+- 50 % of the multiplier in both directions
                break;
            case 'person-skill':
                CurrentVisitor.trade[i].amount = CurrentVisitor.trade[i].amountBase;
                CurrentVisitor.trade[i].priceMultiplier *= 1 + ((Math.random() - 0.5) / 4); //+- 12.5 % of the multiplier in both directions
                break;
            case 'unique-decision':
                break;
            case 'label':
                break;
            case 'innovation':
                if (CurrentVisitor.trade[i].id === 'next')
                    CurrentVisitor.trade[i].id = getNextViableDrifterInnovation();
                CurrentVisitor.trade[i].priceMultiplier *= 1 + ((Math.random() - 0.5) / 2); //+- 25 % of the multiplier in both directions
                break;
            default:
                console.error('Visitor contains unknown sells.type ' + CurrentVisitor.trade[i].type);
                break;
        }
    }

    MessageQueue.addMessage(t('message.visitor.arrived.heading', {name: CurrentVisitor.name, profession: CurrentVisitor.profession}), t('message.visitor.arrived.body', {image: createImage(CurrentVisitor.imageName[0], "", ""), name: CurrentVisitor.name, count: Math.round(CurrentVisitor.visitDuration / 60)}), 'OpenVisitorPopup', {
        closeButtonText: t('message.visitor.arrived.grantAudience'),
        manualRemovalId: 'current-visitor',
        additionalButton: 'refuse-visitor-button'
    });
    document.dispatchEvent(new CustomEvent('OnVisitorArrived'));
}

document.addEventListener('OnVisitorScreenOpened', function() {
    MessageQueue.removeMessageManually('current-visitor');
    CurrentVisitor.visitTimerStarted = true;
});

export function confirmDeal() {
    const visitorId = CurrentVisitorId;
    //abort if not balanced
    const moneyChange = getCurrentVisitorMoneyChange();
    const visitorMoney = CurrentVisitor.denarAmount + moneyChange;
    const rulerMoney = (CurrentResources['money-denar'] + CurrentResources['money-albus'] * 8 + CurrentResources['money-florin'] * 240) - moneyChange;
    if (visitorMoney < 0 || rulerMoney < 0)
        return false;

    let removeVisitorPermanently = false;

    // money
    removeResource('money-denar', moneyChange);
    CurrentVisitor.denarAmount = visitorMoney;
    let resourceBaseWorthChange = 0; //price value without any multiplierBonuses; useful if giving away resources for free gives some indirect bonus that is not money




    // other resources
    for (let i=0; i < CurrentVisitor.trade.length; i++) {
        let traded = false;

        // get all persons assigned to this slot (a slot can hold several persons)
        let persons = [];
        let soldPersons = [];
        if (CurrentVisitor.trade[i].type === 'person-remove' ||
            CurrentVisitor.trade[i].type === 'person-buff' ||
            CurrentVisitor.trade[i].type === 'person-skill') {
            Object.values(Persons).forEach(anyPerson => {
                if (anyPerson.assignment === 'element-' + CurrentVisitor.trade[i].id)
                    persons.push(anyPerson);
            });
        }

        switch (CurrentVisitor.trade[i].type) {
            case 'resource':
                const resourceId = CurrentVisitor.trade[i].id;
                const selectedValue = parseInt(document.getElementById(resourceId + '-input')?.value);
                if (selectedValue && selectedValue !== 0) {
                    addResource(resourceId, selectedValue);
                    CurrentVisitor.trade[i].amount -= selectedValue;
                    CurrentVisitor.trade[i].maxBuy += selectedValue;
                    resourceBaseWorthChange += Resources[resourceId].priceInDenar * selectedValue * -1;
                    traded = true;
                }
                break;
            case 'building':
                const blueprintOffer = document.querySelector(`#element-${CurrentVisitor.trade[i].id}`);
                if (blueprintOffer?.dataset.addedToCart === 'yes') {
                    addToInventory(CurrentVisitor.trade[i].id);
                    traded = true;
                }
                break;
            case 'person':
                const personOffer = document.querySelector(`#element-${CurrentVisitor.trade[i].id}`);
                if (personOffer?.dataset.addedToCart === 'yes') {
                    receiveNewPerson(CurrentVisitor.trade[i].id);
                    traded = true;
                }
                break;
            case 'person-remove':
                persons.forEach(person => {
                    if (trySetPersonAssignment(person.prefabId, 'removed')) {
                        CurrentVisitor.trade[i].maxBuy--;
                        traded = true;
                        soldPersons.push(person);
                    }
                });
                break;
            case 'person-buff':
                persons.forEach(person => {
                    if (unassignPerson(person.prefabId)) {
                        addBuffToPerson(person, CurrentVisitor.trade[i].id);
                        updatePersonAssignmentDisplay(person.prefabId, true);
                        CurrentVisitor.trade[i].amount--;
                        traded = true;
                    }
                });
                break;
            case 'person-skill':
                persons.forEach(person => {
                    const oldBaseSkill = person[CurrentVisitor.trade[i].id + 'Base'];
                    setPersonSkills(person.prefabId, CurrentVisitor.trade[i].id,  oldBaseSkill + 1);
                    unassignPerson(person.prefabId);
                    updatePersonAssignmentDisplay(person.prefabId, true);
                    CurrentVisitor.trade[i].amount--;
                    traded = true;
                });
                break;
            case 'unique-decision':
                const elementDecision = document.querySelector(`#element-${CurrentVisitor.trade[i].id}`);
                if (elementDecision?.dataset.addedToCart === 'yes') {
                    traded = true;
                }
                break;
            case 'label':
                break;
            case 'innovation':
                const innovationOffer = document.querySelector(`#element-${CurrentVisitor.trade[i].id}`);
                if (innovationOffer?.dataset.addedToCart === 'yes') {
                    addInnovation(CurrentVisitor.trade[i].id);
                    traded = true;
                }
                break;
            default:
                console.error('Visitor contains unknown sells.type ' + CurrentVisitor.trade[i].type);
                break;
        }

        const callbacks = {
            'TurnPersonIntoThrall': () => turnPersonIntoThrall(CurrentVisitor.trade[i].id),
            'SendJoinMsg': () => sendJoinMsg(CurrentVisitor.name, CurrentVisitor.imageName[0]),
            'AddResourceBaseWorthChangeToMisc': () => {VisitorMemory[visitorId].miscValue += resourceBaseWorthChange},
            'PurchasedSlave': () => {document.dispatchEvent(new CustomEvent('OnPurchasedSlave'))},
            'SoldSubjectIntoSlavery': () => {soldPersons.forEach(person => document.dispatchEvent(new CustomEvent('OnSoldSubjectIntoSlavery', {detail: {personId: person.prefabId}})))},
        };
        if (traded) {
            if (CurrentVisitor.trade[i].options?.confirmRemovesVisitorPermanently)
                removeVisitorPermanently = true;

            CurrentVisitor.trade[i].callbackIdentifiers?.forEach(callback => {
                const restoredCallback = callbacks[callback];
                if (typeof restoredCallback === 'function')
                    restoredCallback();
            });
        }
    }

    document.dispatchEvent(new CustomEvent('OnConfirmVisitorDeal'));

    if (removeVisitorPermanently){
        VisitorMemory[visitorId].removed = true;
        setTimeout(() => {
            trySendAwayVisitor();
        }, 100);
    }

    return true;
}

// This message is send by some visitor trade outcomes where the visitor joins as a person but leaves as a visitor; so the usual "visitor departed" message should be overwritten
function sendJoinMsg (visitorName, visitorImageName) {
    setTimeout(() => {
        MessageQueue.addMessage(t('message.visitor.joined.heading', {name: visitorName}), createImage(visitorImageName, "", "") + '<br/>' + t('message.joined', {name: `<em>${visitorName}</em>`}), 'RemoveThisMessage', {closeButtonText: t('message.close.soBeIt'), manualRemovalId: 'current-visitor'})
    }, 200);
}

export function getCurrentVisitorMoneyChange() {
    let currentSpendingPreview = 0;
    for (let i=0; i < CurrentVisitor.trade.length; i++) {
        switch (CurrentVisitor.trade[i].type) {
            case 'resource':
                const resourceId = CurrentVisitor.trade[i].id;
                const resourceAmount = parseInt(document.getElementById(resourceId + '-input')?.value);
                if (resourceAmount)
                    currentSpendingPreview += resourceAmount * roundPrice(Resources[CurrentVisitor.trade[i].id].priceInDenar * CurrentVisitor.trade[i].priceMultiplier);
                break;
            case 'building':
                const blueprintOffer = document.querySelector(`#element-${CurrentVisitor.trade[i].id}`);
                if (blueprintOffer?.dataset.addedToCart === 'yes')
                    currentSpendingPreview += roundPrice(PrefabBuildings[CurrentVisitor.trade[i].id].priceInDenar * CurrentVisitor.trade[i].priceMultiplier);
                break;
            case 'person':
                const personOffer = document.querySelector(`#element-${CurrentVisitor.trade[i].id}`);
                if (personOffer?.dataset.addedToCart === 'yes')
                    currentSpendingPreview += roundPrice(calculatePersonPrice(PrefabPersons[CurrentVisitor.trade[i].id]) * CurrentVisitor.trade[i].priceMultiplier);
                break;
            case 'person-remove':
                Object.values(Persons).forEach(person => {
                    if (person.assignment === 'element-' + CurrentVisitor.trade[i].id) {
                        currentSpendingPreview += roundPrice(calculatePersonPrice(person, CurrentVisitor.trade[i].id) * CurrentVisitor.trade[i].priceMultiplier);
                    }
                });
                break;
            case 'person-buff':
                Object.values(Persons).forEach(person => {
                    if (person.assignment === 'element-' + CurrentVisitor.trade[i].id) {
                        currentSpendingPreview += roundPrice(Buffs[CurrentVisitor.trade[i].id].priceInDenar * CurrentVisitor.trade[i].priceMultiplier);
                    }
                });
                break;
            case 'person-skill':
                Object.values(Persons).forEach(person => {
                    if (person.assignment === 'element-' + CurrentVisitor.trade[i].id) {
                        currentSpendingPreview += roundPrice(calculateSkillPrice(person, CurrentVisitor.trade[i].id) * CurrentVisitor.trade[i].priceMultiplier);
                    }
                });
                break;
            case 'unique-decision':
                break;
            case 'label':
                break;
            case 'innovation':
                const innovationOffer = document.querySelector(`#element-${CurrentVisitor.trade[i].id}`);
                if (innovationOffer?.dataset.addedToCart === 'yes')
                    currentSpendingPreview += roundPrice(Innovations[CurrentVisitor.trade[i].id].priceInDenar * CurrentVisitor.trade[i].priceMultiplier);
                break;
            default:
                console.error('Visitor contains unknown sells.type ' + CurrentVisitor.trade[i].type);
                break;
        }
    }

    if (currentSpendingPreview > 0)
        return Math.ceil(currentSpendingPreview);
    else
        return Math.floor(currentSpendingPreview);
}

export function roundPrice(unitPriceInDenar) {
    if (unitPriceInDenar < 10)
        return Math.round((unitPriceInDenar) / 0.25) * 0.25;
    else
        return Math.round(unitPriceInDenar);
}

export function calculatePersonPrice(person, slotId) {
    // A prefab has no *Base fields; a runtime person does.
    // Read whichever exists so a person can be priced before it is inserted into Persons.
    const skillBuilder = person.skillBuilderBase ?? person.skillBuilder ?? 0;
    const skillForager = person.skillForagerBase ?? person.skillForager ?? 0;
    const skillWorker = person.skillWorkerBase ?? person.skillWorker ?? 0;
    return Math.round((skillBuilder + skillForager + skillWorker) * 100 + Math.floor((person.specialTraits?.length ?? 0) * 50));
}
export function calculateBuffPrice (person, slotId) {
    return Buffs[slotId].priceInDenar;
}
export function calculateSkillPrice(person, slotId) {
    const skillLevelStudentBase = person[slotId + 'Base'];
    return Math.round(skillLevelStudentBase * (skillLevelStudentBase / 2) * 8); // multiplied by 8 because this expects denars, while the school system expects albus
}