import { Class } from "../modules/Acdemics/class.js";


const getNairobiDateParts = (date = new Date()) => {
    const parts = new Intl.DateTimeFormat("en-GB", {
        timeZone: "Africa/Nairobi",
        year: "numeric",
        month: "2-digit"
    }).formatToParts(date);

    return {
        year: Number(parts.find(part => part.type === "year").value),
        month: Number(parts.find(part => part.type === "month").value)
    };
};


export const getCurrentAcademicPeriod = (date = new Date()) => {
    const { year, month } = getNairobiDateParts(date);

    const semister =
        month >= 9 ? 1 :
        month <= 4 ? 2 : 3;

    const academicStartYear = month >= 9? year: year - 1;

    return {
        semister,
        academicYear: `${academicStartYear}/${academicStartYear + 1}`
    };
};


export const getYearSemister = (
    enrolmentYear,
    completionYear = null,
    date = new Date()
) => {
    const startYear = Number(enrolmentYear);

    if (!Number.isInteger(startYear) || startYear < 1900) {
        throw new Error("Invalid class enrolment year.");
    }

    const validCompletionYear =
        completionYear === null ||
        completionYear === undefined ||
        completionYear === ""
            ? null
            : Number(completionYear);

    if (
        validCompletionYear !== null &&
        (
            !Number.isInteger(validCompletionYear) ||
            validCompletionYear < startYear
        )
    ) {
        throw new Error("Invalid class completion year.");
    }

    const { year, month } = getNairobiDateParts(date);

    // A future intake remains at Year 1, Semester 1.
    if (year < startYear || (year === startYear && month < 9)) {
        return {
            Year: 1,
            semister: 1,
            academicYear: `${startYear}/${startYear + 1}`
        };
    }

    const academicStartYear = month >= 9
        ? year
        : year - 1;

    const semister = month >= 9 ? 1 : month <= 4 ? 2 : 3;

    let studyYear = academicStartYear - startYear + 1;

    studyYear = Math.max(studyYear, 1);

    // Freeze a completed class at its final academic position.
    if (validCompletionYear !== null) {
        const maximumStudyYears = Math.max(
            1,
            validCompletionYear - startYear
        );

        const finalAcademicStartYear =
            startYear + maximumStudyYears - 1;

        if (academicStartYear > finalAcademicStartYear) {
            return {
                Year: maximumStudyYears,
                semister: 3,
                academicYear:
                    `${finalAcademicStartYear}/${finalAcademicStartYear + 1}`
            };
        }

        studyYear = Math.min(studyYear, maximumStudyYears);
    }

    return {
        Year: studyYear,
        semister,
        academicYear: `${academicStartYear}/${academicStartYear + 1}`
    };
};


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
    let skipped = 0;

    for (const classData of classes) {
        try {
            if (
                !Number.isInteger(Number(classData.enrolmentYear)) ||
                Number(classData.enrolmentYear) < 1900
            ) {
                skipped++;
                console.warn(
                    `Skipped class ${classData.classID}: invalid enrolment year.`
                );
                continue;
            }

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
        } catch (error) {
            skipped++;
            console.error(
                `Could not update class ${classData.classID}:`,
                error.message
            );
        }
    }

    console.log(
        `Academic progression check complete. ` +
        `Checked: ${classes.length}, Updated: ${updated}, Skipped: ${skipped}`
    );

    return {
        checked: classes.length,
        updated,
        skipped
    };
};

.
export const startClassAcademicProgressScheduler = () => {
    let isRunning = false;

    const run = async () => {
        if (isRunning) {
            console.log("Academic progression check already running.");
            return;
        }

        isRunning = true;

        try {
            await syncClassAcademicProgress();
        } catch (error) {
            console.error("Academic progression scheduler error:", error);
        } finally {
            isRunning = false;
        }
    };

    run();

    const timer = setInterval(run, 60 * 60 * 1000);

    return timer;
};
