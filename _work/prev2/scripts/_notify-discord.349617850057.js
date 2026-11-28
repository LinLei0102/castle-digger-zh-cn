import {CastleName, CurrentResources, GameOptions, GameResetCount, Persons} from './state.db96310d5d48.js';


function notifyDiscord(event, data = {}) {
    if (GameOptions.optionDiscordIntegrationEnabled === false)
        return;

    void fetch('../discord-notification.php', {
        method: 'POST',
        headers: {'Content-Type': 'application/x-www-form-urlencoded'},
        body: new URLSearchParams({
            event: event,
...data
        })
    });
}


document.addEventListener('OnCreatedNewGame', function(event) {
    let rulerName = Persons['ruler-0'].name;
    if (sessionStorage.getItem("rulerName"))
        rulerName = sessionStorage.getItem("rulerName");

    if (event.detail.isReset)
        notifyDiscord('castle_reset', {ruler: rulerName, castleName: CastleName, iteration: GameResetCount       });
});


document.addEventListener('OnNewPersonAdded', function(event) {
    if (CurrentResources.bedsUsage === 12)
        notifyDiscord('subject_size_12', {ruler: Persons['ruler-0'].name, castleName: CastleName       });
    else if (CurrentResources.bedsUsage === 50)
        notifyDiscord('subject_size_50', {ruler: Persons['ruler-0'].name, castleName: CastleName       });
    else if (CurrentResources.bedsUsage === 100)
        notifyDiscord('subject_size_100', {ruler: Persons['ruler-0'].name, castleName: CastleName       });
    else if (CurrentResources.bedsUsage === 200)
        notifyDiscord('subject_size_200', {ruler: Persons['ruler-0'].name, castleName: CastleName       });

    if (event.detail.person.prefabId === 'special-potato-master')
        notifyDiscord('discovered_potato', {ruler: Persons['ruler-0'].name, castleName: CastleName       });
});

document.addEventListener('OnReachedRockBottom', function() {
    notifyDiscord('rock_bottom', {ruler: Persons['ruler-0'].name, castleName: CastleName       });
});

document.addEventListener('OnRuinsClaimed', function(event) {
    notifyDiscord('dungeon_champion', {ruler: Persons['ruler-0'].name, character: event.detail.championName, dungeon: event.detail.ruinName});
});


document.addEventListener('OnSoldSubjectIntoSlavery', function(event) {
    if (event.detail.personId === 'male-100')
        notifyDiscord('vengeful_departure');
});

document.addEventListener('OnPersonRequestBanish', function(event) {
    if (event.detail.personId === 'male-100')
        notifyDiscord('vengeful_departure');
});


document.addEventListener('OnAdventureOutcomeDecided', function(event) {
    if (event.detail.id === 'fourth-wall-wine-cellar-2' && event.detail.success)
        notifyDiscord('adventure_success_round_table', {ruler: Persons['ruler-0'].name, castleName: CastleName       })
});

