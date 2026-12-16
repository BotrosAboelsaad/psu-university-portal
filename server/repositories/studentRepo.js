const path = require("path");
const crypto = require("crypto");
const { readJson, writeJson } = require("./jsonStore");
const faculties = require("../data/faculties.json");
const coursesCatalog = require("../data/courses.json");

const FILE_PATH = path.join(__dirname, "../data/students.json");

const GRADE_POINTS = {
    "A+": 4.0, "A": 4.0, "A-": 3.7,
    "B+": 3.3, "B": 3.0, "B-": 2.7,
    "C+": 2.3, "C": 2.0, "C-": 1.7,
    "D+": 1.3, "D": 1.0, "F": 0.0
};

function computeAcademicSummary(pastGrades = []) {
    let totalPoints = 0;
    let attemptedCredits = 0;
    let earnedCredits = 0;
    const passedCourses = [];

    for (const item of pastGrades) {
        const credits = Number(item.credits) || 3;
        const pts = GRADE_POINTS[item.grade] ?? 0;
        attemptedCredits += credits;
        totalPoints += pts * credits;
        if (item.grade !== "F") {
            earnedCredits += credits;
            passedCourses.push(item.code);
        }
    }

    const gpa = attemptedCredits > 0 ? Number((totalPoints / attemptedCredits).toFixed(2)) : 0.0;
    return { gpa, earnedCredits, attemptedCredits, passedCourses };
}

async function getAllUsers() {
    return readJson(FILE_PATH, []);
}

async function getUsersByFaculty(facultyId) {
    const users = await readJson(FILE_PATH, []);
    return users.filter((u) => u.facultyId === facultyId);
}

async function findByEmail(email) {
    const users = await readJson(FILE_PATH, []);
    return users.find((u) => u.email.toLowerCase() === email.toLowerCase()) || null;
}

async function findById(id) {
    const users = await readJson(FILE_PATH, []);
    return users.find((u) => u.id === id) || null;
}

async function createPredefinedAccount({ name, email, passwordHash, role, facultyId, facultyName, department }) {
    const users = await readJson(FILE_PATH, []);
    const account = {
        id: crypto.randomUUID(),
        name,
        email: email.toLowerCase(),
        passwordHash,
        role, // "university_principal" | "faculty_principal"
        facultyId,
        facultyName,
        department,
        level: null,
        currentSemester: null,
        assignedLevel: null,
        avatarUrl: null,
        pastGrades: [],
        gpa: null,
        earnedCredits: null,
        passedCourses: [],
        bio: `Official ${facultyName} Administration Account.`,
        socialLinks: { linkedin: "", github: "", behance: "", portfolio: "" },
        active: true,
        createdAt: new Date().toISOString()
    };
    users.push(account);
    await writeJson(FILE_PATH, users);
    return account;
}

async function createStudent({
    name,
    email,
    passwordHash,
    role = "student",
    facultyId,
    department,
    level = 1,
    assignedLevel = 1
}) {
    const users = await readJson(FILE_PATH, []);
    const faculty = faculties.find((f) => f.id === facultyId);
    if (!faculty) throw new Error("Selected PSU Faculty does not exist.");

    const parsedLevel = Math.min(Math.max(Number(level) || 1, 1), faculty.years);

    const starterGrades = [];
    if (role === "student" && parsedLevel >= 2) {
        const priorCourses = coursesCatalog.filter(
            (c) => c.facultyId === facultyId && Number(c.year) < parsedLevel
        );
        priorCourses.forEach((c, index) => {
            starterGrades.push({
                code: c.code,
                name: c.name,
                year: c.year,
                semester: c.semester,
                credits: c.credits,
                grade: index % 2 === 0 ? "B+" : "A-"
            });
        });
    }

    const summary = computeAcademicSummary(starterGrades);

    const newUser = {
        id: crypto.randomUUID(),
        name,
        email: email.toLowerCase(),
        passwordHash,
        role, // "student" | "professor"
        facultyId: faculty.id,
        facultyName: faculty.name,
        department: department || faculty.departments[0],
        level: role === "student" ? parsedLevel : null,
        currentSemester: role === "student" ? 1 : null,
        assignedLevel: role === "professor" ? Math.min(Number(assignedLevel) || 1, faculty.years) : null,
        avatarUrl: null,
        pastGrades: role === "student" ? starterGrades : [],
        gpa: role === "student" ? summary.gpa : null,
        earnedCredits: role === "student" ? summary.earnedCredits : null,
        passedCourses: role === "student" ? summary.passedCourses : [],
        bio: "",
        socialLinks: { linkedin: "", github: "", behance: "", portfolio: "" },
        active: true,
        createdAt: new Date().toISOString()
    };

    users.push(newUser);
    await writeJson(FILE_PATH, users);
    return newUser;
}

async function updateStudent(id, updates) {
    const users = await readJson(FILE_PATH, []);
    const idx = users.findIndex((u) => u.id === id);
    if (idx === -1) return null;

    const merged = {
        ...users[idx],
        ...updates,
        id: users[idx].id,
        email: users[idx].email,
        passwordHash: users[idx].passwordHash
    };

    if (merged.role === "student" && Array.isArray(merged.pastGrades)) {
        const summary = computeAcademicSummary(merged.pastGrades);
        merged.gpa = summary.gpa;
        merged.earnedCredits = summary.earnedCredits;
        merged.passedCourses = summary.passedCourses;
    }

    users[idx] = merged;
    await writeJson(FILE_PATH, users);
    return users[idx];
}

module.exports = {
    GRADE_POINTS,
    computeAcademicSummary,
    getAllUsers,
    getUsersByFaculty,
    findByEmail,
    findById,
    createPredefinedAccount,
    createStudent,
    updateStudent
};