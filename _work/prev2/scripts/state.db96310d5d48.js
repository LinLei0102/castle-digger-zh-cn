import {RUNTIME_CONSTANTS, SAVE_DEFAULTS} from './state-defaults.bb8eda3cdaac.js';


export let baseURL = RUNTIME_CONSTANTS.baseURL;
export let CastleIdentifier = RUNTIME_CONSTANTS.CastleIdentifier;
export let GameStarted = RUNTIME_CONSTANTS.GameStarted;
export let Ticking = RUNTIME_CONSTANTS.Ticking;
export let SavingActive = RUNTIME_CONSTANTS.SavingActive;
export let GridArea = null;
export let SecondsPerDay = RUNTIME_CONSTANTS.SecondsPerDay;
export let TileSizeDefault = RUNTIME_CONSTANTS.TileSizeDefault;
export let MaxConcurrentAdventures = RUNTIME_CONSTANTS.MaxConcurrentAdventures;
export let MinorAdventuresPerRegion = RUNTIME_CONSTANTS.MinorAdventuresPerRegion;
export let PersonSkillMax = RUNTIME_CONSTANTS.PersonSkillMax;
export let PersonTraitsMax = RUNTIME_CONSTANTS.PersonTraitsMax;
export let Timer = RUNTIME_CONSTANTS.Timer;
export let GridColumns = SAVE_DEFAULTS.GridColumns;
export let GridRows = SAVE_DEFAULTS.GridRows;
export let Buildings = SAVE_DEFAULTS.Buildings;
export let Adventures = SAVE_DEFAULTS.Adventures;
export let AdventurePlayCount = SAVE_DEFAULTS.AdventurePlayCount;
export let Persons = SAVE_DEFAULTS.Persons;
export let PersonsEncounteredThisRun = SAVE_DEFAULTS.PersonsEncounteredThisRun;
export let InventoryItems = SAVE_DEFAULTS.InventoryItems;
export let CurrentResources = SAVE_DEFAULTS.CurrentResources;
export let CurrentTutorialStage = SAVE_DEFAULTS.CurrentTutorialStage;
export let CurrentTime = SAVE_DEFAULTS.CurrentTime;
export let CurrentDay = SAVE_DEFAULTS.CurrentDay;
export let GameResetCount = SAVE_DEFAULTS.GameResetCount;
export let CurrentDeepestLevel = SAVE_DEFAULTS.CurrentDeepestLevel;
export let CurrentPowerLevel = SAVE_DEFAULTS.CurrentPowerLevel;
export let CurrentPowerLevelTopFiveAverage = SAVE_DEFAULTS.CurrentPowerLevelTopFiveAverage;
export let RememberUniqueAdventures = SAVE_DEFAULTS.RememberUniqueAdventures;
export let RememberSuccessfulAdventures = SAVE_DEFAULTS.RememberSuccessfulAdventures;
export let RememberLastVisitors = SAVE_DEFAULTS.RememberLastVisitors;
export let UnlockedRegions = SAVE_DEFAULTS.UnlockedRegions;
export let UnlockedAdventures = SAVE_DEFAULTS.UnlockedAdventures;
export let UnlockedUniqueBuildings = SAVE_DEFAULTS.UnlockedUniqueBuildings;
export let UnlockedVisitors = SAVE_DEFAULTS.UnlockedVisitors;
export let AdventureConditions = SAVE_DEFAULTS.AdventureConditions;
export let TipsShown = SAVE_DEFAULTS.TipsShown;
export let UnlockedInnovations = SAVE_DEFAULTS.UnlockedInnovations;
export let SelectedRulerPortrait = SAVE_DEFAULTS.SelectedRulerPortrait;
export let CurrentRerollCount = SAVE_DEFAULTS.CurrentRerollCount;
export let CurrentVisitor = SAVE_DEFAULTS.CurrentVisitor;
export let CurrentVisitorId = SAVE_DEFAULTS.CurrentVisitorId;
export let VisitorMemory = SAVE_DEFAULTS.VisitorMemory;
export let CurrentVisitorProgress = SAVE_DEFAULTS.CurrentVisitorProgress;
export let NextVisitorProgress = SAVE_DEFAULTS.NextVisitorProgress;
export let UnlockedFeatures = SAVE_DEFAULTS.UnlockedFeatures;
export let PinnedUIElements = SAVE_DEFAULTS.PinnedUIElements;
export let TileSizeCurrent = SAVE_DEFAULTS.TileSizeCurrent;
export let GameOptions = SAVE_DEFAULTS.GameOptions;
export let CastleName = SAVE_DEFAULTS.CastleName;
export let CastleColor = SAVE_DEFAULTS.CastleColor;
export let ModUrls = SAVE_DEFAULTS.ModUrls;
export let OverworldStructures = SAVE_DEFAULTS.OverworldStructures;
export let OverworldStructureUpgrades = SAVE_DEFAULTS.OverworldStructureUpgrades;
export let GlobalTrackers = SAVE_DEFAULTS.GlobalTrackers;
export let PartyPresets = SAVE_DEFAULTS.PartyPresets;
export let Language = SAVE_DEFAULTS.Language;

