const courseRepo = require("../repositories/courseRepo");
const studentRepo = require("../repositories/studentRepo");

async function syncFacultyStudentsAfterCourseChange(facultyId, updatedCourse, deletedCode = null) {
    const users = await studentRepo.getUsersByFaculty(facultyId);
    const students = users.filter((u) => u.role === "student");

    for (const stu of students) {
        let changed = false;
        let nextPastGrades = [...(stu.pastGrades || [])];
        const enrollment = await courseRepo.getStudentEnrollment(stu.id);
        let nextSelected = [...(enrollment.selectedCourses || [])];
        let enrollmentChanged = false;

        if (deletedCode) {
            const filteredGrades = nextPastGrades.filter((g) => g.code !== deletedCode);
            if (filteredGrades.length !== nextPastGrades.length) {
                nextPastGrades = filteredGrades;
                changed = true;
            }
            const filteredSel = nextSelected.filter((c) => c !== deletedCode);
            if (filteredSel.length !== nextSelected.length) {
                nextSelected = filteredSel;
                enrollmentChanged = true;
            }
        } else if (updatedCourse) {
            nextPastGrades = nextPastGrades.map((g) => {
                if (g.code === updatedCourse.code) {
                    changed = true;
                    return {
                        ...g,
                        name: updatedCourse.name,
                        year: Number(updatedCourse.year),
                        semester: Number(updatedCourse.semester),
                        credits: Number(updatedCourse.credits)
                    };
                }
                return g;
            });

            if (
                nextSelected.includes(updatedCourse.code) &&
                (Number(updatedCourse.year) !== Number(stu.level) ||
                    Number(updatedCourse.semester) !== Number(stu.currentSemester || 1))
            ) {
                nextSelected = nextSelected.filter((c) => c !== updatedCourse.code);
                enrollmentChanged = true;
            }
        }

        if (changed) {
            await studentRepo.updateStudent(stu.id, { pastGrades: nextPastGrades });
        }
        if (enrollmentChanged) {
            await courseRepo.saveStudentEnrollment(stu.id, nextSelected);
        }
    }
}

async function getCourseCatalog(req, res) {
    const user = await studentRepo.findById(req.user.id);

    if (user.role === "university_principal") {
        const courses = await courseRepo.getAllCourses();
        return res.json({ role: user.role, courses });
    }

    const courses = await courseRepo.getCoursesByFaculty(user.facultyId);

    if (user.role === "professor" || user.role === "faculty_principal") {
        return res.json({
            role: user.role,
            userId: user.id,
            facultyId: user.facultyId,
            courses
        });
    }

    const enrollment = await courseRepo.getStudentEnrollment(user.id);
    const passed = new Set(user.passedCourses || []);
    const gpa = Number(user.gpa || 0);
    const studentYear = Number(user.level || 1);
    const activeSem = Number(user.currentSemester || 1);

    const relevantCourses = courses
        .filter(
            (c) =>
                Number(c.year) === studentYear &&
                Number(c.semester) === activeSem &&
                (c.department === "All" || c.department === user.department)
        )
        .map((course) => {
            const alreadyPassed = passed.has(course.code);
            const missingPrereqs = course.prerequisites.filter((p) => !passed.has(p));
            const meetsGpa = gpa >= course.minGpa;
            const eligible = !alreadyPassed && missingPrereqs.length === 0 && meetsGpa;

            let reason = "Eligible";
            if (alreadyPassed) reason = "Already Passed";
            else if (missingPrereqs.length) reason = `Missing Prereq: ${missingPrereqs.join(", ")}`;
            else if (!meetsGpa) reason = `Requires GPA ${course.minGpa.toFixed(2)}`;

            return {
                ...course,
                alreadyPassed,
                eligible,
                reason,
                selected: enrollment.selectedCourses.includes(course.code)
            };
        });

    res.json({
        role: "student",
        facultyId: user.facultyId,
        facultyName: user.facultyName,
        department: user.department,
        year: studentYear,
        semester: activeSem,
        gpa,
        earnedCredits: user.earnedCredits || 0,
        pastGrades: user.pastGrades || [],
        passedCourses: [...passed],
        selectedCourses: enrollment.selectedCourses,
        courses: relevantCourses
    });
}

async function registerSemesterCourses(req, res) {
    const { selectedCourses } = req.body;
    if (!Array.isArray(selectedCourses)) {
        return res.status(400).json({ error: "selectedCourses must be an array." });
    }

    const student = await studentRepo.findById(req.user.id);
    const courses = await courseRepo.getCoursesByFaculty(student.facultyId);
    const passed = new Set(student.passedCourses || []);
    const gpa = Number(student.gpa || 0);

    let totalCredits = 0;
    for (const code of selectedCourses) {
        const course = courses.find((c) => c.code === code);
        if (!course) return res.status(400).json({ error: `Subject ${code} is not in ${student.facultyName}.` });
        if (Number(course.year) !== Number(student.level) || Number(course.semester) !== Number(student.currentSemester)) {
            return res.status(400).json({
                error: `${code} is not scheduled for Year ${student.level}, Semester ${student.currentSemester}.`
            });
        }
        if (passed.has(code)) {
            return res.status(400).json({ error: `${code} is already completed.` });
        }
        const missing = course.prerequisites.filter((p) => !passed.has(p));
        if (missing.length > 0) {
            return res.status(400).json({ error: `${code} requires passing ${missing.join(", ")} first.` });
        }
        if (gpa < course.minGpa) {
            return res.status(400).json({ error: `${code} requires minimum GPA ${course.minGpa.toFixed(2)}.` });
        }
        totalCredits += Number(course.credits);
    }

    if (totalCredits > 18) {
        return res.status(400).json({ error: "Semester load cannot exceed 18 credit hours." });
    }

    const saved = await courseRepo.saveStudentEnrollment(student.id, selectedCourses);
    await courseRepo.appendActivityLog({
        facultyId: student.facultyId,
        actorName: student.name,
        actorEmail: student.email,
        actorRole: student.role,
        action: "SEMESTER_REGISTERED",
        details: `Registered ${selectedCourses.length} subjects (${totalCredits} Cr): ${selectedCourses.join(", ") || "None"}`
    });

    res.json({ message: "Semester subject registration confirmed.", enrollment: saved, totalCredits });
}

