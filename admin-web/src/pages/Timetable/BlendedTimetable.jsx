import { useMemo, useState } from "react";
import { CalendarDays, Plus, Clock3 } from "lucide-react";
import "./BlendedTimetable.css";

const DAYS = [
    "Monday", "Tuesday", "Wednesday", "Thursday",
    "Friday", "Saturday", "Sunday"
];

const DEFAULT_CONFIG = {
    workingDays: DAYS.slice(0, 5),
    openingTime: "07:00",
    closingTime: "18:00",
    gridInterval: 30,
    breaks: []
};

const minutes = (value) => {
    const [h, m] = String(value || "00:00").split(":").map(Number);
    return h * 60 + m;
};

const timeString = (value) =>
    `${String(Math.floor(value / 60)).padStart(2, "0")}:${String(value % 60).padStart(2, "0")}`;

const displayTime = (value) => {
    const [h, m] = String(value).split(":").map(Number);
    return `${h % 12 || 12}:${String(m).padStart(2, "0")} ${h >= 12 ? "PM" : "AM"}`;
};

const colorFor = (value) => {
    const colors = ["mint", "blue", "orange", "purple", "teal", "pink", "indigo"];
    let hash = 0;

    for (const char of String(value || "")) {
        hash = char.charCodeAt(0) + ((hash << 5) - hash);
    }

    return colors[Math.abs(hash) % colors.length];
};

