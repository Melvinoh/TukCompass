import { useCallback, useEffect, useMemo, useState } from "react";
import {
    CalendarDays,
    Clock3,
    Building2,
    Globe2,
    Save,
    RefreshCw,
    Plus,
    Trash2,
    RotateCcw,
    CheckCircle2,
    AlertCircle,
    Settings2,
    Timer,
    Coffee
} from "lucide-react";

import api from "../../services/api";
import "./Settings.css";

const DAYS = [
    "Monday",
    "Tuesday",
    "Wednesday",
    "Thursday",
    "Friday",
    "Saturday",
    "Sunday"
];

const createDefaultConfig = () => ({
    workingDays: [
        "Monday",
        "Tuesday",
        "Wednesday",
        "Thursday",
        "Friday"
    ],
    openingTime: "07:00",
    closingTime: "18:00",
    gridInterval: 30,
    breaks: [
        {
            label: "Lunch Break",
            startTime: "13:00",
            endTime: "14:00"
        }
    ],
    periodPresets: [
        {
            label: "Morning Session",
            startTime: "07:00",
            endTime: "10:00"
        },
        {
            label: "Mid-morning Session",
            startTime: "10:00",
            endTime: "13:00"
        },
        {
            label: "Afternoon Session",
            startTime: "14:00",
            endTime: "16:00"
        },
        {
            label: "Evening Session",
            startTime: "16:00",
            endTime: "18:00"
        }
    ]
});

const getDefaultAcademicYear = () => {
    const year = new Date().getFullYear();
    return `${year}/${year + 1}`;
};

const extractError = (error, fallback) =>
    error?.response?.data?.message ||
    error?.message ||
    fallback;

