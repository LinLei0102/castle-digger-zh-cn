import {Persons} from './state.db96310d5d48.js';
import {BONUS_PHASE, registerBonus} from './bonus-system.da67e477d9d1.js';


/*
*  All buildings with collector AND production speciality
*  have their yield value increased by the forage skill of all assigned workers.
*  The bonus is composed by the bonus system with the other production
*  value bonuses, so the order in which specials load does not matter.
* */

function getForageMultiplier(workerIds) {
    let assignedWorkerForageSkill = workerIds.reduce((total, worker) => total + Persons[worker].skillForager, 0);
    if (assignedWorkerForageSkill > 6)
        assignedWorkerForageSkill = 6 + (assignedWorkerForageSkill - 6) / 2;
    return 1 + Number(assignedWorkerForageSkill) / 5;
}

registerBonus({
    id: 'collector-forage',
    target: 'production.value',
    phase: BONUS_PHASE.multiplicative,
    appliesTo: building => building.special.collector,
    apply: (value, {building, context}) => value * getForageMultiplier(context.assignedWorkers ?? building.assignedWorkers)
});