/* how many tiles are visible below the current deepest level */
export let LookAheadCells = RUNTIME_CONSTANTS.LookAheadCells;

/* ---------------------------------------------------------------
 * Writing / Setters
 * --------------------------------------------------------------- */

const SETTERS = {
    GridArea: value => {
        GridArea = value;
    },
    LookAheadCells: value => {
        LookAheadCells = value;
        document.dispatchEvent(new CustomEvent('OnLookAheadCellsChange'));
    },
    baseURL: value => {
        baseURL = value;
    },
    CastleIdentifier: value => {
        CastleIdentifier = value;
    },
    GameStarted: value => {
        GameStarted = value;
    },
    Ticking: value => {
        Ticking = value;
    },
    SavingActive: value => {
        SavingActive = value;
    },
    SecondsPerDay: value => {
        SecondsPerDay = value;
    },
    TileSizeDefault: value => {
        TileSizeDefault = value;
    },
    MaxConcurrentAdventures: value => {
        MaxConcurrentAdventures = value;
    },
    MinorAdventuresPerRegion: value => {
        MinorAdventuresPerRegion = value;
    },
    PersonSkillMax: value => {
        PersonSkillMax = value;
    },
    PersonTraitsMax: value => {
        PersonTraitsMax = value;
    },
    Timer: value => {
        Timer = value;
    },
    GridColumns: value => {
        GridColumns = value;
    },
    GridRows: value => {
        GridRows = value;
    },
    Buildings: value => {
        Buildings = value;
    },
    Adventures: value => {
        Adventures = value;
    },
    AdventurePlayCount: value => {
        AdventurePlayCount = value;
    },
    Persons: value => {
        Persons = value;
    },
    PersonsEncounteredThisRun: value => {
        PersonsEncounteredThisRun = value;
    },
    InventoryItems: value => {
        InventoryItems = value;
    },
    CurrentResources: value => {
        CurrentResources = value;
    },
    CurrentTutorialStage: value => {
        CurrentTutorialStage = value;
    },
    CurrentTime: value => {
        CurrentTime = value;
    },
    CurrentDay: value => {
        CurrentDay = value;
    },
    GameResetCount: value => {
        GameResetCount = value;
    },
    CurrentDeepestLevel: value => {
        CurrentDeepestLevel = value;
    },
    CurrentPowerLevel: value => {
        CurrentPowerLevel = value;
    },
    CurrentPowerLevelTopFiveAverage: value => {
        CurrentPowerLevelTopFiveAverage = value;
    },
    RememberUniqueAdventures: value => {
        RememberUniqueAdventures = value;
    },
    RememberSuccessfulAdventures: value => {
        RememberSuccessfulAdventures = value;
    },
    RememberLastVisitors: value => {
        RememberLastVisitors = value;
    },
    UnlockedRegions: value => {
        UnlockedRegions = value;
    },
    UnlockedAdventures: value => {
        UnlockedAdventures = value;
    },
    UnlockedUniqueBuildings: value => {
        UnlockedUniqueBuildings = value;
    },
    UnlockedVisitors: value => {
        UnlockedVisitors = value;
    },
    AdventureConditions: value => {
        AdventureConditions = value;
    },
    TipsShown: value => {
        TipsShown = value;
    },
    UnlockedInnovations: value => {
        UnlockedInnovations = value;
    },
    SelectedRulerPortrait: value => {
        SelectedRulerPortrait = value;
    },
    CurrentRerollCount: value => {
        CurrentRerollCount = value;
    },
    CurrentVisitor: value => {
        CurrentVisitor = value;
    },
    CurrentVisitorId: value => {
        CurrentVisitorId = value;
    },
    VisitorMemory: value => {
        VisitorMemory = value;
    },
    CurrentVisitorProgress: value => {
        CurrentVisitorProgress = value;
    },
    NextVisitorProgress: value => {
        NextVisitorProgress = value;
    },
    UnlockedFeatures: value => {
        UnlockedFeatures = value;
    },
    PinnedUIElements: value => {
        PinnedUIElements = value;
    },
    TileSizeCurrent: value => {
        TileSizeCurrent = value;
    },
    GameOptions: value => {
        GameOptions = value;
    },
    CastleName: value => {
        CastleName = value;
    },
    CastleColor: value => {
        CastleColor = value;
    },
    ModUrls: value => {
        ModUrls = value;
    },
    OverworldStructures: value => {
        OverworldStructures = value;
    },
    OverworldStructureUpgrades: value => {
        OverworldStructureUpgrades = value;
    },
    GlobalTrackers: value => {
        GlobalTrackers = value;
    },
    PartyPresets: value => {
        PartyPresets = value;
    },
    Language: value => {
        Language = value;
    },
};

