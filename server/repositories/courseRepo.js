const path = require("path");
const crypto = require("crypto");
const { readJson, writeJson } = require("./jsonStore");

const COURSES_PATH = path.join(__dirname, "../data/courses.json");
const ENROLLMENTS_PATH = path.join(__dirname, "../data/enrollments.json");
const LOGS_PATH = path.join(__dirname, "../data/activityLogs.json");
const NEWS_PATH = path.join(__dirname, "../data/news.json");

async function getAllCourses() {
    return readJson(COURSES_PATH, []);
}

async function getCoursesByFaculty(facultyId) {
    const courses = await readJson(COURSES_PATH, []);
    return courses.filter((c) => c.facultyId === facultyId);
}

async function deleteCourse(code, facultyId = null) {
    const courses = await getAllCourses();
    const upper = code.trim().toUpperCase();
    const idx = courses.findIndex(
        (c) => c.code === upper && (!facultyId || c.facultyId === facultyId)
    );
    if (idx === -1) return null;

    const [removed] = courses.splice(idx, 1);
    await writeJson(COURSES_PATH, courses);
    return removed;
}

async function addCourse(courseData) {
    const courses = await readJson(COURSES_PATH, []);
    const code = courseData.code.trim().toUpperCase();
    if (courses.some((c) => c.code === code)) {
        throw new Error(`Subject code ${code} already exists in the university catalog.`);
    }

    const newCourse = {
        code,
        facultyId: courseData.facultyId,
        department: courseData.department || "All",
        name: courseData.name.trim(),
        year: Number(courseData.year),
        semester: Number(courseData.semester),
        credits: Number(courseData.credits),
        minGpa: Number(courseData.minGpa) || 0.0,
        prerequisites: Array.isArray(courseData.prerequisites) ? courseData.prerequisites : [],
        professorId: null,
        professorName: null
    };

    courses.push(newCourse);
    await writeJson(COURSES_PATH, courses);
    return newCourse;
}

async function editCourse(code, facultyId, updates) {
    const courses = await readJson(COURSES_PATH, []);
    const idx = courses.findIndex(
        (c) => c.code === code.toUpperCase() && c.facultyId === facultyId
    );
    if (idx === -1) return null;

    courses[idx] = {
        ...courses[idx],
        name: updates.name !== undefined ? updates.name.trim() : courses[idx].name,
        department: updates.department !== undefined ? updates.department : courses[idx].department,
        credits: updates.credits !== undefined ? Number(updates.credits) : courses[idx].credits,
        year: updates.year !== undefined ? Number(updates.year) : courses[idx].year,
        semester: updates.semester !== undefined ? Number(updates.semester) : courses[idx].semester,
        minGpa: updates.minGpa !== undefined ? Number(updates.minGpa) : courses[idx].minGpa,
        prerequisites: Array.isArray(updates.prerequisites)
            ? updates.prerequisites
            : courses[idx].prerequisites
    };

    await writeJson(COURSES_PATH, courses);
    return courses[idx];
}

async function assignProfessorToCourse(code, professor) {
    const courses = await readJson(COURSES_PATH, []);
    const idx = courses.findIndex((c) => c.code === code.toUpperCase());
    if (idx === -1) throw new Error("Subject not found.");

    const course = courses[idx];
    if (course.facultyId !== professor.facultyId) {
        throw new Error("You can only select subjects offered within your own PSU faculty.");
    }
    if (course.professorId && course.professorId !== professor.id) {
        throw new Error(`Subject ${course.code} is already locked by Prof. ${course.professorName}.`);
    }

    course.professorId = professor.id;
    course.professorName = professor.name;
    await writeJson(COURSES_PATH, courses);
    return course;
}

async function unassignProfessorFromCourse(code, user) {
    const courses = await readJson(COURSES_PATH, []);
    const idx = courses.findIndex((c) => c.code === code.toUpperCase());
    if (idx === -1) throw new Error("Subject not found.");

    const course = courses[idx];
    if (user.role === "faculty_principal" && course.facultyId !== user.facultyId) {
        throw new Error("You can only manage subjects inside your assigned faculty.");
    }
    if (user.role === "professor" && course.professorId !== user.id) {
        throw new Error("You can only release subjects assigned to you.");
    }

    course.professorId = null;
    course.professorName = null;
    await writeJson(COURSES_PATH, courses);
    return course;
}

async function getAllEnrollments() {
    return readJson(ENROLLMENTS_PATH, []);
}

async function getStudentEnrollment(studentId) {
    const all = await readJson(ENROLLMENTS_PATH, []);
    return all.find((e) => e.studentId === studentId) || { studentId, selectedCourses: [] };
}

async function saveStudentEnrollment(studentId, selectedCourses) {
    const all = await readJson(ENROLLMENTS_PATH, []);
    const idx = all.findIndex((e) => e.studentId === studentId);
    const entry = {
        studentId,
        selectedCourses,
        updatedAt: new Date().toISOString()
    };

    if (idx === -1) all.push(entry);
    else all[idx] = entry;

    await writeJson(ENROLLMENTS_PATH, all);
    return entry;
}

async function appendActivityLog({ facultyId, actorName, actorEmail, actorRole, action, details }) {
    const logs = await readJson(LOGS_PATH, []);
    logs.unshift({
        id: crypto.randomUUID(),
        facultyId: facultyId || "university",
        actorName,
        actorEmail,
        actorRole,
        action,
        details,
        timestamp: new Date().toISOString()
    });
    if (logs.length > 400) logs.length = 400;
    await writeJson(LOGS_PATH, logs);
}

async function getAllActivityLogs() {
    return readJson(LOGS_PATH, []);
}

async function getActivityLogsByFaculty(facultyId) {
    const logs = await readJson(LOGS_PATH, []);
    return logs.filter((l) => l.facultyId === facultyId);
}

async function getAllNews() {
    return readJson(NEWS_PATH, []);
}

async function addNewsItem({ tag, title, summary }) {
    const news = await readJson(NEWS_PATH, []);
    const item = {
        id: crypto.randomUUID(),
        tag: tag.trim() || "University Bulletin",
        date: new Date().toISOString().slice(0, 10),
        title: title.trim(),
        summary: summary.trim()
    };
    news.unshift(item);
    await writeJson(NEWS_PATH, news);
    return item;
}

module.exports = {
    getAllCourses,
    getCoursesByFaculty,
    deleteCourse,
    addCourse,
    editCourse,
    assignProfessorToCourse,
    unassignProfessorFromCourse,
    getAllEnrollments,
    getStudentEnrollment,
    saveStudentEnrollment,
    appendActivityLog,
    getAllActivityLogs,
    getActivityLogsByFaculty,
    getAllNews,
    addNewsItem
};