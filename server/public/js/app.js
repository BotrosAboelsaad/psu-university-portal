import { api } from "./api.js";
import { validateRegistrationClient, validateAttachment, validateUrls } from "./validator.js";
import {
    renderLandingShowcase,
    renderFacultyPreviewDrawer,
    renderProfile,
    renderStudentOfficialReport,
    renderRecords,
    renderReviewQueue,
    renderProfessorSubjectPool,
    renderCourseRegistration,
    renderDeanPanel,
    renderUniversityPrincipalDashboard
} from "./ui.js";

let config = null;
let currentUser = null;
let allRecords = [];
let selectedSkills = new Set();
let previewedFacultyId = null;
let uniOverviewCache = null;

const landingWrapper = document.getElementById("landingWrapper");
const workspaceSection = document.getElementById("workspaceSection");
const publicNav = document.getElementById("publicNav");
const navLinks = document.getElementById("navLinks");

async function init() {
    try {
        config = await api.getConfig();
        populateUniversityLists();
        renderLandingShowcase(config, handleFacultyPreview);
    } catch (err) {
        document.getElementById("authError").textContent = err.message;
    }

    if (api.getToken()) {
        try {
            await loadWorkspace();
        } catch {
            api.setToken(null);
        }
    }
}

function getFacultyById(id) {
    return config?.faculties?.find((f) => f.id === id) || config?.faculties?.[0];
}

function populateUniversityLists() {
    const loginFac = document.getElementById("loginFaculty");
    const regFac = document.getElementById("regFaculty");
    const uniFilter = document.getElementById("uniFacultyFilter");

    // Add Central University option at top of Login selector for University Principal
    loginFac.add(new Option("Port Said University — Central Administration (University Principal)", "university"));

    config.faculties.forEach((f) => {
        loginFac.add(new Option(f.name, f.id));
        regFac.add(new Option(f.name, f.id));
        uniFilter.add(new Option(f.name, f.id));
    });

    syncRegistrationFacultyFields(regFac.value);
    regFac.addEventListener("change", (e) => syncRegistrationFacultyFields(e.target.value));

    const categorySelect = document.getElementById("recordCategory");
    const filterSelect = document.getElementById("categoryFilter");
    const skillsPicker = document.getElementById("skillsPicker");

    config.categories.forEach((cat) => {
        categorySelect.add(new Option(cat, cat));
        filterSelect.add(new Option(cat, cat));
    });

    skillsPicker.innerHTML = config.skills
        .map((skill) => `<span class="skill-chip" data-skill="${skill}">${skill}</span>`)
        .join("");

    skillsPicker.querySelectorAll(".skill-chip").forEach((chip) => {
        chip.addEventListener("click", () => {
            const skill = chip.dataset.skill;
            if (selectedSkills.has(skill)) {
                selectedSkills.delete(skill);
                chip.classList.remove("selected");
            } else if (selectedSkills.size < config.limits.maxSkillsPerRecord) {
                selectedSkills.add(skill);
                chip.classList.add("selected");
            }
        });
    });
}

function syncRegistrationFacultyFields(facultyId) {
    const faculty = getFacultyById(facultyId);
    if (!faculty) return;

    const deptSelect = document.getElementById("regDepartment");
    const lvlSelect = document.getElementById("regLevel");
    const profLvlSelect = document.getElementById("regAssignedLevel");

    deptSelect.innerHTML = "";
    faculty.departments.forEach((d) => deptSelect.add(new Option(d, d)));

    lvlSelect.innerHTML = "";
    profLvlSelect.innerHTML = "";
    for (let y = 1; y <= faculty.years; y++) {
        lvlSelect.add(new Option(`Year ${y}`, y));
        profLvlSelect.add(new Option(`Year ${y} Reviewer`, y));
    }
}

function handleFacultyPreview(facultyId) {
    previewedFacultyId = facultyId;
    const faculty = getFacultyById(facultyId);
    if (!faculty) return;

    const yrFilter = document.getElementById("previewYearFilter");
    yrFilter.innerHTML = `<option value="ALL">All Years</option>`;
    for (let y = 1; y <= faculty.years; y++) {
        yrFilter.add(new Option(`Year ${y}`, y));
    }
    document.getElementById("previewSemFilter").value = "ALL";
    refreshFacultyPreviewDrawer();
    document.getElementById("facultyPreviewBox").scrollIntoView({ behavior: "smooth", block: "nearest" });
}