/* ---------------------------------------------------------------
 * Reading / Getters
 * --------------------------------------------------------------- */

const GETTERS = {
    GridArea: () => GridArea,
    LookAheadCells: () => LookAheadCells,
    baseURL: () => baseURL,
    CastleIdentifier: () => CastleIdentifier,
    GameStarted: () => GameStarted,
    Ticking: () => Ticking,
    SavingActive: () => SavingActive,
    SecondsPerDay: () => SecondsPerDay,
    TileSizeDefault: () => TileSizeDefault,
    MaxConcurrentAdventures: () => MaxConcurrentAdventures,
    MinorAdventuresPerRegion: () => MinorAdventuresPerRegion,
    PersonSkillMax: () => PersonSkillMax,
    PersonTraitsMax: () => PersonTraitsMax,
    Timer: () => Timer,
    GridColumns: () => GridColumns,
    GridRows: () => GridRows,
    Buildings: () => Buildings,
    Adventures: () => Adventures,
    AdventurePlayCount: () => AdventurePlayCount,
    Persons: () => Persons,
    PersonsEncounteredThisRun: () => PersonsEncounteredThisRun,
    InventoryItems: () => InventoryItems,
    CurrentResources: () => CurrentResources,
    CurrentTutorialStage: () => CurrentTutorialStage,
    CurrentTime: () => CurrentTime,
    CurrentDay: () => CurrentDay,
    GameResetCount: () => GameResetCount,
    CurrentDeepestLevel: () => CurrentDeepestLevel,
    CurrentPowerLevel: () => CurrentPowerLevel,
    CurrentPowerLevelTopFiveAverage: () => CurrentPowerLevelTopFiveAverage,
    RememberUniqueAdventures: () => RememberUniqueAdventures,
    RememberSuccessfulAdventures: () => RememberSuccessfulAdventures,
    RememberLastVisitors: () => RememberLastVisitors,
    UnlockedRegions: () => UnlockedRegions,
    UnlockedAdventures: () => UnlockedAdventures,
    UnlockedUniqueBuildings: () => UnlockedUniqueBuildings,
    UnlockedVisitors: () => UnlockedVisitors,
    AdventureConditions: () => AdventureConditions,
    TipsShown: () => TipsShown,
    UnlockedInnovations: () => UnlockedInnovations,
    SelectedRulerPortrait: () => SelectedRulerPortrait,
    CurrentRerollCount: () => CurrentRerollCount,
    CurrentVisitor: () => CurrentVisitor,
    CurrentVisitorId: () => CurrentVisitorId,
    VisitorMemory: () => VisitorMemory,
    CurrentVisitorProgress: () => CurrentVisitorProgress,
    NextVisitorProgress: () => NextVisitorProgress,
    UnlockedFeatures: () => UnlockedFeatures,
    PinnedUIElements: () => PinnedUIElements,
    TileSizeCurrent: () => TileSizeCurrent,
    GameOptions: () => GameOptions,
    CastleName: () => CastleName,
    CastleColor: () => CastleColor,
    ModUrls: () => ModUrls,
    OverworldStructures: () => OverworldStructures,
    OverworldStructureUpgrades: () => OverworldStructureUpgrades,
    GlobalTrackers: () => GlobalTrackers,
    PartyPresets: () => PartyPresets,
    Language: () => Language,
}


export function setState(key, value) {
    const setter = SETTERS[key];
    if (!setter) {
        throw new Error('state.js: unknown state key "' + key + '"');
    }
    setter(value);
}

export function getState(key) {
    if (!(key in GETTERS)) {
        throw new Error('state.js: unknown state key "' + key + '"');
    }
    return GETTERS[key]();
}
