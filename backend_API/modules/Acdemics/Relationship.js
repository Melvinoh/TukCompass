
import { User } from "../Users.js";

import { Faculty } from "./Faculty.js";
import { School } from "./schools.js";
import { Course } from "./course.js";
import { Class } from "./class.js";
import { Department } from "./department.js";
import { Student } from "./students.js";
import { Lecturer } from "./lecturers.js";
import { Unit } from "./units.js";
import { CourseUnit } from "./courseUnit.js";
import { LecturerUnits } from "./lecturerUnits.js";
import { UnitOffering } from "./unitOffering.js";
import { UnitContent } from "./unitContent.js";
import { UnitOfferingContent } from "./unitOfferingContent.js";
import { UnitEnrollment } from "./unitEnrollment.js";
import { Schedule } from "./schedule.js";
import { ScheduleCourse } from "./scheduleCourse.js";
import { CourseRegistrationSequence } from "./courseRegistrationSequence.js";

// COURSE REGISTRATION SEQUENCE
Course.hasOne(CourseRegistrationSequence, {
    foreignKey: "courseID",
    onDelete: "RESTRICT",
    onUpdate: "CASCADE"
});

CourseRegistrationSequence.belongsTo(Course, {
    foreignKey: "courseID",
    onDelete: "RESTRICT",
    onUpdate: "CASCADE"
});

// FACULTY, SCHOOL, DEPARTMENT AND COURSE
Faculty.hasMany(School, {
    foreignKey: "facultyID",
    onDelete: "CASCADE",
    hooks: true
});

School.belongsTo(Faculty, {
    foreignKey: "facultyID"
});

School.hasMany(Department, {
    foreignKey: "schoolID",
    onDelete: "CASCADE",
    hooks: true
});

Department.belongsTo(School, {
    foreignKey: "schoolID"
});

Department.hasMany(Course, {
    foreignKey: "departmentID",
    onDelete: "CASCADE",
    hooks: true
});

Course.belongsTo(Department, {
    foreignKey: "departmentID"
});

School.hasMany(Course, {
    foreignKey: "schoolID",
    onDelete: "RESTRICT",
    onUpdate: "CASCADE"
});

Course.belongsTo(School, {
    foreignKey: "schoolID"
});

School.hasMany(Lecturer, {
    foreignKey: "schoolID",
    onDelete: "RESTRICT",
    onUpdate: "CASCADE"
});

Lecturer.belongsTo(School, {
    foreignKey: "schoolID"
});

// COURSE CLASSES
Course.hasMany(Class, {
    foreignKey: "courseID",
    onDelete: "CASCADE",
    hooks: true
});

Class.belongsTo(Course, {
    foreignKey: "courseID"
});

Student.belongsTo(Class, {
    foreignKey: "classID"
});

Class.hasMany(Student, {
    foreignKey: "classID"
});

Student.belongsTo(Course, {
    foreignKey: "courseID"
});

Course.hasMany(Student, {
    foreignKey: "courseID"
});

// USER LEADERSHIP RELATIONSHIPS
Class.belongsTo(User, {
    foreignKey: "classRep"
});

Department.belongsTo(User, {
    foreignKey: "departmentHeadID"
});

School.belongsTo(User, {
    foreignKey: "schoolHeadID"
});

Faculty.belongsTo(User, {
    foreignKey: "deanID"
});

// STUDENTS AND LECTURERS
Lecturer.belongsTo(User, {
    foreignKey: "lecturerID"
});

User.hasOne(Lecturer, {
    foreignKey: "lecturerID"
});

Student.belongsTo(User, {
    foreignKey: "studentID"
});

User.hasMany(Student, {
    foreignKey: "studentID"
});

// COURSE CURRICULUM
Unit.belongsToMany(Course, {
    through: CourseUnit,
    foreignKey: "unitID"
});

Course.belongsToMany(Unit, {
    through: CourseUnit,
    foreignKey: "courseID"
});

CourseUnit.belongsTo(Unit, {
    foreignKey: "unitID"
});

Unit.hasMany(CourseUnit, {
    foreignKey: "unitID"
});

CourseUnit.belongsTo(Course, {
    foreignKey: "courseID"
});

Course.hasMany(CourseUnit, {
    foreignKey: "courseID"
});

// UNIT OFFERINGS
UnitOffering.belongsTo(Unit, {
    foreignKey: "unitID"
});

Unit.hasMany(UnitOffering, {
    foreignKey: "unitID"
});

UnitOffering.belongsTo(Lecturer, {
    foreignKey: "lecturerID"
});

Lecturer.hasMany(UnitOffering, {
    foreignKey: "lecturerID"
});

// LECTURER UNITS
Unit.belongsToMany(Lecturer, {
    through: LecturerUnits,
    foreignKey: "unitID"
});

Lecturer.belongsToMany(Unit, {
    through: LecturerUnits,
    foreignKey: "lecturerID"
});

// UNIT ENROLLMENT
UnitOffering.belongsToMany(Student, {
    through: UnitEnrollment,
    foreignKey: "unitOfferingID"
});

Student.belongsToMany(UnitOffering, {
    through: UnitEnrollment,
    foreignKey: "studentID"
});

UnitEnrollment.belongsTo(UnitOffering, {
    foreignKey: "unitOfferingID"
});

UnitOffering.hasMany(UnitEnrollment, {
    foreignKey: "unitOfferingID"
});

// TIMETABLE SCHEDULES
UnitOffering.hasMany(Schedule, {
    foreignKey: "unitOfferingID"
});

Schedule.belongsTo(UnitOffering, {
    foreignKey: "unitOfferingID"
});

// One schedule may be shared by multiple courses.
Schedule.belongsToMany(Course, {
    through: ScheduleCourse,
    foreignKey: "scheduleID"
});

Course.belongsToMany(Schedule, {
    through: ScheduleCourse,
    foreignKey: "courseID"
});

Schedule.hasMany(ScheduleCourse, {
    foreignKey: "scheduleID"
});

ScheduleCourse.belongsTo(Schedule, {
    foreignKey: "scheduleID"
});

ScheduleCourse.belongsTo(Course, {
    foreignKey: "courseID"
});

Course.hasMany(ScheduleCourse, {
    foreignKey: "courseID"
});

// UNIT CONTENT
UnitContent.belongsTo(Unit, {
    foreignKey: "unitID"
});

Unit.hasOne(UnitContent, {
    foreignKey: "unitID"
});

// OFFERING CONTENT
UnitOfferingContent.belongsTo(UnitOffering, {
    foreignKey: "unitOfferingID"
});

UnitOffering.hasMany(UnitOfferingContent, {
    foreignKey: "unitOfferingID"
});

UnitContent.belongsTo(User, {
    foreignKey: "uploadedBy"
});

User.hasMany(UnitContent, {
    foreignKey: "uploadedBy"
});
