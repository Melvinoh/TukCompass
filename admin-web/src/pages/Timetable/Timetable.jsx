import {
    useCallback,
    useEffect,
    useMemo,
    useState
} from "react";

import {
    CalendarDays,
    Clock3,
    Plus,
    RefreshCw,
    Search,
    X,
    UserRound,
    BookOpen,
    Trash2,
    AlertCircle,
    CheckCircle2
} from "lucide-react";

import api from "../../services/api";
import BlendedTimetable from "./BlendedTimetable";
import "./Timetable.css";

const DAYS = [
    "Monday",
    "Tuesday",
    "Wednesday",
    "Thursday",
    "Friday",
    "Saturday",
    "Sunday"
];

const DEFAULT_CONFIG = {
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
    breaks: [],
    periodPresets: []
};

const toMinutes = (time) => {
    if (!time) return 0;

    const [hours, minutes] = String(time)
        .split(":")
        .map(Number);

    return hours * 60 + minutes;
};

const toTime = (value) => {
    const hours = Math.floor(value / 60);
    const minutes = value % 60;

    return `${String(hours).padStart(2, "0")}:${String(
        minutes
    ).padStart(2, "0")}`;
};

const formatTime = (time) => {
    if (!time) return "";

    const [hours, minutes] = String(time)
        .split(":")
        .map(Number);

    const suffix = hours >= 12 ? "PM" : "AM";

    return `${hours % 12 || 12}:${String(minutes).padStart(
        2,
        "0"
    )} ${suffix}`;
};

const extractRows = (response, keys = []) => {
    const data = response?.data;

    if (Array.isArray(data)) return data;

    for (const key of keys) {
        if (Array.isArray(data?.[key])) {
            return data[key];
        }
    }

    if (Array.isArray(data?.data)) {
        return data.data;
    }

    return [];
};

const getCourseRows = (schedule) => {
    return (schedule?.scheduleCourse_tbs || [])
        .map((row) => row.course_tb)
        .filter(Boolean);
};

const getOfferingCourses = (offering) => {
    const map = new Map();

    (offering?.schedule_tbs || []).forEach((schedule) => {
        getCourseRows(schedule).forEach((course) => {
            map.set(String(course.courseID), {
                courseID: course.courseID,
                courseName: course.courseName
            });
        });
    });

    return [...map.values()];
};

/*
 * Important:
 * The update endpoint replaces every schedule belonging
 * to an offering.
 *
 * Therefore, reconstruct the complete schedule collection
 * before submitting an edit or deletion.
 */
const getSchedulePayload = (
    offering,
    editedScheduleID,
    replacement,
    remove = false
) => {
    const groups = new Map();

    (offering?.schedule_tbs || []).forEach((schedule) => {
        if (
            remove &&
            String(schedule.scheduleID) ===
                String(editedScheduleID)
        ) {
            return;
        }

        const courseIDs = getCourseRows(schedule)
            .map((course) => String(course.courseID));

        const uniqueIDs = [...new Set(courseIDs)].sort();

        if (!uniqueIDs.length) return;

        const key = uniqueIDs.join("|");

        if (!groups.has(key)) {
            groups.set(key, {
                courseIDs: uniqueIDs,
                timeSlots: []
            });
        }

        const slot = {
            day: schedule.day,
            startTime: String(schedule.startTime).slice(0, 5),
            endTime: String(schedule.endTime).slice(0, 5),
            mode: schedule.mode || "physical"
        };

        if (
            !remove &&
            String(schedule.scheduleID) ===
                String(editedScheduleID)
        ) {
            Object.assign(slot, replacement);
        }

        groups.get(key).timeSlots.push(slot);
    });

    if (replacement && !editedScheduleID) {
        const courseIDs = [...replacement.courseIDs]
            .map(String)
            .sort();

        const key = courseIDs.join("|");

        if (!groups.has(key)) {
            groups.set(key, {
                courseIDs,
                timeSlots: []
            });
        }

        groups.get(key).timeSlots.push({
            day: replacement.day,
            startTime: replacement.startTime,
            endTime: replacement.endTime,
            mode: replacement.mode
        });
    }

    return [...groups.values()];
};

const getOfferingUnit = (offering) => {
    const unit = offering?.units_tb || offering?.unit_tb;

    return {
        unitID: offering?.unitID || unit?.unitID || "",
        unitName: unit?.unitName || offering?.unitName || "Unit"
    };
};

const getLecturerName = (offering) => {
    const lecturer = offering?.lecturers_tb;
    const user = lecturer?.user_tb;

    return user
        ? `${user.fname || ""} ${user.sname || ""}`.trim()
        : offering?.lecturerID || "Lecturer";
};

const getDefaultAcademicYear = () => {
    const year = new Date().getFullYear();

    return `${year}/${year + 1}`;
};