export default function BlendedTimetable({
    sessions = [],
    config,
    onCreate,
    onEdit
}) {
    const settings = { ...DEFAULT_CONFIG, ...(config || {}) };

    const [view, setView] = useState("school");
    const [selectedCourse, setSelectedCourse] = useState("all");
    const [selectedYear, setSelectedYear] = useState("all");

    const columns = useMemo(() => {
        const map = new Map();

        sessions.forEach((session) => {
            (session.courses || []).forEach((course) => {
                const key = `${course.courseID}::${session.year}`;

                if (!map.has(key)) {
                    map.set(key, {
                        key,
                        courseID: String(course.courseID),
                        courseName: course.courseName,
                        year: Number(session.year)
                    });
                }
            });
        });

        return [...map.values()].sort((a, b) =>
            a.courseName.localeCompare(b.courseName) || a.year - b.year
        );
    }, [sessions]);

    const courseOptions = useMemo(() => {
        const map = new Map();

        columns.forEach((column) => {
            map.set(column.courseID, {
                courseID: column.courseID,
                courseName: column.courseName
            });
        });

        return [...map.values()].sort((a, b) =>
            a.courseName.localeCompare(b.courseName)
        );
    }, [columns]);

    const years = useMemo(() => [
        ...new Set(
            columns
                .filter((column) =>
                    selectedCourse === "all" ||
                    column.courseID === selectedCourse
                )
                .map((column) => column.year)
        )
    ].sort((a, b) => a - b), [columns, selectedCourse]);

    const visibleColumns = columns.filter((column) => {
        if (
            view === "course" &&
            selectedCourse !== "all" &&
            column.courseID !== selectedCourse
        ) return false;

        if (
            view === "course" &&
            selectedYear !== "all" &&
            String(column.year) !== selectedYear
        ) return false;

        return true;
    });

    const visibleDays = (settings.workingDays || DAYS.slice(0, 5))
        .filter((day) => DAYS.includes(day));

    const opening = minutes(settings.openingTime);
    const closing = minutes(settings.closingTime);
    const interval = [15, 30, 60].includes(Number(settings.gridInterval))
        ? Number(settings.gridInterval)
        : 30;

    const timeSlots = [];

    for (let value = opening; value < closing; value += interval) {
        timeSlots.push(timeString(value));
    }

    const sessionsByColumnAndDay = useMemo(() => {
        const map = new Map();

        sessions.forEach((session) => {
            (session.courses || []).forEach((course) => {
                const key = `${session.day}::${course.courseID}::${session.year}`;

                if (!map.has(key)) map.set(key, []);
                map.get(key).push(session);
            });
        });

        return map;
    }, [sessions]);

    const getBreak = (start, end) =>
        (settings.breaks || []).find((item) =>
            minutes(item.startTime) < end &&
            minutes(item.endTime) > start
        );

    const renderDay = (day) => {
        const gridItems = [];

        // Time labels and clickable empty cells.
        timeSlots.forEach((time, rowIndex) => {
            const start = minutes(time);
            const end = start + interval;
            const breakItem = getBreak(start, end);
            const gridRow = rowIndex + 2;

            gridItems.push(
                <div
                    className={`bt-time-label ${breakItem ? "is-break" : ""}`}
                    key={`${day}-time-${time}`}
                    style={{ gridColumn: 1, gridRow }}
                >
                    {rowIndex === 0 || start % 60 === 0
                        ? displayTime(time)
                        : ""}
                </div>
            );

            visibleColumns.forEach((column, columnIndex) => {
                const key = `${day}::${column.courseID}::${column.year}`;
                const list = sessionsByColumnAndDay.get(key) || [];

                const occupied = list.some((session) =>
                    minutes(session.startTime) < end &&
                    minutes(session.endTime) > start
                );

                if (occupied) return;

                gridItems.push(
                    <button
                        type="button"
                        key={`${day}-${column.key}-${time}`}
                        className={`bt-empty-cell ${breakItem ? "is-break" : ""}`}
                        style={{
                            gridColumn: columnIndex + 2,
                            gridRow
                        }}
                        onClick={() => onCreate(day, time)}
                        aria-label={`Add session on ${day} at ${time}`}
                    >
                        {breakItem
                            ? <span>{breakItem.label}</span>
                            : <Plus size={11} />}
                    </button>
                );
            });
        });

        // Lesson cards are positioned over the time grid.
        visibleColumns.forEach((column, columnIndex) => {
            const key = `${day}::${column.courseID}::${column.year}`;
            const list = sessionsByColumnAndDay.get(key) || [];

            list.forEach((session) => {
                const start = minutes(session.startTime);
                const end = minutes(session.endTime);

                if (start < opening || end > closing || end <= start) return;

                const startRow = Math.floor((start - opening) / interval) + 2;
                const span = Math.max(1, Math.ceil((end - start) / interval));

                gridItems.push(
                    <button
                        type="button"
                        key={`${day}-${column.key}-${session.scheduleID}`}
                        className={`bt-session ${colorFor(session.unitID)}`}
                        style={{
                            gridColumn: columnIndex + 2,
                            gridRow: `${startRow} / span ${span}`
                        }}
                        onClick={() => onEdit(session)}
                        title={`${session.unitName} · ${session.startTime}–${session.endTime}`}
                    >
                        <strong>{session.unitID}</strong>
                        <span>{session.unitName}</span>
                        <small>{session.lecturerName || "Lecturer not assigned"}</small>
                        <small>
                            {displayTime(session.startTime)} – {displayTime(session.endTime)}
                        </small>
                        <small>{session.mode === "online" ? "Online" : "Physical"}</small>
                    </button>
                );
            });
        });

        return (
            <section className="bt-day-section" key={day}>
                <div className="bt-day-title">
                    <CalendarDays size={15} />
                    <strong>{day}</strong>
                </div>

                <div className="bt-scroll">
                    <div
                        className="bt-grid"
                        style={{
                            gridTemplateColumns: `76px repeat(${visibleColumns.length}, minmax(190px, 1fr))`,
                            gridTemplateRows: `38px repeat(${timeSlots.length}, 38px)`
                        }}
                    >
                        <div className="bt-corner" style={{ gridColumn: 1, gridRow: 1 }}>
                            TIME
                        </div>

                        {visibleColumns.map((column, index) => (
                            <div
                                className="bt-course-heading"
                                key={column.key}
                                style={{ gridColumn: index + 2, gridRow: 1 }}
                            >
                                <strong>{column.courseName}</strong>
                                <span>{column.courseID} · Year {column.year}</span>
                            </div>
                        ))}

                        {gridItems}
                    </div>
                </div>
            </section>
        );
    };

    return (
        <div className="bt-container">
            <div className="bt-view-toolbar">
                <div>
                    <h3>Blended timetable</h3>
                    <p>View all courses together or focus on a specific course and year.</p>
                </div>

                <div className="bt-view-switch">
                    <button
                        type="button"
                        className={view === "school" ? "active" : ""}
                        onClick={() => setView("school")}
                    >
                        School-wide
                    </button>
                    <button
                        type="button"
                        className={view === "course" ? "active" : ""}
                        onClick={() => setView("course")}
                    >
                        Course timetable
                    </button>
                </div>
            </div>

            {view === "course" && (
                <div className="bt-course-filters">
                    <select
                        value={selectedCourse}
                        onChange={(event) => {
                            setSelectedCourse(event.target.value);
                            setSelectedYear("all");
                        }}
                    >
                        <option value="all">All courses</option>
                        {courseOptions.map((course) => (
                            <option key={course.courseID} value={course.courseID}>
                                {course.courseName}
                            </option>
                        ))}
                    </select>

                    <div className="bt-year-chips">
                        <button
                            type="button"
                            className={selectedYear === "all" ? "active" : ""}
                            onClick={() => setSelectedYear("all")}
                        >
                            All years
                        </button>

                        {years.map((year) => (
                            <button
                                type="button"
                                key={year}
                                className={String(selectedYear) === String(year) ? "active" : ""}
                                onClick={() => setSelectedYear(String(year))}
                            >
                                Year {year}
                            </button>
                        ))}
                    </div>
                </div>
            )}

            {!visibleColumns.length ? (
                <div className="bt-empty">
                    <CalendarDays size={25} />
                    <strong>No course timetable data</strong>
                    <span>No scheduled sessions match this selection.</span>
                </div>
            ) : (
                visibleDays.map(renderDay)
            )}

            <div className="bt-footnote">
                <Clock3 size={14} />
                Grid uses {interval}-minute intervals; lessons retain their actual saved durations.
            </div>
        </div>
    );
}