function refreshFacultyPreviewDrawer() {
    if (!previewedFacultyId) return;
    const faculty = getFacultyById(previewedFacultyId);
    const yr = document.getElementById("previewYearFilter").value;
    const sem = document.getElementById("previewSemFilter").value;

    const filteredCourses = (config.publicCourses || []).filter((c) => {
        if (c.facultyId !== previewedFacultyId) return false;
        if (yr !== "ALL" && Number(c.year) !== Number(yr)) return false;
        if (sem !== "ALL" && Number(c.semester) !== Number(sem)) return false;
        return true;
    });
    renderFacultyPreviewDrawer(faculty, filteredCourses);
}

document.getElementById("previewYearFilter").addEventListener("change", refreshFacultyPreviewDrawer);
document.getElementById("previewSemFilter").addEventListener("change", refreshFacultyPreviewDrawer);
document.getElementById("closePreviewBtn").addEventListener("click", () => {
    document.getElementById("facultyPreviewBox").classList.add("hidden");
});

function applyRoleNavigation(role) {
    document.querySelectorAll(".student-only").forEach((el) => el.classList.toggle("hidden", role !== "student"));
    document.querySelectorAll(".prof-only").forEach((el) => el.classList.toggle("hidden", role !== "professor"));
    document.querySelectorAll(".staff-only").forEach((el) =>
        el.classList.toggle("hidden", role !== "professor" && role !== "faculty_principal")
    );
    document.querySelectorAll(".dean-only").forEach((el) => el.classList.toggle("hidden", role !== "faculty_principal"));
    document.querySelectorAll(".uni-only").forEach((el) => el.classList.toggle("hidden", role !== "university_principal"));
}

function switchView(viewId) {
    document.querySelectorAll(".view-panel").forEach((panel) => panel.classList.add("hidden"));
    document.getElementById(viewId).classList.remove("hidden");

    document.querySelectorAll(".nav-btn").forEach((btn) => {
        btn.classList.toggle("active", btn.dataset.view === viewId);
    });
}

document.querySelectorAll(".nav-btn").forEach((btn) => {
    btn.addEventListener("click", () => switchView(btn.dataset.view));
});

async function loadWorkspace() {
    currentUser = await api.getProfile();

    landingWrapper.classList.add("hidden");
    publicNav.classList.add("hidden");
    workspaceSection.classList.remove("hidden");
    navLinks.classList.remove("hidden");

    applyRoleNavigation(currentUser.role);
    renderProfile(currentUser);
    switchView("profileView");

    if (currentUser.role === "student") {
        const [records, courseData] = await Promise.all([api.getRecords(), api.getCourses()]);
        allRecords = records;
        applyFilterAndRender();
        renderCourseRegistration(courseData, updateCreditCounter);
        renderStudentOfficialReport(currentUser, courseData, allRecords);
    }

    if (currentUser.role === "professor") {
        const [pending, catalog] = await Promise.all([api.getPendingRecords(), api.getCourses()]);
        renderReviewQueue(pending, handleProfessorDecision);
        renderProfessorSubjectPool(
            catalog.courses,
            currentUser.id,
            handleClaimSubject,
            handleReleaseSubject
        );
    }

    if (currentUser.role === "faculty_principal") {
        await refreshDeanWorkspace();
    }

    if (currentUser.role === "university_principal") {
        uniOverviewCache = await api.getUniversityOverview();
        renderUniversityPrincipalDashboard(uniOverviewCache, "ALL");
    }
}

async function refreshDeanWorkspace() {
    const facultyObj = getFacultyById(currentUser.facultyId);
    const [pending, catalog, users, logs] = await Promise.all([
        api.getPendingRecords(),
        api.getCourses(),
        api.getUsersDean(),
        api.getFacultyLogsDean()
    ]);
    renderReviewQueue(pending, handleProfessorDecision);
    renderDeanPanel(facultyObj, catalog.courses, users, logs, {
        onStartEditSubject: startEditSubjectDean,
        onUnassignProfessor: handleReleaseSubject,
        onUpdateStudentAcademic: handleDeanTranscriptUpdate
    });
}

// Auth Tab & Role Toggle
document.getElementById("showLoginTab").addEventListener("click", (e) => {
    e.target.classList.add("active");
    document.getElementById("showRegisterTab").classList.remove("active");
    document.getElementById("loginForm").classList.remove("hidden");
    document.getElementById("registerForm").classList.add("hidden");
    document.getElementById("authError").textContent = "";
});

document.getElementById("showRegisterTab").addEventListener("click", (e) => {
    e.target.classList.add("active");
    document.getElementById("showLoginTab").classList.remove("active");
    document.getElementById("registerForm").classList.remove("hidden");
    document.getElementById("loginForm").classList.add("hidden");
    document.getElementById("authError").textContent = "";
});