const validateScheduleAgainstConfig = (form, config) => {
    const start = toMinutes(form.startTime);
    const end = toMinutes(form.endTime);

    if (start >= end) {
        return "The end time must be later than the start time.";
    }

    if (!(config.workingDays || []).includes(form.day)) {
        return `${form.day} is not enabled as a teaching day.`;
    }

    if (
        start < toMinutes(config.openingTime) ||
        end > toMinutes(config.closingTime)
    ) {
        return `Sessions must fall between ${config.openingTime} and ${config.closingTime}.`;
    }

    const overlappingBreak = (config.breaks || []).find((item) =>
        start < toMinutes(item.endTime) &&
        end > toMinutes(item.startTime)
    );

    if (overlappingBreak) {
        return `This session overlaps the ${overlappingBreak.label} break.`;
    }

    return null;
};

/* =========================================================
   TIMETABLE MODAL
========================================================= */

function TimetableModal({
    open,
    onClose,
    onSave,
    onDelete,
    offerings,
    units,
    lecturers,
    initial,
    saving,
    error,
    config
}) {
    const editing = Boolean(initial?.scheduleID);

    const [creationMode, setCreationMode] = useState("new");

    const [offeringID, setOfferingID] = useState("");
    const [unitID, setUnitID] = useState("");
    const [lecturerID, setLecturerID] = useState("");

    const [academicYear, setAcademicYear] = useState(
        getDefaultAcademicYear()
    );

    const [studyYear, setStudyYear] = useState("1");
    const [semester, setSemester] = useState("1");

    const [day, setDay] = useState("Monday");
    const [startTime, setStartTime] = useState("08:00");
    const [endTime, setEndTime] = useState("10:00");
    const [mode, setMode] = useState("physical");

    const [courseIDs, setCourseIDs] = useState([]);
    const [eligibleCourses, setEligibleCourses] = useState([]);

    const [coursesLoading, setCoursesLoading] = useState(false);
    const [coursesError, setCoursesError] = useState("");

    const workingDays = config?.workingDays?.length
        ? config.workingDays
        : DEFAULT_CONFIG.workingDays;

    const selectedOffering = offerings.find(
        (item) =>
            String(item.unitOfferingID) === String(offeringID)
    );

    const existingOfferingCourses =
        getOfferingCourses(selectedOffering);

    useEffect(() => {
        if (!open) return;

        const isEditing = Boolean(initial?.scheduleID);

        const firstDay = workingDays[0] || "Monday";

        setCreationMode(isEditing ? "existing" : "new");

        setOfferingID(
            initial?.unitOfferingID
                ? String(initial.unitOfferingID)
                : ""
        );

        setUnitID("");
        setLecturerID("");

        setAcademicYear(getDefaultAcademicYear());

        setStudyYear("1");
        setSemester("1");

        setDay(initial?.day || firstDay);

        setStartTime(
            initial?.startTime ||
            config?.openingTime ||
            "08:00"
        );

        setEndTime(
            initial?.endTime ||
            toTime(
                toMinutes(config?.openingTime || "08:00") + 60
            )
        );

        setMode(initial?.mode || "physical");

        setCourseIDs(
            (initial?.courseIDs || []).map(String)
        );

        setEligibleCourses([]);
        setCoursesError("");
    }, [open, initial]);

    /*
     * New offering:
     * Find eligible courses based on unit, study year
     * and semester.
     */
    useEffect(() => {
        if (
            !open ||
            editing ||
            creationMode !== "new" ||
            !unitID ||
            !studyYear ||
            !semester
        ) {
            setEligibleCourses([]);
            return;
        }

        let cancelled = false;

        const loadEligibleCourses = async () => {
            setCoursesLoading(true);
            setCoursesError("");
            setEligibleCourses([]);
            setCourseIDs([]);

            try {
                const response = await api.get(
                    "/admin/courses-for-unit",
                    {
                        params: {
                            unitID,
                            year: studyYear,
                            sem: semester
                        }
                    }
                );

                if (cancelled) return;

                setEligibleCourses(
                    response.data?.courses || []
                );
            } catch (err) {
                if (cancelled) return;

                setCoursesError(
                    err.response?.data?.message ||
                    "Unable to load courses for this unit and academic period."
                );
            } finally {
                if (!cancelled) {
                    setCoursesLoading(false);
                }
            }
        };

        loadEligibleCourses();

        return () => {
            cancelled = true;
        };
    }, [
        open,
        editing,
        creationMode,
        unitID,
        studyYear,
        semester
    ]);

    /*
     * Existing offering:
     * Reuse its saved course associations.
     */
    useEffect(() => {
        if (
            !open ||
            editing ||
            creationMode !== "existing" ||
            !selectedOffering
        ) {
            return;
        }

        setCourseIDs(
            existingOfferingCourses.map(
                (course) => String(course.courseID)
            )
        );
    }, [
        open,
        editing,
        creationMode,
        offeringID
    ]);

    if (!open) return null;

    const toggleCourse = (id) => {
        const value = String(id);

        setCourseIDs((previous) =>
            previous.includes(value)
                ? previous.filter((item) => item !== value)
                : [...previous, value]
        );
    };

    const changeCreationMode = (nextMode) => {
        if (editing || saving) return;

        setCreationMode(nextMode);
        setCourseIDs([]);
        setCoursesError("");
        setEligibleCourses([]);

        if (nextMode === "new") {
            setOfferingID("");
        } else {
            setUnitID("");
            setLecturerID("");
        }
    };

    const availableCourses = editing
        ? existingOfferingCourses
        : creationMode === "new"
            ? eligibleCourses
            : existingOfferingCourses;

    const submit = (event) => {
        event.preventDefault();

        onSave({
            creationMode,
            unitOfferingID: offeringID,
            unitID,
            lecturerID,
            academicYear: academicYear.trim(),
            year: studyYear,
            sem: semester,
            day,
            startTime,
            endTime,
            mode,
            courseIDs
        });
    };

    const endTimeMinimum = config?.openingTime || "07:00";
    const endTimeMaximum = config?.closingTime || "18:00";

    return (
        <div
            className="tt-modal-overlay"
            onMouseDown={(event) => {
                if (event.target === event.currentTarget) {
                    onClose();
                }
            }}
        >
            <section
                className="tt-modal"
                role="dialog"
                aria-modal="true"
                aria-labelledby="tt-modal-title"
            >
                <div className="tt-modal-header">
                    <div className="tt-modal-heading">
                        <span className="tt-modal-icon">
                            <CalendarDays size={20} />
                        </span>

                        <div>
                            <h2 id="tt-modal-title">
                                {editing
                                    ? "Edit timetable session"
                                    : "Timetable setup"}
                            </h2>

                            <p>
                                {editing
                                    ? "Update this class schedule."
                                    : "Create a new unit offering or schedule an existing one."}
                            </p>
                        </div>
                    </div>

                    <button
                        type="button"
                        className="tt-icon-button"
                        onClick={onClose}
                        aria-label="Close modal"
                    >
                        <X size={19} />
                    </button>
                </div>

                {!editing && (
                    <div
                        style={{
                            display: "grid",
                            gridTemplateColumns: "1fr 1fr",
                            gap: 8,
                            padding: "14px 21px 0"
                        }}
                    >
                        <button
                            type="button"
                            className={
                                creationMode === "new"
                                    ? "tt-primary-button"
                                    : "tt-secondary-button"
                            }
                            onClick={() => changeCreationMode("new")}
                            disabled={saving}
                        >
                            <Plus size={15} />
                            New offering
                        </button>

                        <button
                            type="button"
                            className={
                                creationMode === "existing"
                                    ? "tt-primary-button"
                                    : "tt-secondary-button"
                            }
                            onClick={() => changeCreationMode("existing")}
                            disabled={saving}
                        >
                            <CalendarDays size={15} />
                            Existing offering
                        </button>
                    </div>
                )}

                <form onSubmit={submit}>
                    <div className="tt-modal-body">
                        {error && (
                            <div className="tt-form-error">
                                <AlertCircle size={17} />
                                <span>{error}</span>
                            </div>
                        )}

                        {creationMode === "new" && !editing && (
                            <>
                                <div className="tt-field">
                                    <label>Academic unit</label>

                                    <select
                                        value={unitID}
                                        onChange={(event) => {
                                            setUnitID(event.target.value);
                                            setCourseIDs([]);
                                        }}
                                        required
                                    >
                                        <option value="">Select a unit</option>

                                        {units.map((unit) => (
                                            <option
                                                key={unit.unitID}
                                                value={unit.unitID}
                                            >
                                                {unit.unitID} — {unit.unitName}
                                            </option>
                                        ))}
                                    </select>
                                </div>

                                <div className="tt-field">
                                    <label>Lecturer</label>

                                    <select
                                        value={lecturerID}
                                        onChange={(event) =>
                                            setLecturerID(event.target.value)
                                        }
                                        required
                                    >
                                        <option value="">Select a lecturer</option>

                                        {lecturers.map((lecturer) => (
                                            <option
                                                key={lecturer.userID}
                                                value={lecturer.userID}
                                            >
                                                {lecturer.fname} {lecturer.sname}
                                                {" · "}
                                                {lecturer.userID}
                                            </option>
                                        ))}
                                    </select>
                                </div>

                                <div className="tt-form-grid">
                                    <div className="tt-field">
                                        <label>Academic year</label>

                                        <input
                                            type="text"
                                            value={academicYear}
                                            onChange={(event) =>
                                                setAcademicYear(event.target.value)
                                            }
                                            placeholder="e.g. 2026/2027"
                                            maxLength={10}
                                            required
                                        />
                                    </div>

                                    <div className="tt-field">
                                        <label>Study year</label>

                                        <select
                                            value={studyYear}
                                            onChange={(event) => {
                                                setStudyYear(event.target.value);
                                                setCourseIDs([]);
                                            }}
                                            required
                                        >
                                            {[1, 2, 3, 4, 5, 6].map((year) => (
                                                <option key={year} value={year}>
                                                    Year {year}
                                                </option>
                                            ))}
                                        </select>
                                    </div>

                                    <div className="tt-field">
                                        <label>Semester</label>

                                        <select
                                            value={semester}
                                            onChange={(event) => {
                                                setSemester(event.target.value);
                                                setCourseIDs([]);
                                            }}
                                            required
                                        >
                                            {[1, 2, 3].map((sem) => (
                                                <option key={sem} value={sem}>
                                                    Semester {sem}
                                                </option>
                                            ))}
                                        </select>
                                    </div>
                                </div>
                            </>
                        )}

                        {creationMode === "existing" && (
                            <div className="tt-field">
                                <label>Existing unit offering</label>

                                <select
                                    value={offeringID}
                                    onChange={(event) =>
                                        setOfferingID(event.target.value)
                                    }
                                    required
                                    disabled={editing}
                                >
                                    <option value="">
                                        Select an existing offering
                                    </option>

                                    {offerings.map((offering) => {
                                        const unit = getOfferingUnit(offering);

                                        return (
                                            <option
                                                key={offering.unitOfferingID}
                                                value={offering.unitOfferingID}
                                            >
                                                {unit.unitID} — {unit.unitName}
                                                {" · "}
                                                {offering.academicYear}
                                                {" · Year "}
                                                {offering.year}
                                                {" · Sem "}
                                                {offering.sem}
                                            </option>
                                        );
                                    })}
                                </select>
                            </div>
                        )}

                        {selectedOffering && creationMode === "existing" && (
                            <div className="tt-offering-summary">
                                <div>
                                    <span>Lecturer</span>
                                    <strong>
                                        {getLecturerName(selectedOffering)}
                                    </strong>
                                </div>

                                <div>
                                    <span>Academic period</span>
                                    <strong>
                                        {selectedOffering.academicYear}
                                        {" · Year "}
                                        {selectedOffering.year}
                                        {" · Semester "}
                                        {selectedOffering.sem}
                                    </strong>
                                </div>
                            </div>
                        )}

                        {editing && selectedOffering && (
                            <div className="tt-offering-summary">
                                <div>
                                    <span>Unit</span>
                                    <strong>
                                        {getOfferingUnit(selectedOffering).unitName}
                                    </strong>
                                </div>

                                <div>
                                    <span>Lecturer</span>
                                    <strong>
                                        {getLecturerName(selectedOffering)}
                                    </strong>
                                </div>
                            </div>
                        )}

                        <div className="tt-form-grid">
                            <div className="tt-field">
                                <label>Day of week</label>

                                <select
                                    value={day}
                                    onChange={(event) =>
                                        setDay(event.target.value)
                                    }
                                    required
                                >
                                    {workingDays.map((item) => (
                                        <option key={item} value={item}>
                                            {item}
                                        </option>
                                    ))}
                                </select>
                            </div>

                            <div className="tt-field">
                                <label>Delivery mode</label>

                                <select
                                    value={mode}
                                    onChange={(event) =>
                                        setMode(event.target.value)
                                    }
                                >
                                    <option value="physical">Physical</option>
                                    <option value="online">Online</option>
                                </select>
                            </div>

                            <div className="tt-field">
                                <label>Start time</label>

                                <input
                                    type="time"
                                    value={startTime}
                                    min={config?.openingTime || "07:00"}
                                    max={config?.closingTime || "18:00"}
                                    onChange={(event) =>
                                        setStartTime(event.target.value)
                                    }
                                    required
                                />
                            </div>

                            <div className="tt-field">
                                <label>End time</label>

                                <input
                                    type="time"
                                    value={endTime}
                                    min={endTimeMinimum}
                                    max={endTimeMaximum}
                                    onChange={(event) =>
                                        setEndTime(event.target.value)
                                    }
                                    required
                                />
                            </div>
                        </div>

                        <div className="tt-field">
                            <div className="tt-label-row">
                                <label>
                                    {creationMode === "new"
                                        ? "Eligible courses"
                                        : "Courses attending this session"}
                                </label>

                                <small>{courseIDs.length} selected</small>
                            </div>

                            {creationMode === "new" && !unitID ? (
                                <div className="tt-course-empty">
                                    Select a unit to find the courses that offer it.
                                </div>
                            ) : coursesLoading ? (
                                <div className="tt-course-empty">
                                    <RefreshCw
                                        size={14}
                                        className="tt-spin"
                                    />
                                    Finding eligible courses...
                                </div>
                            ) : coursesError ? (
                                <div className="tt-form-error">
                                    <AlertCircle size={16} />
                                    <span>{coursesError}</span>
                                </div>
                            ) : availableCourses.length === 0 ? (
                                <div className="tt-course-empty">
                                    {creationMode === "new"
                                        ? "No courses have this unit in the selected study year and semester."
                                        : "Select an offering with saved course associations."}
                                </div>
                            ) : (
                                <div className="tt-course-options">
                                    {availableCourses.map((course) => (
                                        <label
                                            className="tt-course-option"
                                            key={course.courseID}
                                        >
                                            <input
                                                type="checkbox"
                                                checked={courseIDs.includes(
                                                    String(course.courseID)
                                                )}
                                                onChange={() =>
                                                    toggleCourse(course.courseID)
                                                }
                                                disabled={editing}
                                            />

                                            <span>
                                                <strong>{course.courseID}</strong>
                                                <small>{course.courseName}</small>
                                            </span>
                                        </label>
                                    ))}
                                </div>
                            )}

                            {editing && (
                                <small>
                                    Course associations are preserved while editing.
                                </small>
                            )}
                        </div>
                    </div>

                    <div className="tt-modal-footer">
                        {editing && (
                            <button
                                type="button"
                                className="tt-delete-button"
                                onClick={onDelete}
                                disabled={saving}
                            >
                                <Trash2 size={16} />
                                Delete session
                            </button>
                        )}

                        <div className="tt-modal-actions">
                            <button
                                type="button"
                                className="tt-secondary-button"
                                onClick={onClose}
                                disabled={saving}
                            >
                                Cancel
                            </button>

                            <button
                                type="submit"
                                className="tt-primary-button"
                                disabled={
                                    saving ||
                                    coursesLoading ||
                                    !courseIDs.length ||
                                    startTime >= endTime ||
                                    (
                                        creationMode === "new" &&
                                        (
                                            !unitID ||
                                            !lecturerID ||
                                            !academicYear.trim()
                                        )
                                    ) ||
                                    (
                                        creationMode === "existing" &&
                                        !offeringID
                                    )
                                }
                            >
                                {saving ? (
                                    <RefreshCw
                                        className="tt-spin"
                                        size={16}
                                    />
                                ) : (
                                    <CheckCircle2 size={16} />
                                )}

                                {editing
                                    ? "Save changes"
                                    : creationMode === "new"
                                        ? "Create offering"
                                        : "Add schedule"}
                            </button>
                        </div>
                    </div>
                </form>
            </section>
        </div>
    );
}

