import { useCallback, useEffect, useMemo, useState } from "react";
import {
    BookOpen,
    BookMarked,
    Plus,
    Search,
    RefreshCw,
    Pencil,
    Trash2,
    X,
    Save,
    Layers3,
    GraduationCap,
    ChevronDown,
    AlertCircle,
    CheckCircle2
} from "lucide-react";

import api from "../../services/api";
import "./CourseCurriculum.css";

const semesters = [
    { value: 1, label: "Semester 1" },
    { value: 2, label: "Semester 2" },
    { value: 3, label: "Semester 3" }
];

const getErrorMessage = (error, fallback) =>
    error.response?.data?.message ||
    error.response?.data?.error ||
    fallback;

const getUnitDetails = (entry) => {
    const unit =
        entry.Unit ||
        entry.units_tb ||
        entry.unit ||
        {};

    return {
        unitID: entry.unitID || unit.unitID || "",
        unitName: unit.unitName || entry.unitName || "Unnamed unit",
        unitDescription: unit.unitDescription || ""
    };
};

function CourseCurriculum() {
    const [courses, setCourses] = useState([]);
    const [units, setUnits] = useState([]);
    const [selectedCourse, setSelectedCourse] = useState("");
    const [curriculum, setCurriculum] = useState([]);

    const [loading, setLoading] = useState(true);
    const [curriculumLoading, setCurriculumLoading] = useState(false);
    const [saving, setSaving] = useState(false);

    const [search, setSearch] = useState("");
    const [yearFilter, setYearFilter] = useState("all");

    const [formOpen, setFormOpen] = useState(false);
    const [editingEntry, setEditingEntry] = useState(null);

    const [form, setForm] = useState({
        unitID: "",
        year: "1",
        sem: "1"
    });

    const [batchRows, setBatchRows] = useState([
        { unitID: "", year: "1", sem: "1" }
    ]);

    const [error, setError] = useState("");
    const [notice, setNotice] = useState("");

    const selectedCourseData = useMemo(
        () => courses.find(
            (course) => String(course.courseID) === String(selectedCourse)
        ),
        [courses, selectedCourse]
    );

    const loadOptions = useCallback(async () => {
        try {
            setLoading(true);
            setError("");

            const [courseResponse, unitResponse] = await Promise.all([
                api.get("/course", { params: { limit: 500 } }),
                api.get("/unit", { params: { limit: 500 } })
            ]);

            setCourses(courseResponse.data.data || []);
            setUnits(unitResponse.data.data || []);
        } catch (err) {
            setError(
                getErrorMessage(
                    err,
                    "Could not load courses and units. Please refresh."
                )
            );
        } finally {
            setLoading(false);
        }
    }, []);

    const loadCurriculum = useCallback(async () => {
        if (!selectedCourse) {
            setCurriculum([]);
            return;
        }

        try {
            setCurriculumLoading(true);
            setError("");

            const response = await api.get(
                `/admin/course/${encodeURIComponent(selectedCourse)}`
            );

            setCurriculum(response.data.curriculum || []);
        } catch (err) {
            setCurriculum([]);
            setError(
                getErrorMessage(
                    err,
                    "Could not load this course curriculum."
                )
            );
        } finally {
            setCurriculumLoading(false);
        }
    }, [selectedCourse]);

    useEffect(() => {
        loadOptions();
    }, [loadOptions]);

    useEffect(() => {
        loadCurriculum();
    }, [loadCurriculum]);

    const resetForm = () => {
        setForm({
            unitID: "",
            year: "1",
            sem: "1"
        });

        setBatchRows([
            { unitID: "", year: "1", sem: "1" }
        ]);

        setEditingEntry(null);
        setFormOpen(false);
    };

    const openCreateForm = () => {
        setError("");
        setNotice("");
        setEditingEntry(null);

        setForm({
            unitID: "",
            year: "1",
            sem: "1"
        });

        setBatchRows([
            { unitID: "", year: "1", sem: "1" }
        ]);

        setFormOpen(true);
    };

    const openEditForm = (entry) => {
        setError("");
        setNotice("");
        setEditingEntry(entry);

        setForm({
            unitID: String(entry.unitID || ""),
            year: String(entry.year || 1),
            sem: String(entry.sem || 1)
        });

        setFormOpen(true);
    };

    const updateBatchRow = (index, key, value) => {
        setBatchRows((previous) =>
            previous.map((row, rowIndex) =>
                rowIndex === index
                    ? { ...row, [key]: value }
                    : row
            )
        );
    };

    const addBatchRow = () => {
        setBatchRows((previous) => [
            ...previous,
            { unitID: "", year: "1", sem: "1" }
        ]);
    };

    const removeBatchRow = (index) => {
        setBatchRows((previous) =>
            previous.length === 1
                ? previous
                : previous.filter((_, rowIndex) => rowIndex !== index)
        );
    };

    const saveCurriculum = async (event) => {
        event.preventDefault();

        setError("");
        setNotice("");

        if (!selectedCourse) {
            setError("Select a course first.");
            return;
        }

        try {
            setSaving(true);

            if (editingEntry) {
                if (!form.unitID) {
                    setError("Select a unit.");
                    return;
                }

                const response = await api.put(
                    `/admin/entry/${encodeURIComponent(
                        editingEntry.courseUnitID
                    )}`,
                    {
                        unitID: form.unitID,
                        year: Number(form.year),
                        sem: Number(form.sem)
                    }
                );

                setNotice(
                    response.data.message ||
                    "Curriculum entry updated successfully."
                );
            } else {
                const validRows = batchRows.filter(
                    (row) => row.unitID
                );

                if (!validRows.length) {
                    setError("Select at least one unit.");
                    return;
                }

                const duplicateIDs = validRows
                    .map((row) => row.unitID)
                    .filter(
                        (id, index, array) =>
                            array.indexOf(id) !== index
                    );

                if (duplicateIDs.length) {
                    setError(
                        "A unit appears more than once in this submission. Remove the duplicate."
                    );
                    return;
                }

                const payload = {
                    courseID: selectedCourse,
                    units: validRows.map((row) => {
                        const selectedUnit = units.find(
                            (unit) =>
                                String(unit.unitID) === String(row.unitID)
                        );

                        return {
                            unitID: row.unitID,
                            unitName: selectedUnit?.unitName || "",
                            year: Number(row.year),
                            sem: Number(row.sem)
                        };
                    })
                };

                const response = await api.post(
                    "/admin/unitsRegistration",
                    payload
                );

                setNotice(
                    response.data.message ||
                    "Course curriculum saved successfully."
                );
            }

            resetForm();
            await loadCurriculum();
        } catch (err) {
            setError(
                getErrorMessage(
                    err,
                    "Could not save the curriculum. Check the selected units."
                )
            );
        } finally {
            setSaving(false);
        }
    };

    const deleteEntry = async (entry) => {
        const details = getUnitDetails(entry);

        const confirmed = window.confirm(
            `Remove ${details.unitName} (${details.unitID}) from this course curriculum?`
        );

        if (!confirmed) return;

        setError("");
        setNotice("");

        try {
            const response = await api.delete(
                `/admin/entry/${encodeURIComponent(entry.courseUnitID)}`
            );

            setNotice(
                response.data.message ||
                "Curriculum entry deleted successfully."
            );

            await loadCurriculum();
        } catch (err) {
            setError(
                getErrorMessage(
                    err,
                    "Could not delete this curriculum entry."
                )
            );
        }
    };

    const registeredUnitIDs = useMemo(
        () => new Set(curriculum.map((entry) => String(entry.unitID))),
        [curriculum]
    );

    const availableUnits = useMemo(
        () => units.filter(
            (unit) =>
                editingEntry ||
                !registeredUnitIDs.has(String(unit.unitID))
        ),
        [units, registeredUnitIDs, editingEntry]
    );

    const years = useMemo(
        () => [...new Set(
            curriculum.map((entry) => Number(entry.year))
        )].sort((a, b) => a - b),
        [curriculum]
    );

    const filteredCurriculum = useMemo(() => {
        const term = search.trim().toLowerCase();

        return curriculum.filter((entry) => {
            const details = getUnitDetails(entry);

            const matchesSearch =
                !term ||
                details.unitID.toLowerCase().includes(term) ||
                details.unitName.toLowerCase().includes(term);

            const matchesYear =
                yearFilter === "all" ||
                String(entry.year) === yearFilter;

            return matchesSearch && matchesYear;
        });
    }, [curriculum, search, yearFilter]);

    const groupedCurriculum = useMemo(() => {
        const grouped = {};

        filteredCurriculum.forEach((entry) => {
            const year = Number(entry.year);
            const sem = Number(entry.sem);

            if (!grouped[year]) grouped[year] = {};
            if (!grouped[year][sem]) grouped[year][sem] = [];

            grouped[year][sem].push(entry);
        });

        return Object.keys(grouped)
            .map(Number)
            .sort((a, b) => a - b)
            .map((year) => ({
                year,
                semesters: Object.keys(grouped[year])
                    .map(Number)
                    .sort((a, b) => a - b)
                    .map((sem) => ({
                        sem,
                        units: grouped[year][sem]
                    }))
            }));
    }, [filteredCurriculum]);

    const getSemesterLabel = (sem) =>
        semesters.find((item) => item.value === Number(sem))?.label ||
        `Semester ${sem}`;

    return (
        <div className="curriculum-page">
            <section className="curriculum-heading">
                <div>
                    <span className="curriculum-eyebrow">
                        ACADEMIC MANAGEMENT
                    </span>

                    <h1>Course Curriculum</h1>

                    <p>
                        Organise course units by study year and semester.
                    </p>
                </div>

                <button
                    type="button"
                    className="curriculum-refresh"
                    onClick={() => {
                        loadOptions();
                        loadCurriculum();
                    }}
                    disabled={loading || curriculumLoading}
                    aria-label="Refresh curriculum"
                >
                    <RefreshCw size={17} />
                    Refresh
                </button>
            </section>

            {error && (
                <div className="curriculum-alert curriculum-error">
                    <AlertCircle size={18} />
                    <span>{error}</span>
                    <button
                        type="button"
                        onClick={() => setError("")}
                        aria-label="Dismiss error"
                    >
                        <X size={17} />
                    </button>
                </div>
            )}

            {notice && (
                <div className="curriculum-alert curriculum-success">
                    <CheckCircle2 size={18} />
                    <span>{notice}</span>
                    <button
                        type="button"
                        onClick={() => setNotice("")}
                        aria-label="Dismiss message"
                    >
                        <X size={17} />
                    </button>
                </div>
            )}

            <section className="curriculum-overview">
                <div className="curriculum-course-selector">
                    <div className="curriculum-selector-icon">
                        <GraduationCap size={23} />
                    </div>

                    <div className="curriculum-selector-content">
                        <label htmlFor="curriculum-course">
                            Select course
                        </label>

                        <div className="curriculum-select-wrap">
                            <select
                                id="curriculum-course"
                                value={selectedCourse}
                                onChange={(event) => {
                                    setSelectedCourse(event.target.value);
                                    setSearch("");
                                    setYearFilter("all");
                                    resetForm();
                                    setError("");
                                    setNotice("");
                                }}
                                disabled={loading}
                            >
                                <option value="">
                                    {loading
                                        ? "Loading courses..."
                                        : "Choose a course"}
                                </option>

                                {courses.map((course) => (
                                    <option
                                        key={course.courseID}
                                        value={course.courseID}
                                    >
                                        {course.courseID} — {course.courseName}
                                    </option>
                                ))}
                            </select>

                            <ChevronDown size={17} />
                        </div>
                    </div>
                </div>

                <div className="curriculum-stat">
                    <div className="curriculum-stat-icon">
                        <BookMarked size={20} />
                    </div>
                    <div>
                        <strong>{curriculum.length}</strong>
                        <span>Registered units</span>
                    </div>
                </div>

                <div className="curriculum-stat">
                    <div className="curriculum-stat-icon">
                        <Layers3 size={20} />
                    </div>
                    <div>
                        <strong>{years.length}</strong>
                        <span>Study years</span>
                    </div>
                </div>
            </section>

            {!selectedCourse ? (
                <section className="curriculum-empty-state">
                    <div className="curriculum-empty-icon">
                        <BookOpen size={34} />
                    </div>
                    <h2>Select a course to begin</h2>
                    <p>
                        Choose a course above to view and manage its curriculum.
                    </p>
                </section>
            ) : (
                <>
                    <section className="curriculum-course-banner">
                        <div className="curriculum-course-mark">
                            <GraduationCap size={25} />
                        </div>

                        <div>
                            <span>SELECTED COURSE</span>
                            <h2>
                                {selectedCourseData?.courseName ||
                                    selectedCourse}
                            </h2>
                            <p>{selectedCourse}</p>
                        </div>

                        <button
                            type="button"
                            className="curriculum-add-button"
                            onClick={openCreateForm}
                        >
                            <Plus size={18} />
                            Add units
                        </button>
                    </section>

                    {formOpen && (
                        <section className="curriculum-form-card">
                            <div className="curriculum-form-heading">
                                <div>
                                    <span>
                                        {editingEntry
                                            ? "UPDATE CURRICULUM"
                                            : "NEW REGISTRATION"}
                                    </span>
                                    <h2>
                                        {editingEntry
                                            ? "Edit curriculum entry"
                                            : "Register units to course"}
                                    </h2>
                                    <p>
                                        Select existing units and assign their
                                        study year and semester.
                                    </p>
                                </div>

                                <button
                                    type="button"
                                    onClick={resetForm}
                                    aria-label="Close form"
                                >
                                    <X size={20} />
                                </button>
                            </div>

                            <form onSubmit={saveCurriculum}>
                                {editingEntry ? (
                                    <div className="curriculum-form-grid">
                                        <label className="curriculum-field">
                                            <span>Academic unit</span>
                                            <select
                                                value={form.unitID}
                                                onChange={(event) =>
                                                    setForm((previous) => ({
                                                        ...previous,
                                                        unitID: event.target.value
                                                    }))
                                                }
                                                required
                                            >
                                                <option value="">
                                                    Select unit
                                                </option>
                                                {units.map((unit) => (
                                                    <option
                                                        key={unit.unitID}
                                                        value={unit.unitID}
                                                    >
                                                        {unit.unitID} — {unit.unitName}
                                                    </option>
                                                ))}
                                            </select>
                                        </label>

                                        <label className="curriculum-field">
                                            <span>Study year</span>
                                            <input
                                                type="number"
                                                min="1"
                                                value={form.year}
                                                onChange={(event) =>
                                                    setForm((previous) => ({
                                                        ...previous,
                                                        year: event.target.value
                                                    }))
                                                }
                                                required
                                            />
                                        </label>

                                        <label className="curriculum-field">
                                            <span>Semester</span>
                                            <select
                                                value={form.sem}
                                                onChange={(event) =>
                                                    setForm((previous) => ({
                                                        ...previous,
                                                        sem: event.target.value
                                                    }))
                                                }
                                                required
                                            >
                                                {semesters.map((semester) => (
                                                    <option
                                                        key={semester.value}
                                                        value={semester.value}
                                                    >
                                                        {semester.label}
                                                    </option>
                                                ))}
                                            </select>
                                        </label>
                                    </div>
                                ) : (
                                    <div className="curriculum-batch">
                                        {batchRows.map((row, index) => (
                                            <div
                                                className="curriculum-batch-row"
                                                key={index}
                                            >
                                                <div className="curriculum-row-number">
                                                    {String(index + 1).padStart(2, "0")}
                                                </div>

                                                <label className="curriculum-field curriculum-unit-field">
                                                    <span>Academic unit</span>
                                                    <select
                                                        value={row.unitID}
                                                        onChange={(event) =>
                                                            updateBatchRow(
                                                                index,
                                                                "unitID",
                                                                event.target.value
                                                            )
                                                        }
                                                        required
                                                    >
                                                        <option value="">
                                                            Select existing unit
                                                        </option>

                                                        {availableUnits.map((unit) => (
                                                            <option
                                                                key={unit.unitID}
                                                                value={unit.unitID}
                                                            >
                                                                {unit.unitID} — {unit.unitName}
                                                            </option>
                                                        ))}
                                                    </select>
                                                </label>

                                                <label className="curriculum-field">
                                                    <span>Study year</span>
                                                    <input
                                                        type="number"
                                                        min="1"
                                                        value={row.year}
                                                        onChange={(event) =>
                                                            updateBatchRow(
                                                                index,
                                                                "year",
                                                                event.target.value
                                                            )
                                                        }
                                                        required
                                                    />
                                                </label>

                                                <label className="curriculum-field">
                                                    <span>Semester</span>
                                                    <select
                                                        value={row.sem}
                                                        onChange={(event) =>
                                                            updateBatchRow(
                                                                index,
                                                                "sem",
                                                                event.target.value
                                                            )
                                                        }
                                                        required
                                                    >
                                                        {semesters.map((semester) => (
                                                            <option
                                                                key={semester.value}
                                                                value={semester.value}
                                                            >
                                                                {semester.label}
                                                            </option>
                                                        ))}
                                                    </select>
                                                </label>

                                                <button
                                                    type="button"
                                                    className="curriculum-remove-row"
                                                    onClick={() =>
                                                        removeBatchRow(index)
                                                    }
                                                    disabled={batchRows.length === 1}
                                                    aria-label={`Remove row ${index + 1}`}
                                                >
                                                    <Trash2 size={17} />
                                                </button>
                                            </div>
                                        ))}

                                        <button
                                            type="button"
                                            className="curriculum-add-row"
                                            onClick={addBatchRow}
                                        >
                                            <Plus size={16} />
                                            Add another unit
                                        </button>

                                        {availableUnits.length === 0 && (
                                            <p className="curriculum-no-units">
                                                All available units are already
                                                registered in this course.
                                            </p>
                                        )}
                                    </div>
                                )}

                                <div className="curriculum-form-actions">
                                    <button
                                        type="button"
                                        className="curriculum-cancel-button"
                                        onClick={resetForm}
                                        disabled={saving}
                                    >
                                        Cancel
                                    </button>

                                    <button
                                        type="submit"
                                        className="curriculum-save-button"
                                        disabled={saving}
                                    >
                                        <Save size={17} />
                                        {saving
                                            ? "Saving..."
                                            : editingEntry
                                                ? "Update entry"
                                                : "Save curriculum"}
                                    </button>
                                </div>
                            </form>
                        </section>
                    )}

                    <section className="curriculum-list-card">
                        <div className="curriculum-list-heading">
                            <div>
                                <h2>Curriculum structure</h2>
                                <p>
                                    Units arranged by study year and semester.
                                </p>
                            </div>

                            <span className="curriculum-count">
                                {curriculum.length} units
                            </span>
                        </div>

                        <div className="curriculum-tools">
                            <div className="curriculum-search">
                                <Search size={17} />
                                <input
                                    type="search"
                                    placeholder="Search unit code or name..."
                                    value={search}
                                    onChange={(event) =>
                                        setSearch(event.target.value)
                                    }
                                />
                                {search && (
                                    <button
                                        type="button"
                                        onClick={() => setSearch("")}
                                        aria-label="Clear search"
                                    >
                                        <X size={15} />
                                    </button>
                                )}
                            </div>

                            <label className="curriculum-year-filter">
                                <span>Study year</span>
                                <select
                                    value={yearFilter}
                                    onChange={(event) =>
                                        setYearFilter(event.target.value)
                                    }
                                >
                                    <option value="all">All years</option>
                                    {years.map((year) => (
                                        <option key={year} value={year}>
                                            Year {year}
                                        </option>
                                    ))}
                                </select>
                            </label>
                        </div>

                        {curriculumLoading ? (
                            <div className="curriculum-loading">
                                <RefreshCw size={20} />
                                Loading course curriculum...
                            </div>
                        ) : curriculum.length === 0 ? (
                            <div className="curriculum-empty-list">
                                <BookMarked size={30} />
                                <strong>No units registered yet</strong>
                                <p>
                                    Add existing units to build this course's
                                    curriculum.
                                </p>
                                {!formOpen && (
                                    <button
                                        type="button"
                                        onClick={openCreateForm}
                                    >
                                        <Plus size={16} />
                                        Add first unit
                                    </button>
                                )}
                            </div>
                        ) : filteredCurriculum.length === 0 ? (
                            <div className="curriculum-empty-list">
                                <Search size={27} />
                                <strong>No matching units</strong>
                                <p>Try a different search or year filter.</p>
                            </div>
                        ) : (
                            <div className="curriculum-years">
                                {groupedCurriculum.map((yearGroup) => (
                                    <section
                                        className="curriculum-year-section"
                                        key={yearGroup.year}
                                    >
                                        <div className="curriculum-year-heading">
                                            <div className="curriculum-year-badge">
                                                Y{yearGroup.year}
                                            </div>
                                            <div>
                                                <h3>
                                                    Year {yearGroup.year}
                                                </h3>
                                                <p>
                                                    {yearGroup.semesters.reduce(
                                                        (total, semester) =>
                                                            total + semester.units.length,
                                                        0
                                                    )}{" "}
                                                    registered units
                                                </p>
                                            </div>
                                        </div>

                                        <div className="curriculum-semesters">
                                            {yearGroup.semesters.map(
                                                (semesterGroup) => (
                                                    <section
                                                        className="curriculum-semester"
                                                        key={semesterGroup.sem}
                                                    >
                                                        <div className="curriculum-semester-heading">
                                                            <h4>
                                                                {getSemesterLabel(
                                                                    semesterGroup.sem
                                                                )}
                                                            </h4>
                                                            <span>
                                                                {semesterGroup.units.length} units
                                                            </span>
                                                        </div>

                                                        <div className="curriculum-unit-list">
                                                            {semesterGroup.units.map(
                                                                (entry) => {
                                                                    const details =
                                                                        getUnitDetails(entry);

                                                                    return (
                                                                        <article
                                                                            className="curriculum-unit-card"
                                                                            key={entry.courseUnitID}
                                                                        >
                                                                            <div className="curriculum-unit-icon">
                                                                                <BookOpen size={19} />
                                                                            </div>

                                                                            <div className="curriculum-unit-details">
                                                                                <strong>
                                                                                    {details.unitName}
                                                                                </strong>
                                                                                <span>
                                                                                    {details.unitID}
                                                                                </span>
                                                                                {details.unitDescription && (
                                                                                    <p>
                                                                                        {details.unitDescription}
                                                                                    </p>
                                                                                )}
                                                                            </div>

                                                                            <div className="curriculum-unit-actions">
                                                                                <button
                                                                                    type="button"
                                                                                    onClick={() =>
                                                                                        openEditForm(entry)
                                                                                    }
                                                                                    aria-label={`Edit ${details.unitName}`}
                                                                                    title="Edit entry"
                                                                                >
                                                                                    <Pencil size={16} />
                                                                                </button>
                                                                                <button
                                                                                    type="button"
                                                                                    onClick={() =>
                                                                                        deleteEntry(entry)
                                                                                    }
                                                                                    aria-label={`Delete ${details.unitName}`}
                                                                                    title="Remove entry"
                                                                                >
                                                                                    <Trash2 size={16} />
                                                                                </button>
                                                                            </div>
                                                                        </article>
                                                                    );
                                                                }
                                                            )}
                                                        </div>
                                                    </section>
                                                )
                                            )}
                                        </div>
                                    </section>
                                ))}
                            </div>
                        )}
                    </section>
                </>
            )}
        </div>
    );
}

export default CourseCurriculum;
