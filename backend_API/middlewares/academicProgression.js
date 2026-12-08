import { Class } from "../modules/Acdemics/class.js";

// Always calculate dates using Nairobi time.
export const getYearSemister = (
    enrolmentYear,
    completionYear = null,
    date = new Date()
) => {
    const parts = new Intl.DateTimeFormat("en-GB", {
        timeZone: "Africa/Nairobi",
        year: "numeric",
        month: "2-digit"
    }).formatToParts(date);

    const currentYear = Number(
        parts.find(part => part.type === "year").value
    );

    const currentMonth = Number(
        parts.find(part => part.type === "month").value
    );

    // Three semesters:
    // September–December = 1
    // January–April = 2
    // May–August = 3
    let semester;

    if (currentMonth >= 9) {
        semester = 1;
    } else if (currentMonth <= 4) {
        semester = 2;
    } else {
        semester = 3;
    }

    // Academic year runs from September to August.
    const academicStartYear = currentMonth >= 9
        ? currentYear
        : currentYear - 1;

    const academicYear =
        `${academicStartYear}/${academicStartYear + 1}`;

    // A new study year begins every September.
    let studyYear = currentYear - Number(enrolmentYear);

    if (currentMonth >= 9) {
        studyYear += 1;
    }

    studyYear = Math.max(studyYear, 1);

    // Do not progress beyond the class's completion year.
    if (completionYear !== null && completionYear !== undefined) {
        const maximumStudyYears = Math.max(
            1,
            Number(completionYear) - Number(enrolmentYear)
        );

        if (studyYear > maximumStudyYears) {
            studyYear = maximumStudyYears;
            semester = 3;

            const finalStartYear = Number(completionYear) - 1;

            return {
                Year: studyYear,
                semister: semester,
                academicYear: `${finalStartYear}/${completionYear}`
            };
        }
    }

    return {
        Year: studyYear,
        semister: semester,
        academicYear
    };
};


// Update class records using the current academic period.
export const syncClassAcademicProgress = async () => {
    const classes = await Class.findAll({
        attributes: [
            "classID",
            "enrolmentYear",
            "completionYear",
            "currentYear",
            "currentSem",
            "academicYear"
        ]
    });

    let updated = 0;

    for (const classData of classes) {
        const progress = getYearSemister(
            classData.enrolmentYear,
            classData.completionYear
        );

        const needsUpdate =
            Number(classData.currentYear) !== progress.Year ||
            Number(classData.currentSem) !== progress.semister ||
            classData.academicYear !== progress.academicYear;

        if (needsUpdate) {
            await classData.update({
                currentYear: progress.Year,
                currentSem: progress.semister,
                academicYear: progress.academicYear
            });

            updated++;
        }
    }

    console.log(
        `Academic progression checked. ${updated} class record(s) updated.`
    );

    return {
        checked: classes.length,
        updated
    };
};


// Run immediately, then check every hour.
export const startClassAcademicProgressScheduler = () => {
    const run = async () => {
        try {
            await syncClassAcademicProgress();
        } catch (error) {
            console.error(
                "Academic progression scheduler error:",
                error
            );
        }
    };

    run();

    setInterval(run, 60 * 60 * 1000);
};