async function claimSubjectProfessor(req, res) {
    try {
        const prof = await studentRepo.findById(req.user.id);
        const updatedCourse = await courseRepo.assignProfessorToCourse(req.params.code, prof);

        await courseRepo.appendActivityLog({
            facultyId: prof.facultyId,
            actorName: prof.name,
            actorEmail: prof.email,
            actorRole: prof.role,
            action: "SUBJECT_CLAIMED",
            details: `Prof. ${prof.name} claimed teaching assignment for ${updatedCourse.code} - ${updatedCourse.name}`
        });

        res.json(updatedCourse);
    } catch (err) {
        res.status(400).json({ error: err.message });
    }
}

async function releaseSubjectProfessor(req, res) {
    try {
        const user = await studentRepo.findById(req.user.id);
        const updatedCourse = await courseRepo.unassignProfessorFromCourse(req.params.code, user);

        await courseRepo.appendActivityLog({
            facultyId: updatedCourse.facultyId,
            actorName: user.name,
            actorEmail: user.email,
            actorRole: user.role,
            action: "SUBJECT_RELEASED",
            details: `${user.name} released teaching assignment for ${updatedCourse.code} - ${updatedCourse.name}`
        });

        res.json(updatedCourse);
    } catch (err) {
        res.status(400).json({ error: err.message });
    }
}

async function createSubjectDean(req, res) {
    try {
        const facultyId = req.user.facultyId;
        const { code, name, department, year, semester, credits, minGpa, prerequisites } = req.body;
        if (!code || !name || !year || !semester || !credits) {
            return res.status(400).json({ error: "Code, name, year, semester, and credits are required." });
        }
        const created = await courseRepo.addCourse({
            facultyId,
            department,
            code,
            name,
            year,
            semester,
            credits,
            minGpa,
            prerequisites
        });

        const dean = await studentRepo.findById(req.user.id);
        await courseRepo.appendActivityLog({
            facultyId,
            actorName: dean.name,
            actorEmail: dean.email,
            actorRole: dean.role,
            action: "SUBJECT_CREATED",
            details: `Added ${created.code} (${created.name}, ${created.credits} Cr) to Year ${created.year} Sem ${created.semester}`
        });

        res.status(201).json(created);
    } catch (err) {
        res.status(400).json({ error: err.message });
    }
}

async function updateSubjectDean(req, res) {
    const facultyId = req.user.facultyId;
    const updated = await courseRepo.editCourse(req.params.code, facultyId, req.body);
    if (!updated) return res.status(404).json({ error: "Subject not found in your faculty." });

    await syncFacultyStudentsAfterCourseChange(facultyId, updated, null);

    const dean = await studentRepo.findById(req.user.id);
    await courseRepo.appendActivityLog({
        facultyId,
        actorName: dean.name,
        actorEmail: dean.email,
        actorRole: dean.role,
        action: "SUBJECT_EDITED",
        details: `Edited ${updated.code}: "${updated.name}" (${updated.credits} Cr, Year ${updated.year} Sem ${updated.semester})`
    });

    res.json(updated);
}

async function deleteSubjectDean(req, res) {
    const facultyId = req.user.facultyId;
    const code = req.params.code.trim().toUpperCase();
    const removed = await courseRepo.deleteCourse(code, facultyId);
    if (!removed) return res.status(404).json({ error: `Subject ${code} not found in your faculty.` });

    await syncFacultyStudentsAfterCourseChange(facultyId, null, code);

    const dean = await studentRepo.findById(req.user.id);
    await courseRepo.appendActivityLog({
        facultyId,
        actorName: dean.name,
        actorEmail: dean.email,
        actorRole: dean.role,
        action: "SUBJECT_DELETED",
        details: `Deleted subject ${code} (${removed.name}) and synced student transcripts`
    });

    res.json({ message: `Deleted ${code} and recalculated affected student GPAs.` });
}

async function getFacultyLogsDean(req, res) {
    const logs = await courseRepo.getActivityLogsByFaculty(req.user.facultyId);
    res.json(logs);
}

async function publishUniversityNews(req, res) {
    const { tag, title, summary } = req.body;
    if (!title || !summary) {
        return res.status(400).json({ error: "News title and summary are required." });
    }
    const item = await courseRepo.addNewsItem({ tag: tag || "University Bulletin", title, summary });

    const pres = await studentRepo.findById(req.user.id);
    await courseRepo.appendActivityLog({
        facultyId: "university",
        actorName: pres.name,
        actorEmail: pres.email,
        actorRole: pres.role,
        action: "NEWS_PUBLISHED",
        details: `Published university bulletin: "${item.title}"`
    });

    res.status(201).json(item);
}

module.exports = {
    getCourseCatalog,
    registerSemesterCourses,
    claimSubjectProfessor,
    releaseSubjectProfessor,
    createSubjectDean,
    updateSubjectDean,
    deleteSubjectDean,
    getFacultyLogsDean,
    publishUniversityNews
};