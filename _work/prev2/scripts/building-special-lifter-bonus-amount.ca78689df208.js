document.addEventListener('OnLifterCollectRequested', function(event) {
    const lifterBuilding = event.detail.lifterBuilding;
    const amount = Number(lifterBuilding.special.lifterBonusAmount?.amount) || 0;
    if (amount === 0)
        return;

    event.detail.bonusAmount = (Number(event.detail.bonusAmount) || 0) + amount;
});
