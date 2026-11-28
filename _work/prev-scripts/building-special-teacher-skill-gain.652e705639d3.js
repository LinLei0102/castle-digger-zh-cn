import {Persons, PersonSkillMax} from './state.db96310d5d48.js';
import {setPersonSkills} from './person-system.3261498d89b6.js';


document.addEventListener('OnSchoolLessonCompleted', function(event) {
    const {building, subject, teacherId} = event.detail;
    const amount = Number(building.special.teacherSkillGain?.amount) || 0;
    if (!teacherId || amount <= 0)
        return;

    const teacherSkillBase = Persons[teacherId][subject + 'Base'] ?? 0;
    if (teacherSkillBase >= PersonSkillMax)
        return;

    setPersonSkills(teacherId, subject, teacherSkillBase + amount);
});
