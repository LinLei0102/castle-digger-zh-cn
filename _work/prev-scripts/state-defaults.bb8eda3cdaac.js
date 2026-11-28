/*
 * RUNTIME_CONSTANTS
 * SAVE_DEFAULTS
 * RESETTABLE_DEFAULTS
 * SAVE_DEFAULTS
 * LOADED_STATE_KEYS
 */

export const RUNTIME_CONSTANTS = {
    baseURL: '/',
    CastleIdentifier: '',

    /* runtime flags */
    GameStarted: false,
    Ticking: true,
    SavingActive: true,

    /* graphics */
    GridArea: null,
    SecondsPerDay: 300,
    TileSizeDefault: 256,

    /* limits (can be overwritten at runtime) */
    MaxConcurrentAdventures: 2,
    MinorAdventuresPerRegion: 3,
    PersonSkillMax: 10,
    PersonTraitsMax: 2,
    /* how many tiles are visible below the current deepest level */
    LookAheadCells: 4,

    /* Handle, not really a state, but well... */
    Timer: null
};

export const SAVE_DEFAULTS = {
    GridColumns: 13,
    GridRows: 25,
    Buildings: {},
    Adventures: {},
    AdventurePlayCount: {},
    Persons: {},
    PersonsEncounteredThisRun: [],
    InventoryItems: [],
    CurrentResources: {},
    CurrentTutorialStage: 0,
    CurrentTime: 80,
    CurrentDay: 100, // The game starts with the day 100 after the great burn.
    GameResetCount: 0,
    CurrentDeepestLevel: 0,
    CurrentPowerLevel: 0,
    CurrentPowerLevelTopFiveAverage: 0,
    RememberUniqueAdventures: [],
    RememberSuccessfulAdventures: [],
    RememberLastVisitors: [],
    UnlockedRegions: ['region-castle'],
    UnlockedAdventures: [],
    UnlockedUniqueBuildings: [],
    UnlockedVisitors: [],
    AdventureConditions: [],
    TipsShown: [],
    UnlockedInnovations: [],
    SelectedRulerPortrait: null,
    CurrentRerollCount: 0,
    CurrentVisitor: null,
    CurrentVisitorId: null,
    VisitorMemory: {},
    CurrentVisitorProgress: 0,
    NextVisitorProgress: 0,
    UnlockedFeatures: [],
    PinnedUIElements: [],
    TileSizeCurrent: RUNTIME_CONSTANTS.TileSizeDefault,
    GameOptions: {},
    CastleName: '',
    CastleColor: '#42b2bd',
    ModUrls: ["http://127.0.0.1:8098/castle-digger-zh-cn.modpack.json"],
    OverworldStructures: {},
    OverworldStructureUpgrades: {},
    GlobalTrackers: {},
    PartyPresets: [],
    Language: 'zh',
};

export const RESETTABLE_DEFAULTS = {
    GridColumns: SAVE_DEFAULTS.GridColumns,
    GridRows: SAVE_DEFAULTS.GridRows,
    Buildings: {},
    Adventures: {},
    Persons: {},
    PersonsEncounteredThisRun: [],
    InventoryItems: [],
    CurrentResources: {},
    CurrentTime: SAVE_DEFAULTS.CurrentTime,
    CurrentDay: SAVE_DEFAULTS.CurrentDay,
    CurrentDeepestLevel: 0,
    CurrentPowerLevel: 0,
    CurrentPowerLevelTopFiveAverage: 0,
    RememberUniqueAdventures: [],
    RememberSuccessfulAdventures: [],
    RememberLastVisitors: [],
    UnlockedRegions: ['region-castle'],
    UnlockedAdventures: [],
    UnlockedUniqueBuildings: [],
    UnlockedVisitors: [],
    AdventureConditions: [],
    CurrentRerollCount: 0,
    CurrentVisitor: null,
    CurrentVisitorId: null,
    VisitorMemory: {},
    NextVisitorProgress: 0,
    CurrentVisitorProgress: 0,
    PartyPresets: [],
    TileSizeCurrent: RUNTIME_CONSTANTS.TileSizeDefault
};

// The saved fields that resetStateForNewGame() deliberately leaves alone, because
// they are in neither RESETTABLE_DEFAULTS nor anything else. Together with
// RESETTABLE_DEFAULTS this has to cover every key of SAVE_DEFAULTS.
// Not read by the game at runtime - tools/check_state_fields.py verifies it.
export const KEEP_ON_RESET = [
    'AdventurePlayCount',
    'TipsShown',
    'CurrentTutorialStage',
    'UnlockedInnovations',
    'UnlockedFeatures',
    'SelectedRulerPortrait',
    'PinnedUIElements',
    'GameOptions',
    'CastleName',
    'CastleColor',
    'GameResetCount',
    'ModUrls',
    'OverworldStructures',
    'OverworldStructureUpgrades',
    'GlobalTrackers',
    'Language'
];

export const LOADED_STATE_KEYS = [
    'Persons',
    'PersonsEncounteredThisRun',
    'InventoryItems',
    'CurrentResources',
    'CurrentTutorialStage',
    'CurrentTime',
    'CurrentDay',
    'GameResetCount',
    'CurrentDeepestLevel',
    'CurrentPowerLevel',
    'RememberUniqueAdventures',
    'RememberSuccessfulAdventures',
    'AdventurePlayCount',
    'UnlockedRegions',
    'UnlockedAdventures',
    'UnlockedUniqueBuildings',
    'UnlockedVisitors',
    'AdventureConditions',
    'TipsShown',
    'UnlockedInnovations',
    'SelectedRulerPortrait',
    'CurrentRerollCount',
    'CurrentVisitor',
    'CurrentVisitorId',
    'VisitorMemory',
    'NextVisitorProgress',
    'CurrentVisitorProgress',
    'RememberLastVisitors',
    'UnlockedFeatures',
    'PinnedUIElements',
    'TileSizeCurrent',
    'GameOptions',
    'CastleName',
    'CastleColor',
    'OverworldStructures',
    'OverworldStructureUpgrades',
    'GlobalTrackers',
    'PartyPresets',
    'Language',
];
