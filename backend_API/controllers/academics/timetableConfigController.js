import { TimetableConfig } from "../../modules/Acdemics/timetableConfig.js";

const DAYS = [
    "Monday",
    "Tuesday",
    "Wednesday",
    "Thursday",
    "Friday",
    "Saturday",
    "Sunday"
];

const validTime = (value) =>
    typeof value === "string" &&
    /^([01]\d|2[0-3]):[0-5]\d$/.test(value);

const toMinutes = (value) => {
    const [hours, minutes] = value.split(":").map(Number);
    return hours * 60 + minutes;
};

const validateIntervals = (items, label) => {
    if (!Array.isArray(items)) {
        return `${label} must be an array.`;
    }

    for (const item of items) {
        if (
            !item ||
            typeof item.label !== "string" ||
            !item.label.trim() ||
            !validTime(item.startTime) ||
            !validTime(item.endTime) ||
            toMinutes(item.startTime) >= toMinutes(item.endTime)
        ) {
            return `One or more ${label.toLowerCase()} have invalid details.`;
        }
    }

    return null;
};

const validateConfig = (body) => {
    const {
        academicYear,
        schoolID,
        workingDays,
        openingTime,
        closingTime,
        gridInterval,
        breaks,
        periodPresets
    } = body;

    if (
        typeof academicYear !== "string" ||
        !/^\d{4}\/\d{4}$/.test(academicYear.trim())
    ) {
        return "Academic year must use the format 2026/2027.";
    }

    if (
        schoolID !== undefined &&
        schoolID !== null &&
        (typeof schoolID !== "string" || !schoolID.trim())
    ) {
        return "School ID must be a valid string.";
    }

    if (
        !Array.isArray(workingDays) ||
        workingDays.length === 0 ||
        workingDays.some(day => !DAYS.includes(day)) ||
        new Set(workingDays).size !== workingDays.length
    ) {
        return "Select at least one valid, non-duplicated teaching day.";
    }

    if (!validTime(openingTime) || !validTime(closingTime)) {
        return "Opening and closing times must be valid 24-hour times.";
    }

    if (toMinutes(openingTime) >= toMinutes(closingTime)) {
        return "Closing time must be later than opening time.";
    }

    if (![15, 30, 60].includes(Number(gridInterval))) {
        return "Grid interval must be 15, 30 or 60 minutes.";
    }

    const breakError = validateIntervals(breaks, "Breaks");
    if (breakError) return breakError;

    const periodError = validateIntervals(
        periodPresets,
        "Period presets"
    );
    if (periodError) return periodError;

    const allIntervals = [
        ...(breaks || []),
        ...(periodPresets || [])
    ];

    for (const item of allIntervals) {
        if (
            toMinutes(item.startTime) < toMinutes(openingTime) ||
            toMinutes(item.endTime) > toMinutes(closingTime)
        ) {
            return `${item.label} must fall within the teaching hours.`;
        }
    }

    for (let i = 0; i < allIntervals.length; i++) {
        for (let j = i + 1; j < allIntervals.length; j++) {
            const a = allIntervals[i];
            const b = allIntervals[j];

            // Breaks and teaching presets are allowed to overlap
            // because they represent different kinds of settings.
            if (
                (breaks || []).includes(a) ===
                (breaks || []).includes(b)
            ) {
                if (
                    toMinutes(a.startTime) < toMinutes(b.endTime) &&
                    toMinutes(b.startTime) < toMinutes(a.endTime)
                ) {
                    return `${a.label} overlaps ${b.label}.`;
                }
            }
        }
    }

    return null;
};

// GET CONFIGURATION
export const getTimetableConfig = async (req, res) => {
    try {
        const academicYear = String(
            req.query.academicYear || ""
        ).trim();

        const schoolID = String(
            req.query.schoolID || ""
        ).trim();

        if (!/^\d{4}\/\d{4}$/.test(academicYear)) {
            return res.status(400).json({
                success: false,
                message: "A valid academic year is required."
            });
        }

        const schoolConfig = schoolID
            ? await TimetableConfig.findOne({
                where: {
                    academicYear,
                    scopeKey: `SCHOOL:${schoolID}`
                }
            })
            : null;

        const globalConfig = await TimetableConfig.findOne({
            where: {
                academicYear,
                scopeKey: "GLOBAL"
            }
        });

        return res.json({
            success: true,
            data: schoolConfig || globalConfig || null,
            inherited: !schoolConfig && Boolean(globalConfig),
            source: schoolConfig
                ? "school"
                : globalConfig
                    ? "global"
                    : "defaults"
        });
    } catch (error) {
        console.error("Get timetable config error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to retrieve timetable configuration."
        });
    }
};

// CREATE OR UPDATE CONFIGURATION
export const saveTimetableConfig = async (req, res) => {
    try {
        const errorMessage = validateConfig(req.body);

        if (errorMessage) {
            return res.status(400).json({
                success: false,
                message: errorMessage
            });
        }

        const {
            academicYear,
            schoolID = null,
            workingDays,
            openingTime,
            closingTime,
            gridInterval,
            breaks,
            periodPresets
        } = req.body;

        const normalizedYear = academicYear.trim();
        const normalizedSchoolID = schoolID
            ? schoolID.trim()
            : null;

        const scopeKey = normalizedSchoolID
            ? `SCHOOL:${normalizedSchoolID}`
            : "GLOBAL";

        const values = {
            academicYear: normalizedYear,
            scopeKey,
            schoolID: normalizedSchoolID,
            workingDays,
            openingTime,
            closingTime,
            gridInterval: Number(gridInterval),
            breaks,
            periodPresets,
            updatedAt: new Date()
        };

        const [config, created] = await TimetableConfig.findOrCreate({
            where: {
                academicYear: normalizedYear,
                scopeKey
            },
            defaults: values
        });

        if (!created) {
            await config.update(values);
        }

        return res.status(created ? 201 : 200).json({
            success: true,
            message: created
                ? "Timetable configuration created successfully."
                : "Timetable configuration updated successfully.",
            data: config
        });
    } catch (error) {
        console.error("Save timetable config error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to save timetable configuration."
        });
    }
};

// REMOVE A SCHOOL OVERRIDE
export const deleteSchoolTimetableConfig = async (req, res) => {
    try {
        const { schoolID } = req.params;
        const academicYear = String(
            req.query.academicYear || ""
        ).trim();

        if (!schoolID || !/^\d{4}\/\d{4}$/.test(academicYear)) {
            return res.status(400).json({
                success: false,
                message: "School ID and valid academic year are required."
            });
        }

        const config = await TimetableConfig.findOne({
            where: {
                academicYear,
                scopeKey: `SCHOOL:${schoolID}`
            }
        });

        if (!config) {
            return res.status(404).json({
                success: false,
                message: "No school-specific configuration was found."
            });
        }

        await config.destroy();

        return res.json({
            success: true,
            message: "School override removed. The school will now use global settings."
        });
    } catch (error) {
        console.error("Delete timetable config error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to remove school configuration."
        });
    }
};
