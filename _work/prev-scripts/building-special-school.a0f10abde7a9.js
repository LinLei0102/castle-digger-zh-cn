import {Buildings, CurrentResources, Persons, PersonSkillMax} from './state.db96310d5d48.js';
import {timeFormatDisplay} from './utils.147fef576016.js';
import {resourceIcon} from './ui-html.deb034b8b25e.js';
import {isThereEnoughMoney, setResource} from './resource-system.877ce7ae0dc5.js';
import {setPersonSkills} from './person-system.3261498d89b6.js';
import {updateCountdownDisplay} from './countdown.0e600fba6daf.js';
import {Resources} from './_game-data.edf2159c5424.js';
import {trackSchoolLesson} from './tracking-system.242d0eeff262.js';
import {t} from './i18n.8124385e0815.js';


function addClassForTime(element, classname, time) {
    element.classList.add(classname);
    setTimeout(() => element.classList.remove(classname), time * 1000);
}


function progressTeachingTick(schoolBuilding, ticks) {
    if (!schoolBuilding.special.school.started)
        return;

    schoolBuilding.special.school.progress += ticks;
    updateProgressCounter(schoolBuilding);

    if (schoolBuilding.special.school.progress < getDuration(schoolBuilding))
        return;

    const skill = schoolBuilding.special.school.subject;
    const skillLevelMaster = Persons[schoolBuilding.assignedWorkers[0]]?.[skill] ?? 0;

    for (let slot = 1; slot < schoolBuilding.assignedWorkers.length; slot++) {
        const skillLevelStudent = Persons[schoolBuilding.assignedWorkers[slot]][skill + 'Base'];
        if (skillLevelMaster - skillLevelStudent <= 0)
            continue;
        setPersonSkills(schoolBuilding.assignedWorkers[slot], skill, skillLevelStudent + 1);
    }

    document.dispatchEvent(new CustomEvent('OnSchoolLessonCompleted', {
        detail: {building: schoolBuilding, subject: skill, teacherId: schoolBuilding.assignedWorkers[0]}
    }));

    trackSchoolLesson(skill);

    stopCurrentLesson(schoolBuilding);
    markMasterAndStudents(schoolBuilding);
    markSchoolAsReadyToStart(schoolBuilding);
    addClassForTime(schoolBuilding.Element, "effect-new", 3);
    setupNextLesson(schoolBuilding);
}

function updateProgressCounter (schoolBuilding) {
    if (!schoolBuilding.Element)
        return;
    const timer = schoolBuilding.Element.getElementsByClassName("school-wrap")[0].getElementsByClassName("time-left")[0];
    updateCountdownDisplay(timer, schoolBuilding.special.school.progress, getDuration(schoolBuilding));
    const counter = schoolBuilding.Element.querySelector('.school-in-progress .time-left .counter');
    let RemainingTime = getDuration(schoolBuilding) - schoolBuilding.special.school.progress;
    RemainingTime = (RemainingTime > 0) ? RemainingTime : 0;
    counter.innerText = timeFormatDisplay(RemainingTime, counter, 120).toString();
    schoolBuilding.Element.dataset.tooltipSchoolStatus = t('game.building.school.timeLeft', {seconds: RemainingTime});
}


document.addEventListener('OnTick', function () {
    for (const building of Object.values(Buildings)) {
        if (!building.special.school)
            continue;
        if (building.inConstruction || building.partOfLargerBuilding)
            continue;
        progressTeachingTick(building, 1);

        if (building.Element && !building.Element.classList.contains('contains-fully-trained')) {
            if (!building.Element) return
            if (building.assignedWorkers.length < 2)
                building.Element.dataset.tooltipSchoolStatus = t('game.building.school.assignMasterStudent');
            if (building.Element.classList.contains('lesson-not-affordable'))
                building.Element.dataset.tooltipSchoolStatus = t('game.building.school.notAffordable');
            else if (!building.special.school.started && building.Element.classList.contains('school-is-ready'))
                building.Element.dataset.tooltipSchoolStatus = t('game.building.school.ready');
        }
    }
});


// The best character should always be marked via CSS as master/teacher, the rest as students
function markMasterAndStudents(building) {
    if (building.assignedWorkers.length === 0)
        return;
    if (building.inConstruction)
        return;

    building.assignedWorkers = building.assignedWorkers.sort((a, b) => {
        return (Persons[b][building.special.school.subject] || 0) - (Persons[a][building.special.school.subject] || 0);
    });

    building.assignedWorkers.forEach(personId => {
        Persons[personId].Element.classList.remove('student', 'master', 'fully-trained');
    });

    let masterKey = building.assignedWorkers[0];
    Persons[masterKey].Element.classList.add('master');
    let masterSkill = Persons[masterKey][building.special.school.subject] || 0;

    let containsFullyTrained = false;
    for (let slot = 1; slot < building.assignedWorkers.length; slot++) {
        let studentKey = building.assignedWorkers[slot];
        let studentSkill = Persons[studentKey][building.special.school.subject + 'Base'] || 0;

        if (studentSkill >= masterSkill - 1 || studentSkill >= PersonSkillMax) {
            Persons[studentKey].Element.classList.add('fully-trained');
            containsFullyTrained = true;
            building.Element.dataset.tooltipSchoolStatus = t('game.building.school.cannotTrainFurther', {master: Persons[masterKey].name, student: Persons[studentKey].name});
        } else {
            Persons[studentKey].Element.classList.add('student');
        }
    }

    if (containsFullyTrained)
        building.Element.classList.add('contains-fully-trained');
    else
        building.Element.classList.remove('contains-fully-trained');
}