document.getElementById("regRole").addEventListener("change", (e) => {
    const role = e.target.value;
    document.getElementById("studentLevelGroup").classList.toggle("hidden", role !== "student");
    document.getElementById("profLevelGroup").classList.toggle("hidden", role !== "professor");
});

document.getElementById("loginForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    try {
        const selectedFacultyId = document.getElementById("loginFaculty").value;
        const res = await api.login({
            facultyId: selectedFacultyId,
            email: document.getElementById("loginEmail").value,
            password: document.getElementById("loginPassword").value
        });
        api.setToken(res.token);
        await loadWorkspace();
    } catch (err) {
        document.getElementById("authError").textContent = err.message;
    }
});

document.getElementById("registerForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    const payload = {
        role: document.getElementById("regRole").value,
        facultyId: document.getElementById("regFaculty").value,
        department: document.getElementById("regDepartment").value,
        name: document.getElementById("regName").value,
        email: document.getElementById("regEmail").value,
        level: document.getElementById("regLevel").value,
        assignedLevel: document.getElementById("regAssignedLevel").value,
        password: document.getElementById("regPassword").value
    };

    const clientErr = validateRegistrationClient(payload);
    if (clientErr) {
        document.getElementById("authError").textContent = clientErr;
        return;
    }

    try {
        const res = await api.register(payload);
        api.setToken(res.token);
        await loadWorkspace();
    } catch (err) {
        document.getElementById("authError").textContent = err.message;
    }
});

document.getElementById("logoutBtn").addEventListener("click", () => {
    api.setToken(null);
    location.reload();
});

// Profile Editing
const profileForm = document.getElementById("profileForm");
document.getElementById("editProfileBtn").addEventListener("click", () => {
    document.getElementById("editName").value = currentUser.name;
    document.getElementById("editBio").value = currentUser.bio || "";
    document.getElementById("editLinkedin").value = currentUser.socialLinks?.linkedin || "";
    document.getElementById("editGithub").value = currentUser.socialLinks?.github || "";
    document.getElementById("editBehance").value = currentUser.socialLinks?.behance || "";
    document.getElementById("editPortfolio").value = currentUser.socialLinks?.portfolio || "";

    const deptWrap = document.getElementById("editDeptWrapper");
    const lvlWrap = document.getElementById("editLevelWrapper");

    if (currentUser.role === "student" || currentUser.role === "professor") {
        const faculty = getFacultyById(currentUser.facultyId);
        deptWrap.classList.remove("hidden");
        const deptSel = document.getElementById("editDepartment");
        deptSel.innerHTML = "";
        faculty.departments.forEach((d) => deptSel.add(new Option(d, d)));
        deptSel.value = currentUser.department;

        if (currentUser.role === "student") {
            lvlWrap.classList.remove("hidden");
            const editLvl = document.getElementById("editLevel");
            editLvl.innerHTML = "";
            for (let y = 1; y <= faculty.years; y++) editLvl.add(new Option(`Year ${y}`, y));
            editLvl.value = currentUser.level;
        } else {
            lvlWrap.classList.add("hidden");
        }
    } else {
        deptWrap.classList.add("hidden");
        lvlWrap.classList.add("hidden");
    }

    profileForm.classList.remove("hidden");
});

document.getElementById("cancelProfileBtn").addEventListener("click", () => profileForm.classList.add("hidden"));

profileForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    const payload = {
        name: document.getElementById("editName").value,
        department:
            currentUser.role === "student" || currentUser.role === "professor"
                ? document.getElementById("editDepartment").value
                : undefined,
        level: currentUser.role === "student" ? document.getElementById("editLevel").value : undefined,
        bio: document.getElementById("editBio").value,
        socialLinks: {
            linkedin: document.getElementById("editLinkedin").value,
            github: document.getElementById("editGithub").value,
            behance: document.getElementById("editBehance").value,
            portfolio: document.getElementById("editPortfolio").value
        }
    };

    const urlErr = validateUrls(payload.socialLinks, config.allowedDomains);
    if (urlErr) {
        document.getElementById("profileError").textContent = urlErr;
        return;
    }

    try {
        currentUser = await api.updateProfile(payload);
        renderProfile(currentUser);
        profileForm.classList.add("hidden");
        document.getElementById("profileError").textContent = "";
    } catch (err) {
        document.getElementById("profileError").textContent = err.message;
    }
});

// Student Records CRUD
function applyFilterAndRender() {
    const cat = document.getElementById("categoryFilter").value;
    const status = document.getElementById("statusFilter").value;
    const filtered = allRecords.filter((r) => {
        const catOk = cat === "ALL" || r.category === cat;
        const statusOk = status === "ALL" || r.status === status;
        return catOk && statusOk;
    });
    renderRecords(filtered, startEditRecord, handleDeleteRecord);
}

