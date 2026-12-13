import { useCallback, useEffect, useMemo, useState } from "react";
import {
    CalendarDays,
    ChevronLeft,
    ChevronRight,
    Clock3,
    Plus,
    RefreshCw,
    Search,
    X,
    MapPin,
    UserRound,
    BookOpen,
    Pencil,
    Trash2,
    AlertCircle,
    CheckCircle2
} from "lucide-react";

import api from "../../services/api";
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

const START_HOUR = 7;
const END_HOUR = 19;
const SLOT_MINUTES = 30;
const ROW_HEIGHT = 30;

const COLORS = [
    "mint",
    "blue",
    "purple",
    "orange",
    "pink",
    "teal",
    "indigo"
];

const toMinutes = (time) => {
    if (!time) return 0;
    const [hours, minutes] = String(time).split(":").map(Number);
    return hours * 60 + minutes;
};

const toTime = (minutes) => {
    const hours = Math.floor(minutes / 60);
    const mins = minutes % 60;

    return `${String(hours).padStart(2, "0")}:${String(mins).padStart(2, "0")}`;
};

const formatTime = (time) => {
    if (!time) return "";
    const [hours, minutes] = time.split(":").map(Number);
    const suffix = hours >= 12 ? "PM" : "AM";
    const displayHour = hours % 12 || 12;

    return `${displayHour}:${String(minutes).padStart(2, "0")} ${suffix}`;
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
            map.set(course.courseID, {
                courseID: course.courseID,
                courseName: course.courseName
            });
        });
    });

    return [...map.values()];
};

