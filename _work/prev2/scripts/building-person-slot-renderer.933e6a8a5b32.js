export function ensureBuildingTokenLayer(building) {
    if (!building?.Element)
        return null;
    let tokenLayer = building.Element.querySelector('.person-slot-group__tokens');
    if (!tokenLayer) {
        tokenLayer = document.createElement('div');
        tokenLayer.className = 'person-slot-group person-slot-group--building person-slot-group__tokens';
        building.Element.appendChild(tokenLayer);
    }
    return tokenLayer;
}