const recordForm = document.getElementById("recordForm");
function resetRecordForm() {
    recordForm.reset();
    document.getElementById("recordId").value = "";
    document.getElementById("recordFormTitle").textContent = "Submit Achievement for Faculty Verification";
    document.getElementById("descCounter").textContent = "0 / 450";
    document.getElementById("recordError").textContent = "";
    selectedSkills.clear();
    document.querySelectorAll(".skill-chip").forEach((c) => c.classList.remove("selected"));
}

document.getElementById("toggleRecordFormBtn").addEventListener("click", () => {
    resetRecordForm();
    recordForm.classList.toggle("hidden");
});
document.getElementById("cancelRecordBtn").addEventListener("click", () => {
    resetRecordForm();
    recordForm.classList.add("hidden");
});
document.getElementById("recordDescription").addEventListener("input", (e) => {
    document.getElementById("descCounter").textContent = `${e.target.value.length} / 450`;
});

function startEditRecord(id) {
    const rec = allRecords.find((r) => r.id === id);
    if (!rec) return;
    resetRecordForm();
    document.getElementById("recordId").value = rec.id;
    document.getElementById("recordFormTitle").textContent = "Edit Achievement (Resets to Pending)";
    document.getElementById("recordCategory").value = rec.category;
    document.getElementById("recordDate").value = rec.date;
    document.getElementById("recordTitle").value = rec.title;
    document.getElementById("recordDescription").value = rec.description;
    document.getElementById("descCounter").textContent = `${rec.description.length} / 450`;
    (rec.skills || []).forEach((s) => selectedSkills.add(s));
    document.querySelectorAll(".skill-chip").forEach((c) => {
        if (selectedSkills.has(c.dataset.skill)) c.classList.add("selected");
    });
    recordForm.classList.remove("hidden");
}

recordForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    const file = document.getElementById("recordAttachment").files[0];
    const fileErr = validateAttachment(file, config.limits);
    if (fileErr) {
        document.getElementById("recordError").textContent = fileErr;
        return;
    }

    const formData = new FormData();
    formData.append("category", document.getElementById("recordCategory").value);
    formData.append("date", document.getElementById("recordDate").value);
    formData.append("title", document.getElementById("recordTitle").value);
    formData.append("description", document.getElementById("recordDescription").value);
    formData.append("skills", JSON.stringify([...selectedSkills]));
    if (file) formData.append("attachment", file);

    const editId = document.getElementById("recordId").value;
    try {
        if (editId) {
            const updated = await api.updateRecord(editId, formData);
            allRecords = allRecords.map((r) => (r.id === editId ? updated : r));
        } else {
            const created = await api.createRecord(formData);
            allRecords.unshift(created);
        }
        resetRecordForm();
        recordForm.classList.add("hidden");
        applyFilterAndRender();
    } catch (err) {
        document.getElementById("recordError").textContent = err.message;
    }
});

async function handleDeleteRecord(id) {
    if (!confirm("Delete this record permanently?")) return;
    await api.deleteRecord(id);
    allRecords = allRecords.filter((r) => r.id !== id);
    applyFilterAndRender();
}

document.getElementById("categoryFilter").addEventListener("change", applyFilterAndRender);
document.getElementById("statusFilter").addEventListener("change", applyFilterAndRender);

// Student Course Registration
function updateCreditCounter() {
    let total = 0;
    document.querySelectorAll(".course-cb:checked").forEach((cb) => {
        total += Number(cb.dataset.credits || 0);
    });
    document.getElementById("selectedCredits").textContent = total;
}

document.getElementById("saveCoursesBtn").addEventListener("click", async () => {
    const selected = [...document.querySelectorAll(".course-cb:checked")].map((cb) => cb.dataset.code);
    document.getElementById("courseError").textContent = "";
    document.getElementById("courseSuccess").textContent = "";
    try {
        const res = await api.registerCourses(selected);
        document.getElementById("courseSuccess").textContent = `${res.message} (${res.totalCredits} credit hours).`;
        const courseData = await api.getCourses();
        renderStudentOfficialReport(currentUser, courseData, allRecords);
    } catch (err) {
        document.getElementById("courseError").textContent = err.message;
    }
});

// Professor Subject Claiming & Verification
async function handleClaimSubject(code) {
    document.getElementById("profSubjectError").textContent = "";
    try {
        await api.claimCourse(code);
        const catalog = await api.getCourses();
        renderProfessorSubjectPool(catalog.courses, currentUser.id, handleClaimSubject, handleReleaseSubject);
    } catch (err) {
        document.getElementById("profSubjectError").textContent = err.message;
    }
}