const getSchedulePayload = (offering, editedScheduleID, replacement, remove = false) => {
    const groups = new Map();

    (offering?.schedule_tbs || []).forEach((schedule) => {
        if (remove && String(schedule.scheduleID) === String(editedScheduleID)) {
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
            String(schedule.scheduleID) === String(editedScheduleID)
        ) {
            Object.assign(slot, replacement);
        }

        groups.get(key).timeSlots.push(slot);
    });

    if (replacement && !editedScheduleID) {
        const courseIDs = [...replacement.courseIDs].map(String).sort();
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

const getSessionColor = (session) => {
    const value = String(session.unitID || session.unitName || "");
    let hash = 0;

    for (let i = 0; i < value.length; i++) {
        hash = value.charCodeAt(i) + ((hash << 5) - hash);
    }

    return COLORS[Math.abs(hash) % COLORS.length];
};

function TimetableModal({
    open,
    onClose,
    onSave,
    onDelete,
    offerings,
    sessions,
    initial,
    saving,
    error
}) {
    const editing = Boolean(initial?.scheduleID);

    const [offeringID, setOfferingID] = useState("");
    const [day, setDay] = useState("Monday");
    const [startTime, setStartTime] = useState("08:00");
    const [endTime, setEndTime] = useState("10:00");
    const [mode, setMode] = useState("physical");
    const [courseIDs, setCourseIDs] = useState([]);

    useEffect(() => {
        if (!open) return;

        const currentOffering = editing
            ? offerings.find(
                (item) =>
                    String(item.unitOfferingID) ===
                    String(initial.unitOfferingID)
            )
            : null;

        setOfferingID(
            initial?.unitOfferingID
                ? String(initial.unitOfferingID)
                : ""
        );

        setDay(initial?.day || "Monday");
        setStartTime(initial?.startTime || "08:00");
        setEndTime(initial?.endTime || "10:00");
        setMode(initial?.mode || "physical");

        if (editing) {
            setCourseIDs((initial?.courseIDs || []).map(String));
        } else {
            setCourseIDs(
                getOfferingCourses(currentOffering).map(
                    (course) => String(course.courseID)
                )
            );
        }
    }, [open, initial, editing, offerings]);

    const selectedOffering = offerings.find(
        (item) =>
            String(item.unitOfferingID) === String(offeringID)
    );

    const availableCourses = getOfferingCourses(selectedOffering);

    useEffect(() => {
        if (!selectedOffering || editing) return;

        setCourseIDs(
            getOfferingCourses(selectedOffering).map(
                (course) => String(course.courseID)
            )
        );
    }, [offeringID, selectedOffering, editing]);

    if (!open) return null;

    const toggleCourse = (id) => {
        setCourseIDs((previous) =>
            previous.includes(String(id))
                ? previous.filter((item) => item !== String(id))
                : [...previous, String(id)]
        );
    };

    const submit = (event) => {
        event.preventDefault();

        onSave({
            unitOfferingID: offeringID,
            day,
            startTime,
            endTime,
            mode,
            courseIDs
        });
    };

    return (
        <div
            className="tt-modal-overlay"
            onMouseDown={(event) => {
                if (event.target === event.currentTarget) onClose();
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
                                    : "Create timetable session"}
                            </h2>

                            <p>
                                {editing
                                    ? "Update this class schedule."
                                    : "Add a class to the weekly timetable."}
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

                <form onSubmit={submit}>
                    <div className="tt-modal-body">
                        {error && (
                            <div className="tt-form-error">
                                <AlertCircle size={17} />
                                <span>{error}</span>
                            </div>
                        )}

                        <div className="tt-field">
                            <label>Unit offering</label>

                            <select
                                value={offeringID}
                                onChange={(event) =>
                                    setOfferingID(event.target.value)
                                }
                                required
                                disabled={editing}
                            >
                                <option value="">
                                    Select an existing unit offering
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
                                            Year {offering.year}, Sem {offering.sem}
                                        </option>
                                    );
                                })}
                            </select>

                            {editing && (
                                <small>
                                    The unit offering cannot be changed from this editor.
                                </small>
                            )}
                        </div>

                        {selectedOffering && (
                            <div className="tt-offering-summary">
                                <div>
                                    <span>Lecturer</span>
                                    <strong>{getLecturerName(selectedOffering)}</strong>
                                </div>

                                <div>
                                    <span>Academic period</span>
                                    <strong>
                                        {selectedOffering.academicYear}
                                        {" · "}Year {selectedOffering.year}
                                        {" · "}Semester {selectedOffering.sem}
                                    </strong>
                                </div>
                            </div>
                        )}

                        <div className="tt-form-grid">
                            <div className="tt-field">
                                <label>Day of week</label>

                                <select
                                    value={day}
                                    onChange={(event) => setDay(event.target.value)}
                                >
                                    {DAYS.map((item) => (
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
                                    onChange={(event) => setMode(event.target.value)}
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
                                    onChange={(event) =>
                                        setEndTime(event.target.value)
                                    }
                                    required
                                />
                            </div>
                        </div>

                        <div className="tt-field">
                            <div className="tt-label-row">
                                <label>Courses attending this session</label>
                                <small>{courseIDs.length} selected</small>
                            </div>

                            {!selectedOffering ? (
                                <div className="tt-course-empty">
                                    Select a unit offering first.
                                </div>
                            ) : availableCourses.length === 0 ? (
                                <div className="tt-course-empty">
                                    No course associations were found for this offering.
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
                                    Course associations are preserved while editing a session.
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
                                    !offeringID ||
                                    !courseIDs.length ||
                                    startTime >= endTime
                                }
                            >
                                {saving ? (
                                    <RefreshCw className="tt-spin" size={16} />
                                ) : (
                                    <CheckCircle2 size={16} />
                                )}

                                {editing ? "Save changes" : "Create session"}
                            </button>
                        </div>
                    </div>
                </form>
            </section>
        </div>
    );
}

export default function Timetable() {
    const [sessions, setSessions] = useState([]);
    const [offerings, setOfferings] = useState([]);
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState("");
    const [modalError, setModalError] = useState("");
    const [modalOpen, setModalOpen] = useState(false);
    const [selectedSession, setSelectedSession] = useState(null);

    const [search, setSearch] = useState("");
    const [selectedYear, setSelectedYear] = useState("all");
    const [selectedSem, setSelectedSem] = useState("all");
    const [selectedAcademicYear, setSelectedAcademicYear] = useState("all");
    const [showWeekend, setShowWeekend] = useState(false);

    const loadData = useCallback(async () => {
        setLoading(true);
        setError("");

        try {
            const [timetableResponse, offeringResponse] = await Promise.all([
                api.get("/timetable/admin"),
                api.get("/lecturer/offerings")
            ]);

            setSessions(timetableResponse.data?.sessions || []);
            setOfferings(offeringResponse.data?.offerings || []);
        } catch (err) {
            setError(
                err.response?.data?.message ||
                "Unable to load the timetable. Please check your connection."
            );
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        loadData();
    }, [loadData]);

    const academicYears = useMemo(
        () => [...new Set(sessions.map((item) => item.academicYear).filter(Boolean))],
        [sessions]
    );

    const filteredSessions = useMemo(() => {
        const term = search.trim().toLowerCase();

        return sessions.filter((session) => {
            if (
                selectedYear !== "all" &&
                String(session.year) !== selectedYear
            ) return false;

            if (
                selectedSem !== "all" &&
                String(session.sem) !== selectedSem
            ) return false;

            if (
                selectedAcademicYear !== "all" &&
                String(session.academicYear) !== selectedAcademicYear
            ) return false;

            if (term) {
                const searchable = [
                    session.unitID,
                    session.unitName,
                    session.lecturerName,
                    ...(session.courseNames || [])
                ].join(" ").toLowerCase();

                if (!searchable.includes(term)) return false;
            }

            return true;
        });
    }, [
        sessions,
        selectedYear,
        selectedSem,
        selectedAcademicYear,
        search
    ]);

    const visibleDays = showWeekend ? DAYS : DAYS.slice(0, 5);

    const openCreate = (day, time) => {
        setModalError("");
        setSelectedSession({
            day,
            startTime: time,
            endTime: toTime(toMinutes(time) + 60),
            mode: "physical"
        });
        setModalOpen(true);
    };

    const openEdit = (session) => {
        setModalError("");
        setSelectedSession({
            ...session,
            courseIDs: session.courseIDs || []
        });
        setModalOpen(true);
    };

    const closeModal = () => {
        if (saving) return;
        setModalOpen(false);
        setSelectedSession(null);
        setModalError("");
    };

    const saveSession = async (form) => {
        setModalError("");

        const offering = offerings.find(
            (item) =>
                String(item.unitOfferingID) === String(form.unitOfferingID)
        );

        if (!offering) {
            setModalError("The selected unit offering could not be found.");
            return;
        }

        if (form.startTime >= form.endTime) {
            setModalError("The end time must be later than the start time.");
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
            let schedules;

            if (selectedSession?.scheduleID) {
                schedules = getSchedulePayload(
                    offering,
                    selectedSession.scheduleID,
                    replacement
                );
            } else {
                schedules = getSchedulePayload(
                    offering,
                    null,
                    replacement
                );
            }

            if (!schedules.length) {
                throw new Error("At least one schedule is required.");
            }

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
                err.message ||
                "Unable to save this timetable session."
            );
        } finally {
            setSaving(false);
        }
    };

    const deleteSession = async () => {
        if (!selectedSession?.scheduleID) return;

        const offering = offerings.find(
            (item) =>
                String(item.unitOfferingID) ===
                String(selectedSession.unitOfferingID)
        );

        if (!offering) {
            setModalError("The unit offering could not be found.");
            return;
        }

        const currentSchedules = offering.schedule_tbs || [];

        if (currentSchedules.length <= 1) {
            setModalError(
                "This is the last schedule in this offering. The backend requires at least one schedule per offering. Delete or replace the entire offering through its management workflow instead."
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

    const getPosition = (session) => {
        const start = toMinutes(session.startTime);
        const end = toMinutes(session.endTime);

        return {
            top: ((start - START_HOUR * 60) / SLOT_MINUTES) * ROW_HEIGHT,
            height: Math.max(
                ROW_HEIGHT,
                ((end - start) / SLOT_MINUTES) * ROW_HEIGHT
            )
        };
    };

    const getDaySessions = (day) =>
        filteredSessions.filter((session) => session.day === day);

    const timeRows = [];

    for (
        let minute = START_HOUR * 60;
        minute < END_HOUR * 60;
        minute += SLOT_MINUTES
    ) {
        timeRows.push(toTime(minute));
    }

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
                        Manage weekly classes, lecturers and teaching sessions.
                    </p>
                </div>

                <button
                    className="tt-add-button"
                    onClick={() => openCreate("Monday", "08:00")}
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
                        <strong>
                            {new Set(filteredSessions.map((item) => item.unitID)).size}
                        </strong>
                        <span>Units scheduled</span>
                    </div>
                </div>

                <div className="tt-summary-card">
                    <span className="tt-summary-icon purple">
                        <UserRound size={19} />
                    </span>
                    <div>
                        <strong>
                            {new Set(filteredSessions.map((item) => item.lecturerID)).size}
                        </strong>
                        <span>Lecturers assigned</span>
                    </div>
                </div>
            </div>

            <div className="tt-toolbar">
                <div className="tt-toolbar-title">
                    <div>
                        <h2>Weekly schedule</h2>
                        <p>Click an empty time cell to add a session.</p>
                    </div>
                </div>

                <div className="tt-filters">
                    <label className="tt-search">
                        <Search size={16} />
                        <input
                            value={search}
                            onChange={(event) => setSearch(event.target.value)}
                            placeholder="Search unit or lecturer..."
                        />
                    </label>

                    <select
                        value={selectedAcademicYear}
                        onChange={(event) =>
                            setSelectedAcademicYear(event.target.value)
                        }
                    >
                        <option value="all">All academic years</option>
                        {academicYears.map((year) => (
                            <option key={year} value={year}>{year}</option>
                        ))}
                    </select>

                    <select
                        value={selectedYear}
                        onChange={(event) => setSelectedYear(event.target.value)}
                    >
                        <option value="all">All study years</option>
                        {[1, 2, 3, 4, 5, 6].map((year) => (
                            <option key={year} value={year}>Year {year}</option>
                        ))}
                    </select>

                    <select
                        value={selectedSem}
                        onChange={(event) => setSelectedSem(event.target.value)}
                    >
                        <option value="all">All semesters</option>
                        {[1, 2, 3].map((sem) => (
                            <option key={sem} value={sem}>Semester {sem}</option>
                        ))}
                    </select>

                    <button
                        className="tt-refresh-button"
                        onClick={loadData}
                        title="Refresh timetable"
                    >
                        <RefreshCw size={16} />
                    </button>
                </div>
            </div>

            <div className="tt-legend">
                <span><i className="legend-dot mint" /> Unit session</span>
                <span><i className="legend-dot blue" /> Online session</span>
                <span><i className="legend-dot purple" /> Physical session</span>

                <label className="tt-weekend-toggle">
                    <input
                        type="checkbox"
                        checked={showWeekend}
                        onChange={(event) => setShowWeekend(event.target.checked)}
                    />
                    Show weekend
                </label>
            </div>

            {error && (
                <div className="tt-error-banner">
                    <AlertCircle size={17} />
                    <span>{error}</span>
                    <button onClick={loadData}>Try again</button>
                </div>
            )}

            <div className="tt-calendar-card">
                {loading ? (
                    <div className="tt-loading">
                        <RefreshCw className="tt-spin" size={24} />
                        <span>Loading timetable...</span>
                    </div>
                ) : (
                    <div className="tt-calendar-layout">
                        <div className="tt-time-column">
                            <div className="tt-time-header">TIME</div>

                            {timeRows.map((time) => {
                                const minute = toMinutes(time);

                                return (
                                    <div
                                        className="tt-time-label"
                                        key={time}
                                        style={{ height: ROW_HEIGHT }}
                                    >
                                        {minute % 60 === 0 ? formatTime(time) : ""}
                                    </div>
                                );
                            })}
                        </div>

                        <div className="tt-days-scroll">
                            <div
                                className="tt-days-grid"
                                style={{
                                    gridTemplateColumns: `repeat(${visibleDays.length}, minmax(112px, 1fr))`
                                }}
                            >
                                {visibleDays.map((day) => (
                                    <div className="tt-day-column" key={day}>
                                        <div className="tt-day-header">
                                            <span>{day.slice(0, 3)}</span>
                                            <small>{day}</small>
                                        </div>

                                        <div className="tt-day-track">
                                            {timeRows.map((time) => (
                                                <button
                                                    key={`${day}-${time}`}
                                                    type="button"
                                                    className="tt-empty-cell"
                                                    style={{ height: ROW_HEIGHT }}
                                                    onClick={() => openCreate(day, time)}
                                                    aria-label={`Add class on ${day} at ${time}`}
                                                >
                                                    <Plus size={12} />
                                                </button>
                                            ))}

                                            {getDaySessions(day).map((session) => {
                                                const position = getPosition(session);
                                                const color = getSessionColor(session);

                                                return (
                                                    <button
                                                        key={session.scheduleID}
                                                        type="button"
                                                        className={`tt-session-card ${color}`}
                                                        style={{
                                                            top: position.top,
                                                            height: position.height
                                                        }}
                                                        onClick={() => openEdit(session)}
                                                        title={`${session.unitName} · ${session.startTime}–${session.endTime}`}
                                                    >
                                                        <strong>
                                                            {session.unitID || session.unitName}
                                                        </strong>

                                                        <span className="tt-session-name">
                                                            {session.unitName}
                                                        </span>

                                                        <small>
                                                            {formatTime(session.startTime)}
                                                            {" – "}
                                                            {formatTime(session.endTime)}
                                                        </small>

                                                        {position.height >= 72 && (
                                                            <small className="tt-session-lecturer">
                                                                {session.lecturerName}
                                                            </small>
                                                        )}
                                                    </button>
                                                );
                                            })}
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </div>
                    </div>
                )}

                {!loading && !error && filteredSessions.length === 0 && (
                    <div className="tt-empty-state">
                        <CalendarDays size={28} />
                        <strong>No sessions found</strong>
                        <span>
                            Try changing your filters or add a new timetable session.
                        </span>
                    </div>
                )}
            </div>

            <div className="tt-bottom-note">
                <Clock3 size={15} />
                Time grid uses 30-minute intervals. Classes are displayed according
                to their actual saved duration.
            </div>

            <TimetableModal
                open={modalOpen}
                onClose={closeModal}
                onSave={saveSession}
                onDelete={deleteSession}
                offerings={offerings}
                sessions={sessions}
                initial={selectedSession}
                saving={saving}
                error={modalError}
            />
        </div>
    );
}
