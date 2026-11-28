import {CastleName} from './state.db96310d5d48.js';
import {
    ZOMBIE_NAME_PARTS,
    PLACEHOLDER_SETS,
    REPORT_STYLES,
    REPORT_CONDITIONS,
    SKILL_NAMES
} from './_game-data.edf2159c5424.js';


export function zombifyName(name) {
    const vowelMap = {
        'a': 'aa', 'e': 'ee', 'i': 'ii', 'o': 'oo', 'u': 'uu'
    };

    const {sounds, suffixes} = ZOMBIE_NAME_PARTS;

    // Make lowercase for consistency
    let zombified = name.toLowerCase()
        .replace(/[aeiou]/g, (v) => vowelMap[v] || v) // Stretch vowels
        .replace(/r/g, "rrr") // Make R growly
        .replace(/s/g, "zz")  // Make S sound sluggish
        .replace(/t/g, "d")   // Make T sound like a zombie mumble
        .replace(/b/g, "bh")  // Make B sound breathy
        .replace(/c/g, "g")   // Make C more guttural
        .replace(/p/g, "ph")  // Make P sound gasping
        .replace(/v/g, "f")  // Make V sound like wind
        .replace(/m/g, "mmrr") // Moaning M
        .replace(/l/g, "lllg") // Sluggish L
        .replace(/n/g, "nggh") // Guttural N
        .replace(/g/g, "ghhh"); // Growling G

    // Keep it short
    zombified = zombified.substring(0,8);

    // Add a prefix or suffix randomly
    if (Math.random() > 0.5) {
        zombified = sounds[Math.floor(Math.random() * sounds.length)] + zombified;
    } else {
        zombified += suffixes[Math.floor(Math.random() * suffixes.length)];
    }

    // Capitalize first letter
    return zombified.charAt(0).toUpperCase() + zombified.slice(1);
}


export function replacePluralPlaceholders(text, mode) {
    return replacePlaceholders(text, mode, PLACEHOLDER_SETS.plural);
}

export function replaceGenderedPlaceholders(text, mode) {
    return replacePlaceholders(text, mode, PLACEHOLDER_SETS.gendered);
}

function replacePlaceholders(text, mode, placeholders) {
    // Create a regular expression from the placeholder keys
    const regex = new RegExp(Object.keys(placeholders).map(key => key.replace(/[\[\]]/g, '\\$&')).join("|"), "gi");

    return text.replace(regex, match => {
        const lowerCaseMatch = match.toLowerCase();
        const replacement = placeholders[lowerCaseMatch][mode];

        // Preserve the original case
        if (match[1] === match[1].toUpperCase()) {
            return replacement.charAt(0).toUpperCase() + replacement.slice(1);
        }
        return replacement;
    });
}


// A style may point at another style to share its replacement rules while overriding its closing.
function getReportStyle(styleName) {
    const style = REPORT_STYLES[styleName];
    if (!style)
        return null;
    if (!style.inherits)
        return style;

    const base = REPORT_STYLES[style.inherits];
    return {...base, ...style, closing: style.closing ?? base.closing};
}

// {name}, {NAME} and {nameLower} come from the report's author; {castle} from the current castle name.
function expandText(text, context = {}) {
    const name = context.name ?? '';
    return text
        .replaceAll('{name}', name)
        .replaceAll('{NAME}', name.toUpperCase())
        .replaceAll('{nameLower}', name.toLowerCase())
        .replaceAll('{castle}', context.castle ?? '');
}

// Rules are [from, to] pairs or [from, to, chance] triples. A group applies its rules together
// under one roll, which is how a few multi-line blocks in the original code behaved.
function applyRules(text, rules, context) {
    for (const rule of rules ?? []) {
        if (Array.isArray(rule)) {
            const [from, to, chance] = rule;
            if (chance !== undefined && Math.random() >= chance)
                continue;
            text = replaceRandomWord(text, from, expandText(to, context));
        }
        else if (rule.rules) {
            if (Math.random() >= rule.chance)
                continue;
            text = applyRules(text, rule.rules, context);
        }
    }
    return text;
}


export function replaceClosingWithStyle(text, author) {
    const style = getReportStyle(author.reportStyle);
    return style ? applyRules(text, style.closing, {name: author.name}) : text;
}


function hasBuff(author, buff) {
    return Boolean(author.buffs && author.buffs[buff]);
}

function matchesCondition(author, condition) {
    if (condition.all && !condition.all.every(buff => hasBuff(author, buff)))
        return false;
    if (condition.any && !condition.any.some(buff => hasBuff(author, buff)))
        return false;
    return true;
}

// The first matching condition wins. Its options are tried in order, and the chain stops there
// even if no option's roll succeeds, which mirrors the original if / else-if structure.
function applyMoodInserts(text, author) {
    for (const condition of REPORT_CONDITIONS.mood) {
        if (!matchesCondition(author, condition))
            continue;

        for (const option of condition.options) {
            if (Math.random() < option.chance)
                return replaceRandomWord(text, option.after, option.text);
        }
        return text;
    }
    return text;
}

function applyEmphasis(text, author) {
    for (const rule of REPORT_CONDITIONS.emphasis) {
        if (!matchesCondition(author, rule) || Math.random() >= rule.chance)
            continue;
        text = replaceRandomWord(text, rule.from, rule.to);
    }
    return text;
}

function applyCastlePlaceholders(text) {
    for (const placeholder of REPORT_CONDITIONS.castlePlaceholders) {
        const replacement = CastleName !== ''
            ? expandText(placeholder.withName, {castle: CastleName})
            : placeholder.withoutName;
        text = text.replace(placeholder.token, replacement);
    }
    return text;
}

// The ominous addendum is chosen with a single roll against descending thresholds.
function applyCryptic(text, entries) {
    if (!entries || entries.length === 0)
        return text;

    const value = Math.random();
    for (const entry of entries) {
        if (value > entry.min)
            return text + '<small class="ominous">' + entry.text + '</small><br/><br/>';
    }
    return text;
}

function applyPunctuation(text, rules) {
    for (const [pattern, replacement, chance] of rules ?? []) {
        if (chance !== undefined && Math.random() >= chance)
            continue;
        text = text.replace(new RegExp(pattern, 'g'), replacement);
    }
    return text;
}


export function createReportStyleByReplacing(text, author) {
    text = applyMoodInserts(text, author);
    text = applyEmphasis(text, author);
    text = applyCastlePlaceholders(text);

    const style = getReportStyle(author.reportStyle);
    if (!style)
        return text;

    text = applyRules(text, style.replacements, {name: author.name});
    text = applyCryptic(text, style.cryptic);
    text = applyPunctuation(text, style.punctuation);
    return text;
}

function replaceRandomWord(text, targetWord, replacementWord) {
    const occurrences = [];
    let position = text.indexOf(targetWord);

    // Collect all the positions of the target word
    while (position !== -1) {
        occurrences.push(position);
        position = text.indexOf(targetWord, position + targetWord.length);
    }

    // Check if there are any occurrences
    if (occurrences.length === 0) {
        // console.log("Target word not found.");
        return text; // Return the original text if the target word is not found
    }

    // Choose a random occurrence to replace
    const randomIndex = Math.floor(Math.random() * occurrences.length);
    const replacePosition = occurrences[randomIndex];

    // Replace the chosen occurrence with the replacement word
    return text.slice(0, replacePosition) +
        replacementWord +
        text.slice(replacePosition + targetWord.length);
}


export function skillName(id) {
    if (Object.prototype.hasOwnProperty.call(SKILL_NAMES, id))
        return SKILL_NAMES[id];
    console.log("Unknown skill name: " + id);
}
