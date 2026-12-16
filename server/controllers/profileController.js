const fs = require("fs/promises");
const path = require("path");
const studentRepo = require("../repositories/studentRepo");
const courseRepo = require("../repositories/courseRepo");
const recordRepo = require("../repositories/recordRepo");
const faculties = require("../data/faculties.json");
const { sanitizeUser } = require("./authController");
const { UPLOADS_DIR } = require("../middleware/uploadMiddleware");

function withAvatar(user) {
    return {
        ...sanitizeUser(user),
        avatarUrl: user.avatarUrl || null
    };
}

async function uploadAvatar(req, res) {
    const existing = await studentRepo.findById(req.user.id);
    if (!existing) return res.status(404).json({ error: "User not found." });

    if (existing.avatarUrl) {
        const oldFile = path.join(UPLOADS_DIR, path.basename(existing.avatarUrl));
        await fs.unlink(oldFile).catch(() => { });
    }

    const updated = await studentRepo.updateStudent(req.user.id, {
        avatarUrl: req.uploadedAvatarUrl
    });
    res.json(withAvatar(updated));
}

async function getMyProfile(req, res) {
    const user = await studentRepo.findById(req.user.id);
    if (!user) return res.status(404).json({ error: "User not found." });
    res.json(withAvatar(user));
}

async function updateMyProfile(req, res) {
    const updated = await studentRepo.updateStudent(req.user.id, req.validatedProfile);
    if (!updated) return res.status(404).json({ error: "User not found." });
    res.json(withAvatar(updated));
}

// Faculty Dean: lists users inside their own faculty
async function listUsersByFacultyDean(req, res) {
    const users = await studentRepo.getUsersByFaculty(req.user.facultyId);
    res.json(users.map(withAvatar));
}

// Faculty Dean: updates student academic year, semester, or past grades inside their own faculty
async function upsertStudentGradeDean(req, res) {
    const { code, grade, level, currentSemester } = req.body;
    const target = await studentRepo.findById(req.params.id);
    if (!target || target.role !== "student" || target.facultyId !== req.user.facultyId) {
        return res.status(404).json({ error: "Student account not found in your faculty." });
    }

    const nextLevel = level !== undefined ? Number(level) : Number(target.level);
    const nextSemester =
        currentSemester !== undefined ? Number(currentSemester) : Number(target.currentSemester || 1);

    const updates = {
        level: nextLevel,
        currentSemester: nextSemester
    };

    if (code && grade) {
        const upperCode = code.toUpperCase();
        let nextGrades = [...(target.pastGrades || [])];

        if (grade === "REMOVE") {
            nextGrades = nextGrades.filter((g) => g.code !== upperCode);
            updates.pastGrades = nextGrades;
        } else {
            if (!Object.prototype.hasOwnProperty.call(studentRepo.GRADE_POINTS, grade)) {
                return res.status(400).json({ error: "Invalid letter grade." });
            }
            const allCourses = await courseRepo.getCoursesByFaculty(target.facultyId);
            const courseMeta = allCourses.find((c) => c.code === upperCode);
            if (!courseMeta) {
                return res.status(404).json({ error: `Subject ${upperCode} not found in ${target.facultyName}.` });
            }
            if (Number(courseMeta.year) > nextLevel) {
                return res.status(400).json({
                    error: `Cannot assign Year ${courseMeta.year} subject (${upperCode}) to a Year ${nextLevel} student.`
                });
            }

            const existingIdx = nextGrades.findIndex((g) => g.code === courseMeta.code);
            const gradeEntry = {
                code: courseMeta.code,
                name: courseMeta.name,
                year: courseMeta.year,
                semester: courseMeta.semester,
                credits: courseMeta.credits,
                grade
            };

            if (existingIdx === -1) nextGrades.push(gradeEntry);
            else nextGrades[existingIdx] = gradeEntry;

            updates.pastGrades = nextGrades;

            // Remove from active semester registration if now graded
            const enrollment = await courseRepo.getStudentEnrollment(target.id);
            if (Array.isArray(enrollment.selectedCourses) && enrollment.selectedCourses.includes(upperCode)) {
                await courseRepo.saveStudentEnrollment(
                    target.id,
                    enrollment.selectedCourses.filter((c) => c !== upperCode)
                );
            }
        }
    }

    const updated = await studentRepo.updateStudent(req.params.id, updates);

    const dean = await studentRepo.findById(req.user.id);
    await courseRepo.appendActivityLog({
        facultyId: target.facultyId,
        actorName: dean.name,
        actorEmail: dean.email,
        actorRole: dean.role,
        action: "TRANSCRIPT_UPDATED",
        details: `Updated ${updated.name}'s record (Year ${updated.level}, Sem ${updated.currentSemester}, GPA: ${updated.gpa.toFixed(2)})`
    });

    res.json(withAvatar(updated));
}

// University Principal: Read-Only University-Wide Oversight Dashboard
async function getUniversityOverview(req, res) {
    const [allUsers, allCourses, allLogs] = await Promise.all([
        studentRepo.getAllUsers(),
        courseRepo.getAllCourses(),
        courseRepo.getAllActivityLogs()
    ]);

    const facultyStats = await Promise.all(
        faculties.map(async (fac) => {
            const facUsers = allUsers.filter((u) => u.facultyId === fac.id);
            const students = facUsers.filter((u) => u.role === "student");
            const professors = facUsers.filter((u) => u.role === "professor");
            const courses = allCourses.filter((c) => c.facultyId === fac.id);
            const records = await recordRepo.getRecordsByFaculty(fac.id);
            const avgGpa =
                students.length > 0
                    ? Number(
                        (
                            students.reduce((sum, s) => sum + Number(s.gpa || 0), 0) / students.length
                        ).toFixed(2)
                    )
                    : 0.0;

            return {
                id: fac.id,
                name: fac.name,
                shortName: fac.shortName,
                deanName: fac.deanName,
                deanEmail: fac.deanEmail,
                studentCount: students.length,
                professorCount: professors.length,
                courseCount: courses.length,
                assignedCourseCount: courses.filter((c) => Boolean(c.professorId)).length,
                verifiedAchievements: records.filter((r) => r.status === "approved").length,
                avgGpa
            };
        })
    );

    res.json({
        facultyStats,
        users: allUsers.map(withAvatar),
        courses: allCourses,
        logs: allLogs
    });
}

module.exports = {
    getMyProfile,
    updateMyProfile,
    uploadAvatar,
    listUsersByFacultyDean,
    upsertStudentGradeDean,
    getUniversityOverview
};