function AcademicSettings() {
    const [academicYear, setAcademicYear] = useState(
        getDefaultAcademicYear()
    );

    const [scope, setScope] = useState("global");
    const [schoolID, setSchoolID] = useState("");

    const [schools, setSchools] = useState([]);
    const [schoolsLoading, setSchoolsLoading] = useState(true);

    const [config, setConfig] = useState(createDefaultConfig);
    const [source, setSource] = useState("defaults");
    const [inherited, setInherited] = useState(false);

    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [removing, setRemoving] = useState(false);

    const [error, setError] = useState("");
    const [success, setSuccess] = useState("");

    const selectedSchool = useMemo(
        () => schools.find(
            (school) => String(school.schoolID) === String(schoolID)
        ),
        [schools, schoolID]
    );

    const isSchoolScope = scope === "school";

    const loadSchools = useCallback(async () => {
        setSchoolsLoading(true);

        try {
            const response = await api.get("/school", {
                params: {
                    limit: 200,
                    offset: 0
                }
            });

            setSchools(
                Array.isArray(response.data?.data)
                    ? response.data.data
                    : []
            );
        } catch (err) {
            setError(
                extractError(err, "Unable to load schools.")
            );
        } finally {
            setSchoolsLoading(false);
        }
    }, []);

    const loadConfig = useCallback(async () => {
        if (isSchoolScope && !schoolID) {
            setConfig(createDefaultConfig());
            setSource("defaults");
            setInherited(false);
            setLoading(false);
            return;
        }

        setLoading(true);
        setError("");
        setSuccess("");

        try {
            const params = {
                academicYear
            };

            if (isSchoolScope) {
                params.schoolID = schoolID;
            }

            const response = await api.get(
                "/timetable/config",
                { params }
            );

            const result = response.data || {};
            const saved = result.data;

            setConfig({
                ...createDefaultConfig(),
                ...(saved || {}),
                workingDays: Array.isArray(saved?.workingDays)
                    ? saved.workingDays
                    : createDefaultConfig().workingDays,
                breaks: Array.isArray(saved?.breaks)
                    ? saved.breaks
                    : createDefaultConfig().breaks,
                periodPresets: Array.isArray(saved?.periodPresets)
                    ? saved.periodPresets
                    : createDefaultConfig().periodPresets
            });

            setSource(result.source || "defaults");
            setInherited(Boolean(result.inherited));
        } catch (err) {
            setError(
                extractError(
                    err,
                    "Unable to load timetable configuration."
                )
            );
        } finally {
            setLoading(false);
        }
    }, [academicYear, isSchoolScope, schoolID]);

    useEffect(() => {
        loadSchools();
    }, [loadSchools]);

    useEffect(() => {
        loadConfig();
    }, [loadConfig]);

    const updateField = (field, value) => {
        setConfig((previous) => ({
            ...previous,
            [field]: value
        }));
        setSuccess("");
    };

    const toggleDay = (day) => {
        setConfig((previous) => {
            const selected = previous.workingDays || [];
            const exists = selected.includes(day);

            return {
                ...previous,
                workingDays: exists
                    ? selected.filter((item) => item !== day)
                    : [...selected, day]
            };
        });

        setSuccess("");
    };

    const updateInterval = (type, index, field, value) => {
        setConfig((previous) => ({
            ...previous,
            [type]: previous[type].map((item, itemIndex) =>
                itemIndex === index
                    ? { ...item, [field]: value }
                    : item
            )
        }));

        setSuccess("");
    };

    const addInterval = (type) => {
        const isBreak = type === "breaks";

        setConfig((previous) => ({
            ...previous,
            [type]: [
                ...previous[type],
                {
                    label: isBreak
                        ? "New Break"
                        : "New Teaching Period",
                    startTime: isBreak ? "12:00" : "08:00",
                    endTime: isBreak ? "12:30" : "10:00"
                }
            ]
        }));
    };

    const removeInterval = (type, index) => {
        setConfig((previous) => ({
            ...previous,
            [type]: previous[type].filter(
                (_, itemIndex) => itemIndex !== index
            )
        }));
    };

    const validateForm = () => {
        if (!academicYear.trim()) {
            return "Enter an academic year.";
        }

        if (!/^\d{4}\/\d{4}$/.test(academicYear.trim())) {
            return "Academic year must use the format 2026/2027.";
        }

        if (isSchoolScope && !schoolID) {
            return "Select a school before saving its configuration.";
        }

        if (!config.workingDays?.length) {
            return "Select at least one teaching day.";
        }

        if (config.openingTime >= config.closingTime) {
            return "Closing time must be later than opening time.";
        }

        const intervals = [
            ...(config.breaks || []),
            ...(config.periodPresets || [])
        ];

        for (const item of intervals) {
            if (!item.label?.trim()) {
                return "Every break and teaching period needs a name.";
            }

            if (
                !item.startTime ||
                !item.endTime ||
                item.startTime >= item.endTime
            ) {
                return `Check the times for "${item.label || "an interval"}".`;
            }

            if (
                item.startTime < config.openingTime ||
                item.endTime > config.closingTime
            ) {
                return `"${item.label}" must fall within the teaching hours.`;
            }
        }

        const checkOverlaps = (items, label) => {
            const sorted = [...items].sort(
                (a, b) => a.startTime.localeCompare(b.startTime)
            );

            for (let index = 1; index < sorted.length; index++) {
                if (
                    sorted[index].startTime <
                    sorted[index - 1].endTime
                ) {
                    return `${label} "${sorted[index].label}" overlaps "${sorted[index - 1].label}".`;
                }
            }

            return "";
        };

        const breakError = checkOverlaps(
            config.breaks || [],
            "Break"
        );

        if (breakError) return breakError;

        const periodError = checkOverlaps(
            config.periodPresets || [],
            "Teaching period"
        );

        if (periodError) return periodError;

        return "";
    };

    const handleSave = async () => {
        setError("");
        setSuccess("");

        const validationError = validateForm();

        if (validationError) {
            setError(validationError);
            return;
        }

        setSaving(true);

        try {
            const payload = {
                academicYear: academicYear.trim(),
                schoolID: isSchoolScope ? schoolID : null,
                workingDays: config.workingDays,
                openingTime: config.openingTime,
                closingTime: config.closingTime,
                gridInterval: Number(config.gridInterval),
                breaks: config.breaks,
                periodPresets: config.periodPresets
            };

            const response = await api.put(
                "/timetable/config",
                payload
            );

            setSource(isSchoolScope ? "school" : "global");
            setInherited(false);

            setConfig((previous) => ({
                ...previous,
                ...(response.data?.data || {})
            }));

            setSuccess(
                response.data?.message ||
                "Timetable configuration saved successfully."
            );
        } catch (err) {
            setError(
                extractError(
                    err,
                    "Unable to save timetable configuration."
                )
            );
        } finally {
            setSaving(false);
        }
    };

    const handleRemoveOverride = async () => {
        if (!isSchoolScope || !schoolID || source !== "school") {
            return;
        }

        const confirmed = window.confirm(
            `Remove the timetable override for ${selectedSchool?.schoolName || "this school"}? It will inherit the institution settings.`
        );

        if (!confirmed) return;

        setRemoving(true);
        setError("");
        setSuccess("");

        try {
            const response = await api.delete(
                `/timetable/config/school/${encodeURIComponent(schoolID)}`,
                {
                    params: {
                        academicYear
                    }
                }
            );

            setSuccess(
                response.data?.message ||
                "School override removed successfully."
            );

            await loadConfig();
        } catch (err) {
            setError(
                extractError(
                    err,
                    "Unable to remove the school override."
                )
            );
        } finally {
            setRemoving(false);
        }
    };

    const resetForm = () => {
        setConfig(createDefaultConfig());
        setSuccess("");
        setError("");
    };

    const sourceLabel = (() => {
        if (source === "school") return "School-specific settings";
        if (source === "global" && isSchoolScope) {
            return "Using institution settings";
        }
        if (source === "global") return "Institution-wide settings";
        return "Recommended defaults";
    })();

    return (
        <div className="settings-page">
            <div className="settings-heading">
                <div>
                    <div className="settings-eyebrow">
                        <Settings2 size={14} />
                        SYSTEM CONFIGURATION
                    </div>

                    <h1>Academic Settings</h1>

                    <p>
                        Configure teaching days, operating hours and
                        timetable intervals for your institution.
                    </p>
                </div>

                <div className="settings-heading-icon">
                    <CalendarDays size={25} />
                </div>
            </div>

            <div className="settings-context-card">
                <div className="settings-context-icon">
                    <CalendarDays size={19} />
                </div>

                <div className="settings-context-fields">
                    <label htmlFor="settings-academic-year">
                        Academic year
                    </label>

                    <input
                        id="settings-academic-year"
                        value={academicYear}
                        onChange={(event) =>
                            setAcademicYear(event.target.value)
                        }
                        placeholder="2026/2027"
                    />
                </div>

                <div className="settings-context-divider" />

                <div className="settings-context-fields settings-scope-field">
                    <label htmlFor="settings-scope">
                        Configuration scope
                    </label>

                    <select
                        id="settings-scope"
                        value={scope}
                        onChange={(event) => {
                            setScope(event.target.value);
                            setSchoolID("");
                        }}
                    >
                        <option value="global">
                            Institution-wide
                        </option>
                        <option value="school">
                            Specific school
                        </option>
                    </select>
                </div>

                {isSchoolScope && (
                    <>
                        <div className="settings-context-divider" />

                        <div className="settings-context-fields settings-school-field">
                            <label htmlFor="settings-school">
                                Select school
                            </label>

                            <select
                                id="settings-school"
                                value={schoolID}
                                onChange={(event) =>
                                    setSchoolID(event.target.value)
                                }
                                disabled={schoolsLoading}
                            >
                                <option value="">
                                    {schoolsLoading
                                        ? "Loading schools..."
                                        : "Choose a school"}
                                </option>

                                {schools.map((school) => (
                                    <option
                                        key={school.schoolID}
                                        value={school.schoolID}
                                    >
                                        {school.schoolName}
                                    </option>
                                ))}
                            </select>
                        </div>
                    </>
                )}

                <button
                    className="settings-refresh"
                    onClick={loadConfig}
                    disabled={loading || (isSchoolScope && !schoolID)}
                    title="Reload configuration"
                    type="button"
                >
                    <RefreshCw
                        size={16}
                        className={loading ? "settings-spin" : ""}
                    />
                </button>
            </div>

            <div className="settings-source-row">
                <div className="settings-source-status">
                    <span className="settings-status-dot" />
                    <strong>{sourceLabel}</strong>
                </div>

                {inherited && isSchoolScope && (
                    <span className="settings-inherited-note">
                        This school has no override. Changes will create
                        its own settings.
                    </span>
                )}

                {isSchoolScope && source === "school" && (
                    <button
                        type="button"
                        className="settings-remove-override"
                        onClick={handleRemoveOverride}
                        disabled={removing}
                    >
                        <RotateCcw size={13} />
                        {removing
                            ? "Removing..."
                            : "Use institution settings"}
                    </button>
                )}
            </div>

            {error && (
                <div className="settings-alert settings-alert-error">
                    <AlertCircle size={17} />
                    <span>{error}</span>
                    <button
                        type="button"
                        onClick={() => setError("")}
                    >
                        Dismiss
                    </button>
                </div>
            )}

            {success && (
                <div className="settings-alert settings-alert-success">
                    <CheckCircle2 size={17} />
                    <span>{success}</span>
                    <button
                        type="button"
                        onClick={() => setSuccess("")}
                    >
                        Dismiss
                    </button>
                </div>
            )}

            {loading ? (
                <div className="settings-loading">
                    <RefreshCw size={22} className="settings-spin" />
                    <span>Loading academic settings...</span>
                </div>
            ) : isSchoolScope && !schoolID ? (
                <div className="settings-select-school">
                    <Building2 size={28} />
                    <strong>Select a school</strong>
                    <p>
                        Choose a school above to view its timetable
                        configuration or create a school-specific override.
                    </p>
                </div>
            ) : (
                <>
                    <div className="settings-section-heading">
                        <div>
                            <h2>Timetable configuration</h2>
                            <p>
                                Define the hours and structure used by
                                the timetable calendar.
                            </p>
                        </div>

                        <span className="settings-year-chip">
                            {academicYear}
                        </span>
                    </div>

                    <div className="settings-card">
                        <div className="settings-card-heading">
                            <div className="settings-card-icon">
                                <CalendarDays size={19} />
                            </div>

                            <div>
                                <h3>Teaching days</h3>
                                <p>
                                    Select the days on which classes
                                    can be scheduled.
                                </p>
                            </div>
                        </div>

                        <div className="settings-day-grid">
                            {DAYS.map((day) => {
                                const selected =
                                    config.workingDays.includes(day);

                                return (
                                    <button
                                        type="button"
                                        key={day}
                                        className={`settings-day-option ${selected ? "selected" : ""}`}
                                        onClick={() => toggleDay(day)}
                                        aria-pressed={selected}
                                    >
                                        <span className="settings-day-check">
                                            {selected && (
                                                <CheckCircle2 size={15} />
                                            )}
                                        </span>
                                        {day}
                                    </button>
                                );
                            })}
                        </div>

                        <div className="settings-inline-note">
                            <AlertCircle size={14} />
                            Timetables will only display the selected
                            teaching days. Existing sessions are not
                            automatically deleted when a day is disabled.
                        </div>
                    </div>

                    <div className="settings-card">
                        <div className="settings-card-heading">
                            <div className="settings-card-icon">
                                <Clock3 size={19} />
                            </div>

                            <div>
                                <h3>Teaching hours</h3>
                                <p>
                                    Set the earliest and latest time
                                    available for scheduled classes.
                                </p>
                            </div>
                        </div>

                        <div className="settings-form-grid">
                            <div className="settings-field">
                                <label htmlFor="settings-opening">
                                    Opening time
                                </label>

                                <input
                                    id="settings-opening"
                                    type="time"
                                    value={config.openingTime}
                                    onChange={(event) =>
                                        updateField(
                                            "openingTime",
                                            event.target.value
                                        )
                                    }
                                />
                                <small>
                                    First available teaching time
                                </small>
                            </div>

                            <div className="settings-field">
                                <label htmlFor="settings-closing">
                                    Closing time
                                </label>

                                <input
                                    id="settings-closing"
                                    type="time"
                                    value={config.closingTime}
                                    onChange={(event) =>
                                        updateField(
                                            "closingTime",
                                            event.target.value
                                        )
                                    }
                                />
                                <small>
                                    Last available teaching time
                                </small>
                            </div>
                        </div>
                    </div>

                    <div className="settings-card">
                        <div className="settings-card-heading">
                            <div className="settings-card-icon">
                                <Timer size={19} />
                            </div>

                            <div>
                                <h3>Timetable grid interval</h3>
                                <p>
                                    Controls the vertical grid precision.
                                    Lessons can still have flexible durations.
                                </p>
                            </div>
                        </div>

                        <div className="settings-interval-options">
                            {[15, 30, 60].map((minutes) => (
                                <button
                                    type="button"
                                    key={minutes}
                                    className={
                                        Number(config.gridInterval) === minutes
                                            ? "selected"
                                            : ""
                                    }
                                    onClick={() =>
                                        updateField(
                                            "gridInterval",
                                            minutes
                                        )
                                    }
                                >
                                    <strong>{minutes} min</strong>
                                    <span>
                                        {minutes === 15
                                            ? "Fine grid"
                                            : minutes === 30
                                                ? "Recommended"
                                                : "Wide grid"}
                                    </span>
                                </button>
                            ))}
                        </div>
                    </div>

                    <div className="settings-card">
                        <div className="settings-card-heading settings-heading-with-action">
                            <div className="settings-card-heading-main">
                                <div className="settings-card-icon settings-break-icon">
                                    <Coffee size={19} />
                                </div>

                                <div>
                                    <h3>Break periods</h3>
                                    <p>
                                        Add lunch, tea or other non-teaching
                                        intervals.
                                    </p>
                                </div>
                            </div>

                            <button
                                type="button"
                                className="settings-add-button"
                                onClick={() => addInterval("breaks")}
                            >
                                <Plus size={15} />
                                Add break
                            </button>
                        </div>

                        {config.breaks.length === 0 ? (
                            <div className="settings-empty-list">
                                No breaks configured.
                            </div>
                        ) : (
                            <div className="settings-interval-list">
                                {config.breaks.map((item, index) => (
                                    <div
                                        className="settings-interval-row"
                                        key={`break-${index}`}
                                    >
                                        <div className="settings-field settings-interval-name">
                                            <label>Name</label>
                                            <input
                                                value={item.label}
                                                onChange={(event) =>
                                                    updateInterval(
                                                        "breaks",
                                                        index,
                                                        "label",
                                                        event.target.value
                                                    )
                                                }
                                                placeholder="e.g. Lunch Break"
                                            />
                                        </div>

                                        <div className="settings-field">
                                            <label>Start</label>
                                            <input
                                                type="time"
                                                value={item.startTime}
                                                onChange={(event) =>
                                                    updateInterval(
                                                        "breaks",
                                                        index,
                                                        "startTime",
                                                        event.target.value
                                                    )
                                                }
                                            />
                                        </div>

                                        <div className="settings-field">
                                            <label>End</label>
                                            <input
                                                type="time"
                                                value={item.endTime}
                                                onChange={(event) =>
                                                    updateInterval(
                                                        "breaks",
                                                        index,
                                                        "endTime",
                                                        event.target.value
                                                    )
                                                }
                                            />
                                        </div>

                                        <button
                                            type="button"
                                            className="settings-delete-row"
                                            onClick={() =>
                                                removeInterval(
                                                    "breaks",
                                                    index
                                                )
                                            }
                                            title="Remove break"
                                        >
                                            <Trash2 size={16} />
                                        </button>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>

                    <div className="settings-card">
                        <div className="settings-card-heading settings-heading-with-action">
                            <div className="settings-card-heading-main">
                                <div className="settings-card-icon settings-period-icon">
                                    <Clock3 size={19} />
                                </div>

                                <div>
                                    <h3>Teaching period presets</h3>
                                    <p>
                                        Optional time suggestions when
                                        creating timetable sessions.
                                    </p>
                                </div>
                            </div>

                            <button
                                type="button"
                                className="settings-add-button"
                                onClick={() =>
                                    addInterval("periodPresets")
                                }
                            >
                                <Plus size={15} />
                                Add period
                            </button>
                        </div>

                        {config.periodPresets.length === 0 ? (
                            <div className="settings-empty-list">
                                No teaching period presets configured.
                                You can still create sessions with any
                                valid duration.
                            </div>
                        ) : (
                            <div className="settings-interval-list">
                                {config.periodPresets.map((item, index) => (
                                    <div
                                        className="settings-interval-row"
                                        key={`period-${index}`}
                                    >
                                        <div className="settings-field settings-interval-name">
                                            <label>Period name</label>
                                            <input
                                                value={item.label}
                                                onChange={(event) =>
                                                    updateInterval(
                                                        "periodPresets",
                                                        index,
                                                        "label",
                                                        event.target.value
                                                    )
                                                }
                                                placeholder="e.g. Morning Session"
                                            />
                                        </div>

                                        <div className="settings-field">
                                            <label>Start</label>
                                            <input
                                                type="time"
                                                value={item.startTime}
                                                onChange={(event) =>
                                                    updateInterval(
                                                        "periodPresets",
                                                        index,
                                                        "startTime",
                                                        event.target.value
                                                    )
                                                }
                                            />
                                        </div>

                                        <div className="settings-field">
                                            <label>End</label>
                                            <input
                                                type="time"
                                                value={item.endTime}
                                                onChange={(event) =>
                                                    updateInterval(
                                                        "periodPresets",
                                                        index,
                                                        "endTime",
                                                        event.target.value
                                                    )
                                                }
                                            />
                                        </div>

                                        <button
                                            type="button"
                                            className="settings-delete-row"
                                            onClick={() =>
                                                removeInterval(
                                                    "periodPresets",
                                                    index
                                                )
                                            }
                                            title="Remove period"
                                        >
                                            <Trash2 size={16} />
                                        </button>
                                    </div>
                                ))}
                            </div>
                        )}

                        <div className="settings-inline-note">
                            <AlertCircle size={14} />
                            Presets are suggestions, not fixed lesson slots.
                            A class can still run from 08:30 to 10:00 or
                            any other valid duration.
                        </div>
                    </div>

                    <div className="settings-save-bar">
                        <div className="settings-save-description">
                            <strong>
                                {isSchoolScope
                                    ? "Save school configuration"
                                    : "Save institution configuration"}
                            </strong>
                            <span>
                                Changes apply to {academicYear} only.
                            </span>
                        </div>

                        <div className="settings-save-actions">
                            <button
                                type="button"
                                className="settings-reset-button"
                                onClick={resetForm}
                                disabled={saving}
                            >
                                <RotateCcw size={15} />
                                Reset form
                            </button>

                            <button
                                type="button"
                                className="settings-save-button"
                                onClick={handleSave}
                                disabled={saving}
                            >
                                {saving ? (
                                    <RefreshCw
                                        size={16}
                                        className="settings-spin"
                                    />
                                ) : (
                                    <Save size={16} />
                                )}
                                {saving ? "Saving..." : "Save settings"}
                            </button>
                        </div>
                    </div>
                </>
            )}
        </div>
    );
}

export default AcademicSettings;