function markSchoolAsReadyToStart(building) {
    if (building.assignedWorkers.length < 2) {
        building.Element.classList.remove('school-is-ready');
        return;
    }

    building.Element.classList.add('school-is-ready');
}

function checkIfSchoolIsAffordable(building) {
    const cost = getCost(building);
    if (!cost)
        building.Element.classList.remove('lesson-not-affordable');
    else if (isThereEnoughMoney(0, cost, 0))
        building.Element.classList.remove('lesson-not-affordable');
    else
        building.Element.classList.add('lesson-not-affordable');
}

function setupNextLesson(building) {
    const costLabel = building.Element.querySelector('.school-detail-cost');
    costLabel.innerHTML = resourceIcon(Resources['money-albus'], getCost(building)  + ' ◴ ' + getDuration(building));
}

function getCost(building) {
    if (building.assignedWorkers.length === 0)
        return;

    let cost = 0;
    const skill = building.special.school.subject;
    for (let i=1; i < building.assignedWorkers.length; i++) {
        const skillLevelStudentBase = Persons[building.assignedWorkers[i]][skill + 'Base'];
        cost += Math.round(skillLevelStudentBase * (skillLevelStudentBase / 2));
    }
    return cost;
}

function getDuration(building) {
    if (building.assignedWorkers.length === 0)
        return;

    let duration = 0;
    const skill = building.special.school.subject;
    const skillLevelMaster = Persons[building.assignedWorkers[0]][skill];
    for (let i=1; i < building.assignedWorkers.length; i++) {
        const skillLevelStudentBase = Persons[building.assignedWorkers[i]][skill + 'Base'];
        const skillDiff = skillLevelMaster - skillLevelStudentBase;
        if (skillDiff <= 0)
            continue;
        duration += building.special.school.teachingTime / (skillDiff * skillDiff);
    }

    return Math.ceil(duration);
}


function startNextLesson(building) {
    const duration = getDuration(building);
    if (!duration)
        return;

    setResource('money-albus', CurrentResources['money-albus'] - getCost(building));
    building.special.school.progress = 0;
    building.special.school.started = true;
    building.Element.classList.add('in-progress');
    progressTeachingTick(building, 1);
    const event = new CustomEvent('OnStartedSchoolLesson', {detail: {building: building}});
    document.dispatchEvent(event);
}

function stopCurrentLesson(building) {
    building.special.school.progress = 0;
    building.special.school.started = false;
    building.Element.classList.remove('in-progress');
}

function abortLesson(building) {
    setResource('money-albus', CurrentResources['money-albus'] + getCost(building));
    stopCurrentLesson(building);
}

document.addEventListener('OnTileBtnSchoolStart', function (event) {
    startNextLesson(Buildings[event.detail.x + ',' + event.detail.y]);
});
document.addEventListener('OnTileBtnSchoolAbort', function (event) {
    abortLesson(Buildings[event.detail.x + ',' + event.detail.y]);
});


document.addEventListener('OnPersonAssignedAsWorker', function (event) {
    const building = event.detail.building;
    if (!building.special.school)
        return;
    markMasterAndStudents(building);
    setupNextLesson(building);
    markSchoolAsReadyToStart(building);
    checkIfSchoolIsAffordable(building);
});

document.addEventListener('OnPersonUnassigned', function (event) {
    const person = Persons[event.detail.personId];
    if (person?.Element)
        person.Element.classList.remove('student', 'master', 'fully-trained');

    const building = Buildings[event.detail.oldAssignment];
    if (!building)
        return;
    if (!building.special.school)
        return;

    if (building && building.assignedWorkers.length > 1) {
        markMasterAndStudents(building);
        setupNextLesson(building);
    }
    markSchoolAsReadyToStart(building);
    checkIfSchoolIsAffordable(building);
});

document.addEventListener('OnGameStartLate', function () {
    Object.values(Buildings).forEach(buildingTile => {
        if (buildingTile.partOfLargerBuilding)
            return;
        if (!buildingTile.special.school)
            return;
        markMasterAndStudents(buildingTile);
        setupNextLesson(buildingTile);
        markSchoolAsReadyToStart(buildingTile);
        checkIfSchoolIsAffordable(buildingTile);

        if (buildingTile.special.school.started)
            buildingTile.Element.classList.add('in-progress');
    })
}, { once: true });

document.addEventListener('OnResourceChanged', function (event) {
    if (event.detail.resourceId !== 'money-albus' && event.detail.resourceId !== 'money-florin')
        return;

    Object.values(Buildings).forEach(buildingTile => {
        if (buildingTile.partOfLargerBuilding)
            return;
        if (!buildingTile.special.school)
            return;
        checkIfSchoolIsAffordable(buildingTile);
    })
});
document.addEventListener('OnBuildingChange', function(event) {
    if (!event.detail.previousBuilding.special?.school)
        return;
    if (event.detail.previousBuilding.partOfLargerBuilding)
        return;
    if (event.detail.newBuilding.Element?.dataset?.tooltipSchoolStatus) {
        delete event.detail.newBuilding.Element.dataset.tooltipSchoolStatus;
    }
});



document.addEventListener('OnTickFastForward', function(e) {
    Object.values(Buildings).forEach(buildingTile => {
        if (!buildingTile.special.school)
            return;
        if (buildingTile.partOfLargerBuilding || buildingTile.inConstruction)
            return;
        progressTeachingTick(buildingTile, e.detail.seconds);
    })
});