async function handleReleaseSubject(code) {
    await api.releaseCourse(code);
    if (currentUser.role === "professor") {
        const catalog = await api.getCourses();
        renderProfessorSubjectPool(catalog.courses, currentUser.id, handleClaimSubject, handleReleaseSubject);
    } else {
        await refreshDeanWorkspace();
    }
}

async function handleProfessorDecision(recordId, decision, reviewNote) {
    await api.reviewRecord(recordId, decision, reviewNote);
    if (currentUser.role === "faculty_principal") {
        await refreshDeanWorkspace();
    } else {
        const pending = await api.getPendingRecords();
        renderReviewQueue(pending, handleProfessorDecision);
    }
}

// Faculty Dean Subject Creation & Editing
function startEditSubjectDean(course) {
    document.getElementById("editSubjectMode").value = "edit";
    document.getElementById("adminSubjectFormTitle").textContent = `Edit Subject: ${course.code}`;
    document.getElementById("subCode").value = course.code;
    document.getElementById("subCode").disabled = true;
    document.getElementById("subName").value = course.name;
    document.getElementById("subYear").value = course.year;
    document.getElementById("subSemester").value = course.semester;
    document.getElementById("subCredits").value = course.credits;
    document.getElementById("subMinGpa").value = course.minGpa;
    document.getElementById("subPrereqs").value = (course.prerequisites || []).join(", ");
    document.getElementById("saveSubjectBtn").textContent = "Save Subject Changes";
    document.getElementById("cancelEditSubjectBtn").classList.remove("hidden");
    document.getElementById("adminSubjectForm").scrollIntoView({ behavior: "smooth" });
}

function resetDeanSubjectForm() {
    document.getElementById("adminSubjectForm").reset();
    document.getElementById("editSubjectMode").value = "create";
    document.getElementById("adminSubjectFormTitle").textContent = "Faculty Curriculum Manager — Add or Edit Subject";
    document.getElementById("subCode").disabled = false;
    document.getElementById("saveSubjectBtn").textContent = "Publish Subject to Curriculum";
    document.getElementById("cancelEditSubjectBtn").classList.add("hidden");
}

document.getElementById("cancelEditSubjectBtn").addEventListener("click", resetDeanSubjectForm);

document.getElementById("adminSubjectForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    document.getElementById("adminSubError").textContent = "";
    document.getElementById("adminSubSuccess").textContent = "";

    const mode = document.getElementById("editSubjectMode").value;
    const code = document.getElementById("subCode").value.trim().toUpperCase();
    const payload = {
        code,
        name: document.getElementById("subName").value,
        year: document.getElementById("subYear").value,
        semester: document.getElementById("subSemester").value,
        credits: document.getElementById("subCredits").value,
        minGpa: document.getElementById("subMinGpa").value,
        prerequisites: document
            .getElementById("subPrereqs")
            .value.split(",")
            .map((s) => s.trim().toUpperCase())
            .filter(Boolean)
    };

    try {
        if (mode === "edit") {
            await api.updateCourseDean(code, payload);
            document.getElementById("adminSubSuccess").textContent = `Updated ${code} successfully.`;
        } else {
            await api.createCourseDean(payload);
            document.getElementById("adminSubSuccess").textContent = `Added ${code} to faculty curriculum.`;
        }
        resetDeanSubjectForm();
        await refreshDeanWorkspace();
    } catch (err) {
        document.getElementById("adminSubError").textContent = err.message;
    }
});

async function handleDeanTranscriptUpdate(studentId, updates) {
    await api.updateStudentAcademicDean(studentId, updates);
    await refreshDeanWorkspace();
}

// University Principal Roster Filter & News Publishing
document.getElementById("uniFacultyFilter").addEventListener("change", (e) => {
    if (uniOverviewCache) {
        renderUniversityPrincipalDashboard(uniOverviewCache, e.target.value);
    }
});

document.getElementById("uniNewsForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    await api.publishUniversityNews({
        tag: document.getElementById("newsTag").value,
        title: document.getElementById("newsTitle").value,
        summary: document.getElementById("newsSummary").value
    });
    document.getElementById("uniNewsForm").reset();
    document.getElementById("newsSuccess").textContent = "Bulletin published to the PSU landing page.";
    uniOverviewCache = await api.getUniversityOverview();
    renderUniversityPrincipalDashboard(
        uniOverviewCache,
        document.getElementById("uniFacultyFilter").value
    );
});

init();