/* =========================================================
   MAIN TIMETABLE PAGE
========================================================= */

export default function Timetable() {
    const [sessions, setSessions] = useState([]);
    const [offerings, setOfferings] = useState([]);
    const [units, setUnits] = useState([]);
    const [lecturers, setLecturers] = useState([]);
    const [schools, setSchools] = useState([]);

    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [schoolLoading, setSchoolLoading] = useState(false);

    const [error, setError] = useState("");
    const [modalError, setModalError] = useState("");

    const [modalOpen, setModalOpen] = useState(false);
    const [selectedSession, setSelectedSession] = useState(null);

    const [search, setSearch] = useState("");

    const [selectedSchool, setSelectedSchool] = useState("all");
    const [schoolCourseIDs, setSchoolCourseIDs] = useState(null);

    const [selectedYear, setSelectedYear] = useState("all");
    const [selectedSem, setSelectedSem] = useState("all");
    const [selectedAcademicYear, setSelectedAcademicYear] = useState("all");

    const [timetableConfig, setTimetableConfig] = useState({
        ...DEFAULT_CONFIG
    });

    /* -----------------------------------------------------
       LOAD TIMETABLE DATA
    ----------------------------------------------------- */

    const loadData = useCallback(async () => {
        setLoading(true);
        setError("");

        try {
            const [
                timetableResponse,
                offeringResponse,
                unitResponse,
                lecturerResponse
            ] = await Promise.all([
                api.get("/timetable/admin"),
                api.get("/lecturer/offerings"),
                api.get("/unit"),
                api.get("/registration/people", {
                    params: {
                        role: "lecturer",
                        limit: 200,
                        offset: 0
                    }
                })
            ]);

            setSessions(
                timetableResponse.data?.sessions || []
            );

            setOfferings(
                offeringResponse.data?.offerings || []
            );

            setUnits(
                extractRows(unitResponse, [
                    "units",
                    "data",
                    "rows"
                ])
            );

            setLecturers(
                extractRows(lecturerResponse, [
                    "data",
                    "people",
                    "users"
                ])
            );
        } catch (err) {
            setError(
                err.response?.data?.message ||
                "Unable to load timetable information. Please check your connection and API routes."
            );
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        loadData();
    }, [loadData]);

    /* -----------------------------------------------------
       LOAD SCHOOLS
    ----------------------------------------------------- */

    useEffect(() => {
        let cancelled = false;

        const loadSchools = async () => {
            try {
                const response = await api.get("/school", {
                    params: {
                        limit: 200,
                        offset: 0
                    }
                });

                if (!cancelled) {
                    setSchools(response.data?.data || []);
                }
            } catch (err) {
                console.error("Unable to load schools:", err);
            }
        };

        loadSchools();

        return () => {
            cancelled = true;
        };
    }, []);

    /* -----------------------------------------------------
       ACADEMIC YEARS
    ----------------------------------------------------- */

    const academicYears = useMemo(() => {
        const values = new Set();

        offerings.forEach((item) => {
            if (item.academicYear) {
                values.add(String(item.academicYear));
            }
        });

        sessions.forEach((item) => {
            if (item.academicYear) {
                values.add(String(item.academicYear));
            }
        });

        return [...values].sort().reverse();
    }, [sessions, offerings]);

    /* -----------------------------------------------------
       LOAD TIMETABLE CONFIGURATION
    ----------------------------------------------------- */

    useEffect(() => {
        let cancelled = false;

        const loadTimetableConfig = async () => {
            const academicYear =
                selectedAcademicYear === "all"
                    ? getDefaultAcademicYear()
                    : selectedAcademicYear;

            try {
                const params = { academicYear };

                if (selectedSchool !== "all") {
                    params.schoolID = selectedSchool;
                }

                const response = await api.get(
                    "/timetable/config",
                    { params }
                );

                const saved = response.data?.data;

                if (cancelled) return;

                setTimetableConfig({
                    workingDays: saved?.workingDays?.length
                        ? saved.workingDays
                        : DEFAULT_CONFIG.workingDays,

                    openingTime:
                        saved?.openingTime ||
                        DEFAULT_CONFIG.openingTime,

                    closingTime:
                        saved?.closingTime ||
                        DEFAULT_CONFIG.closingTime,

                    gridInterval:
                        Number(saved?.gridInterval) ||
                        DEFAULT_CONFIG.gridInterval,

                    breaks: saved?.breaks || [],

                    periodPresets:
                        saved?.periodPresets || []
                });
            } catch (err) {
                console.error(
                    "Unable to load timetable configuration:",
                    err
                );

                if (!cancelled) {
                    setTimetableConfig({
                        ...DEFAULT_CONFIG
                    });
                }
            }
        };

        loadTimetableConfig();

        return () => {
            cancelled = true;
        };
    }, [selectedAcademicYear, selectedSchool]);

    /* -----------------------------------------------------
       LOAD COURSES BELONGING TO SELECTED SCHOOL
    ----------------------------------------------------- */

    useEffect(() => {
        let cancelled = false;

        const loadSchoolCourses = async () => {
            if (selectedSchool === "all") {
                setSchoolCourseIDs(null);
                return;
            }

            setSchoolLoading(true);
            setSchoolCourseIDs([]);

            try {
                const departmentResponse = await api.get(
                    "/department",
                    {
                        params: {
                            schoolID: selectedSchool,
                            limit: 200,
                            offset: 0
                        }
                    }
                );

                const departments =
                    departmentResponse.data?.data || [];

                const courseResponses = await Promise.all(
                    departments.map((department) =>
                        api.get("/course", {
                            params: {
                                departmentID: department.departmentID,
                                limit: 200,
                                offset: 0
                            }
                        })
                    )
                );

                const courseIDs = [
                    ...new Set(
                        courseResponses.flatMap((response) =>
                            (response.data?.data || []).map(
                                (course) => String(course.courseID)
                            )
                        )
                    )
                ];

                if (!cancelled) {
                    setSchoolCourseIDs(courseIDs);
                }
            } catch (err) {
                console.error(
                    "Unable to load courses for selected school:",
                    err
                );

                if (!cancelled) {
                    setSchoolCourseIDs([]);
                }
            } finally {
                if (!cancelled) {
                    setSchoolLoading(false);
                }
            }
        };

        loadSchoolCourses();

        return () => {
            cancelled = true;
        };
    }, [selectedSchool]);

    /* -----------------------------------------------------
       FILTER SESSIONS
    ----------------------------------------------------- */

    const filteredSessions = useMemo(() => {
        const term = search.trim().toLowerCase();

        return sessions.filter((session) => {
            if (
                selectedYear !== "all" &&
                String(session.year) !== selectedYear
            ) {
                return false;
            }

            if (
                selectedSem !== "all" &&
                String(session.sem) !== selectedSem
            ) {
                return false;
            }

            if (
                selectedAcademicYear !== "all" &&
                String(session.academicYear) !== selectedAcademicYear
            ) {
                return false;
            }

            if (
                schoolCourseIDs !== null &&
                !(session.courseIDs || []).some((id) =>
                    schoolCourseIDs.includes(String(id))
                )
            ) {
                return false;
            }

            if (term) {
                const searchable = [
                    session.unitID,
                    session.unitName,
                    session.lecturerName,
                    ...(session.courseNames || [])
                ]
                    .join(" ")
                    .toLowerCase();

                if (!searchable.includes(term)) {
                    return false;
                }
            }

            return true;
        });
    }, [
        sessions,
        selectedYear,
        selectedSem,
        selectedAcademicYear,
        schoolCourseIDs,
        search
    ]);

    /* -----------------------------------------------------
       MODAL ACTIONS
    ----------------------------------------------------- */

    const openCreate = (day, time) => {
        setModalError("");

        const allowedDays = timetableConfig.workingDays || [];

        const selectedDay = allowedDays.includes(day)
            ? day
            : allowedDays[0] || "Monday";

        const start = time || timetableConfig.openingTime;

        const proposedEnd = toMinutes(start) + 60;

        const closing = toMinutes(timetableConfig.closingTime);

        const end = Math.min(proposedEnd, closing);

        setSelectedSession({
            day: selectedDay,
            startTime: start,
            endTime: toTime(end),
            mode: "physical"
        });

        setModalOpen(true);
    };

    const openEdit = (session) => {
        setModalError("");

        setSelectedSession({
            ...session,
            courseIDs: (session.courseIDs || []).map(String)
        });

        setModalOpen(true);
    };

    const closeModal = () => {
        if (saving) return;

        setModalOpen(false);
        setSelectedSession(null);
        setModalError("");
    };

    /* -----------------------------------------------------
       SAVE SESSION
    ----------------------------------------------------- */

    const saveSession = async (form) => {
        setModalError("");

        const validationError =
            validateScheduleAgainstConfig(form, timetableConfig);

        if (validationError) {
            setModalError(validationError);
            return;
        }

        if (!form.courseIDs.length) {
            setModalError(
                "Select at least one course for this session."
            );
            return;
        }

        const replacement = {
            day: form.day,
            startTime: form.startTime,
            endTime: form.endTime,
            mode: form.mode,
            courseIDs: form.courseIDs
        };

        setSaving(true);

        try {
            /*
             * WORKFLOW 1:
             * Create a new offering with its first schedule.
             */
            if (
                !selectedSession?.scheduleID &&
                form.creationMode === "new"
            ) {
                const payload = {
                    unitID: form.unitID,
                    lecturerID: form.lecturerID,
                    academicYear: form.academicYear,
                    year: Number(form.year),
                    sem: Number(form.sem),

                    schedules: [
                        {
                            courseIDs: form.courseIDs,

                            timeSlots: [
                                {
                                    day: form.day,
                                    startTime: form.startTime,
                                    endTime: form.endTime,
                                    mode: form.mode
                                }
                            ]
                        }
                    ]
                };

                await api.post(
                    "/lecturer/offerUnit",
                    payload
                );
            } else {
                /*
                 * WORKFLOW 2:
                 * Add or edit a schedule in an existing offering.
                 */
                const offering = offerings.find(
                    (item) =>
                        String(item.unitOfferingID) ===
                        String(form.unitOfferingID)
                );

                if (!offering) {
                    throw new Error(
                        "The selected unit offering could not be found."
                    );
                }

                const schedules = getSchedulePayload(
                    offering,
                    selectedSession?.scheduleID || null,
                    replacement
                );

                if (!schedules.length) {
                    throw new Error(
                        "At least one schedule is required."
                    );
                }

                await api.put(
                    `/lecturer/${offering.unitOfferingID}`,
                    { schedules }
                );
            }

            setModalOpen(false);
            setSelectedSession(null);

            await loadData();
        } catch (err) {
            setModalError(
                err.response?.data?.message ||
                err.message ||
                "Unable to save this timetable session."
            );
        } finally {
            setSaving(false);
        }
    };

    /* -----------------------------------------------------
       DELETE SESSION
    ----------------------------------------------------- */

    const deleteSession = async () => {
        if (!selectedSession?.scheduleID) return;

        const offering = offerings.find(
            (item) =>
                String(item.unitOfferingID) ===
                String(selectedSession.unitOfferingID)
        );

        if (!offering) {
            setModalError(
                "The unit offering could not be found."
            );
            return;
        }

        const currentSchedules = offering.schedule_tbs || [];

        if (currentSchedules.length <= 1) {
            setModalError(
                "This is the last schedule in this offering. The backend requires at least one schedule per offering."
            );
            return;
        }

        const confirmed = window.confirm(
            "Remove this timetable session? Other sessions in this offering will be preserved."
        );

        if (!confirmed) return;

        setSaving(true);
        setModalError("");

        try {
            const schedules = getSchedulePayload(
                offering,
                selectedSession.scheduleID,
                null,
                true
            );

            await api.put(
                `/lecturer/${offering.unitOfferingID}`,
                { schedules }
            );

            setModalOpen(false);
            setSelectedSession(null);

            await loadData();
        } catch (err) {
            setModalError(
                err.response?.data?.message ||
                "Unable to delete this session."
            );
        } finally {
            setSaving(false);
        }
    };

    /* -----------------------------------------------------
       SUMMARY INFORMATION
    ----------------------------------------------------- */

    const scheduledUnits = new Set(
        filteredSessions.map((session) => session.unitID)
    ).size;

    const assignedLecturers = new Set(
        filteredSessions.map((session) => session.lecturerID)
    ).size;

    /* -----------------------------------------------------
       PAGE
    ----------------------------------------------------- */

    return (
        <div className="timetable-page">
            <div className="tt-page-heading">
                <div>
                    <div className="tt-eyebrow">
                        <CalendarDays size={15} />
                        ACADEMIC MANAGEMENT
                    </div>

                    <h1>Timetable</h1>

                    <p>
                        Manage school-wide and course-specific teaching schedules.
                    </p>
                </div>

                <button
                    className="tt-add-button"
                    onClick={() => {
                        const firstDay =
                            timetableConfig.workingDays?.[0] || "Monday";

                        openCreate(
                            firstDay,
                            timetableConfig.openingTime
                        );
                    }}
                >
                    <Plus size={18} />
                    Add session
                </button>
            </div>

            <div className="tt-summary-grid">
                <div className="tt-summary-card">
                    <span className="tt-summary-icon green">
                        <CalendarDays size={19} />
                    </span>

                    <div>
                        <strong>{filteredSessions.length}</strong>
                        <span>Scheduled sessions</span>
                    </div>
                </div>

                <div className="tt-summary-card">
                    <span className="tt-summary-icon blue">
                        <BookOpen size={19} />
                    </span>

                    <div>
                        <strong>{scheduledUnits}</strong>
                        <span>Units scheduled</span>
                    </div>
                </div>

                <div className="tt-summary-card">
                    <span className="tt-summary-icon purple">
                        <UserRound size={19} />
                    </span>

                    <div>
                        <strong>{assignedLecturers}</strong>
                        <span>Lecturers assigned</span>
                    </div>
                </div>
            </div>

            <div className="tt-toolbar">
                <div className="tt-toolbar-title">
                    <div>
                        <h2>Timetable overview</h2>
                        <p>
                            School-wide blended timetable and individual course schedules.
                        </p>
                    </div>
                </div>

                <div className="tt-filters">
                    <label className="tt-search">
                        <Search size={16} />

                        <input
                            value={search}
                            onChange={(event) =>
                                setSearch(event.target.value)
                            }
                            placeholder="Search unit, course or lecturer..."
                        />
                    </label>

                    <select
                        value={selectedSchool}
                        onChange={(event) =>
                            setSelectedSchool(event.target.value)
                        }
                    >
                        <option value="all">All schools</option>

                        {schools.map((school) => (
                            <option
                                key={school.schoolID}
                                value={school.schoolID}
                            >
                                {school.schoolName}
                            </option>
                        ))}
                    </select>

                    <select
                        value={selectedAcademicYear}
                        onChange={(event) =>
                            setSelectedAcademicYear(event.target.value)
                        }
                    >
                        <option value="all">All academic years</option>

                        {academicYears.map((year) => (
                            <option key={year} value={year}>
                                {year}
                            </option>
                        ))}
                    </select>

                    <select
                        value={selectedYear}
                        onChange={(event) =>
                            setSelectedYear(event.target.value)
                        }
                    >
                        <option value="all">All study years</option>

                        {[1, 2, 3, 4, 5, 6].map((year) => (
                            <option key={year} value={year}>
                                Year {year}
                            </option>
                        ))}
                    </select>

                    <select
                        value={selectedSem}
                        onChange={(event) =>
                            setSelectedSem(event.target.value)
                        }
                    >
                        <option value="all">All semesters</option>

                        {[1, 2, 3].map((sem) => (
                            <option key={sem} value={sem}>
                                Semester {sem}
                            </option>
                        ))}
                    </select>

                    <button
                        className="tt-refresh-button"
                        onClick={loadData}
                        title="Refresh timetable"
                        disabled={loading}
                    >
                        <RefreshCw
                            size={16}
                            className={loading ? "tt-spin" : ""}
                        />
                    </button>
                </div>
            </div>

            <div className="tt-legend">
                <span>
                    <i className="legend-dot mint" />
                    Unit session
                </span>

                <span>
                    <i className="legend-dot blue" />
                    Online session
                </span>

                <span>
                    <i className="legend-dot purple" />
                    Physical session
                </span>
            </div>

            {error && (
                <div className="tt-error-banner">
                    <AlertCircle size={17} />

                    <span>{error}</span>

                    <button onClick={loadData}>
                        Try again
                    </button>
                </div>
            )}

            <div className="tt-calendar-card">
                {loading || schoolLoading ? (
                    <div className="tt-loading">
                        <RefreshCw
                            className="tt-spin"
                            size={24}
                        />

                        <span>
                            Preparing blended timetable...
                        </span>
                    </div>
                ) : (
                    <BlendedTimetable
                        sessions={filteredSessions}
                        config={timetableConfig}
                        onCreate={openCreate}
                        onEdit={openEdit}
                    />
                )}
            </div>

            <div className="tt-config-note">
                <Clock3 size={15} />

                <span>
                    Teaching hours: {timetableConfig.openingTime}
                    {" – "}
                    {timetableConfig.closingTime}
                    {" · "}
                    {timetableConfig.gridInterval}-minute grid
                </span>
            </div>

            <TimetableModal
                open={modalOpen}
                onClose={closeModal}
                onSave={saveSession}
                onDelete={deleteSession}
                offerings={offerings}
                units={units}
                lecturers={lecturers}
                initial={selectedSession}
                saving={saving}
                error={modalError}
                config={timetableConfig}
            />
        </div>
    );
}
