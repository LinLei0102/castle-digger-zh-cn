import {registerBonus} from './bonus-system.da67e477d9d1.js';


/*
*  All buildings with depthBonus AND production speciality
*  have their yield value changed by the Y position of the building.
*  The bonus is composed by the bonus system with the other production
*  value bonuses, so the order in which specials load does not matter.
* */

registerBonus({
    id: 'depth-bonus-production',
    target: 'production.value',
    appliesTo: building => building.special.depthBonus,
    apply: (value, {building}) => {
        const valuePerDepth = Number.parseFloat(building.special.depthBonus.extraProductionValuePerDepth) || 0;
        if (valuePerDepth === 0)
            return value;
        return value + Number.parseFloat(building.buildingOriginY) * valuePerDepth;
    }
});

registerBonus({
    id: 'depth-bonus-rent',
    target: 'rent',
    appliesTo: building => building.special.depthBonus,
    apply: (value, {building}) => {
        const rentPerDepth = Number.parseFloat(building.special.depthBonus.extraRentPerDepth) || 0;
        if (rentPerDepth === 0)
            return value;
        return value + Number.parseFloat(building.buildingOriginY) * rentPerDepth;
    }
});
