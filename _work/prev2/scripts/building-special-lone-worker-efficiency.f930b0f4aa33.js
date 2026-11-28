import {BONUS_PHASE, registerBonus} from './bonus-system.da67e477d9d1.js';


/*
*  A lone worker in a building with this special works more efficiently.
*  The bonus is composed by the bonus system with the other worker
*  skill bonuses, so the order in which specials load does not matter.
* */

registerBonus({
    id: 'lone-worker-efficiency',
    target: 'production.workerSkill',
    phase: BONUS_PHASE.multiplicative,
    appliesTo: building => building.special.loneWorkerEfficiency && building.assignedWorkers.length === 1,
    apply: (value, {building}) => value * (Number(building.special.loneWorkerEfficiency.multiplier) || 1)
});
