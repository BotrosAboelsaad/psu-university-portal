import { api } from "./api.js";
import { validateRegistrationClient, validateAttachment, validateUrls } from "./validator.js";
import * as ui from "./ui.js";

let config = null;
let currentUser = null;
let allRecords = [];
let pendingCache = [];
let selectedSkills = new Set();
let previewedFacultyId = null;
let uniOverviewCache = null;

const on = (id, event, handler) => {
    const el = document.getElementById(id);
    if (el) el.addEventListener(event, handler);
};

// Global lightbox trigger for clickable image/PDF attachments
document.addEventListener("click", (e) => {
    const trigger = e.target.closest(".attachment-trigger");
    if (trigger && ui.openAttachmentModal) {
        ui.openAttachmentModal(trigger.dataset.url, trigger.dataset.type, trigger.dataset.name);
    }
});

on("closeModalBtn", "click", () => {
    document.getElementById("attachmentModal")?.classList.add("hidden");
    const body = document.getElementById("modalBody");
    if (body) body.innerHTML = "";
});

on("attachmentModal", "click", (e) => {
    if (e.target.id === "attachmentModal") {
        document.getElementById("attachmentModal")?.classList.add("hidden");
        const body = document.getElementById("modalBody");
        if (body) body.innerHTML = "";
    }
});

async function init() {
    try {
        config = await api.getConfig();
        if (!config || !Array.isArray(config.faculties)) {
            throw new Error("Server returned config without faculties list.");
        }
        populateUniversityLists();
        ui.renderLandingShowcase(config, handleFacultyPreview);
    } catch (err) {
        console.error("PSU Portal init error:", err);
        const errEl = document.getElementById("authError");
        if (errEl) errEl.textContent = `Startup error: ${err.message}`;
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

    if (loginFac) {
        loginFac.innerHTML = "";
        loginFac.add(new Option("Port Said University — Central Administration (University Principal)", "university"));
    }
    if (regFac) regFac.innerHTML = "";

    config.faculties.forEach((f) => {
        loginFac?.add(new Option(f.name, f.id));
        regFac?.add(new Option(f.name, f.id));
        uniFilter?.add(new Option(f.name, f.id));
    });

    if (regFac) {
        syncRegistrationFacultyFields(regFac.value);
        regFac.addEventListener("change", (e) => syncRegistrationFacultyFields(e.target.value));
    }

    const categorySelect = document.getElementById("recordCategory");
    const filterSelect = document.getElementById("categoryFilter");
    const skillsPicker = document.getElementById("skillsPicker");

    (config.categories || []).forEach((cat) => {
        categorySelect?.add(new Option(cat, cat));
        filterSelect?.add(new Option(cat, cat));
    });

    if (skillsPicker) {
        skillsPicker.innerHTML = (config.skills || [])
            .map((skill) => `<span class="skill-chip" data-skill="${skill}">${skill}</span>`)
            .join("");

        skillsPicker.querySelectorAll(".skill-chip").forEach((chip) => {
            chip.addEventListener("click", () => {
                const skill = chip.dataset.skill;
                if (selectedSkills.has(skill)) {
                    selectedSkills.delete(skill);
                    chip.classList.remove("selected");
                } else if (selectedSkills.size < (config.limits?.maxSkillsPerRecord || 6)) {
                    selectedSkills.add(skill);
                    chip.classList.add("selected");
                }
            });
        });
    }
}

function syncRegistrationFacultyFields(facultyId) {
    const faculty = getFacultyById(facultyId);
    if (!faculty) return;

    const deptSelect = document.getElementById("regDepartment");
    const lvlSelect = document.getElementById("regLevel");
    const profLvlSelect = document.getElementById("regAssignedLevel");

    if (deptSelect) {
        deptSelect.innerHTML = "";
        faculty.departments.forEach((d) => deptSelect.add(new Option(d, d)));
    }
    if (lvlSelect && profLvlSelect) {
        lvlSelect.innerHTML = "";
        profLvlSelect.innerHTML = "";
        for (let y = 1; y <= faculty.years; y++) {
            lvlSelect.add(new Option(`Year ${y}`, y));
            profLvlSelect.add(new Option(`Year ${y} Reviewer`, y));
        }
    }
}

function handleFacultyPreview(facultyId) {
    previewedFacultyId = facultyId;
    const faculty = getFacultyById(facultyId);
    if (!faculty) return;

    const yrFilter = document.getElementById("previewYearFilter");
    if (yrFilter) {
        yrFilter.innerHTML = `<option value="ALL">All Years</option>`;
        for (let y = 1; y <= faculty.years; y++) {
            yrFilter.add(new Option(`Year ${y}`, y));
        }
    }
    const semFilter = document.getElementById("previewSemFilter");
    if (semFilter) semFilter.value = "ALL";

    refreshFacultyPreviewDrawer();
    document.getElementById("facultyPreviewBox")?.scrollIntoView({ behavior: "smooth", block: "nearest" });
}

function refreshFacultyPreviewDrawer() {
    if (!previewedFacultyId) return;
    const faculty = getFacultyById(previewedFacultyId);
    const yr = document.getElementById("previewYearFilter")?.value || "ALL";
    const sem = document.getElementById("previewSemFilter")?.value || "ALL";

    const filteredCourses = (config.publicCourses || []).filter((c) => {
        if (c.facultyId !== previewedFacultyId) return false;
        if (yr !== "ALL" && Number(c.year) !== Number(yr)) return false;
        if (sem !== "ALL" && Number(c.semester) !== Number(sem)) return false;
        return true;
    });
    ui.renderFacultyPreviewDrawer(faculty, filteredCourses);
}

on("previewYearFilter", "change", refreshFacultyPreviewDrawer);
on("previewSemFilter", "change", refreshFacultyPreviewDrawer);
on("closePreviewBtn", "click", () => {
    document.getElementById("facultyPreviewBox")?.classList.add("hidden");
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
    document.getElementById(viewId)?.classList.remove("hidden");

    document.querySelectorAll(".nav-btn").forEach((btn) => {
        btn.classList.toggle("active", btn.dataset.view === viewId);
    });
}

document.querySelectorAll(".nav-btn").forEach((btn) => {
    btn.addEventListener("click", () => switchView(btn.dataset.view));
});

function populateReviewYearFilter(facultyObj) {
    const sel = document.getElementById("reviewYearFilter");
    if (!sel || !facultyObj) return;
    sel.innerHTML = `<option value="ALL">All Faculty Years</option>`;
    for (let y = 1; y <= facultyObj.years; y++) {
        sel.add(new Option(`Year ${y} Students`, y));
    }
}

function applyReviewYearFilter() {
    const yr = document.getElementById("reviewYearFilter")?.value || "ALL";
    const list = yr === "ALL" ? pendingCache : pendingCache.filter((r) => Number(r.studentLevel) === Number(yr));
    ui.renderReviewQueue(list, handleProfessorDecision);
    const badge = document.getElementById("pendingBadge");
    if (badge) badge.textContent = pendingCache.length;
}

on("reviewYearFilter", "change", applyReviewYearFilter);

async function loadWorkspace() {
    currentUser = await api.getProfile();

    document.getElementById("landingWrapper")?.classList.add("hidden");
    document.getElementById("publicNav")?.classList.add("hidden");
    document.getElementById("workspaceSection")?.classList.remove("hidden");
    document.getElementById("navLinks")?.classList.remove("hidden");

    applyRoleNavigation(currentUser.role);
    ui.renderProfile(currentUser);
    switchView("profileView");

    if (currentUser.role === "student") {
        const [records, courseData] = await Promise.all([api.getRecords(), api.getCourses()]);
        allRecords = records;
        applyFilterAndRender();
        ui.renderCourseRegistration(courseData, updateCreditCounter);
        ui.renderStudentOfficialReport(currentUser, courseData, allRecords);
    }

    if (currentUser.role === "professor") {
        const facultyObj = getFacultyById(currentUser.facultyId);
        populateReviewYearFilter(facultyObj);
        const [pending, catalog] = await Promise.all([api.getPendingRecords(), api.getCourses()]);
        pendingCache = pending;
        applyReviewYearFilter();
        ui.renderProfessorSubjectPool(catalog.courses, currentUser.id, handleClaimSubject, handleReleaseSubject);
    }

    if (currentUser.role === "faculty_principal") {
        const facultyObj = getFacultyById(currentUser.facultyId);
        populateReviewYearFilter(facultyObj);
        await refreshDeanWorkspace();
    }

    if (currentUser.role === "university_principal") {
        uniOverviewCache = await api.getUniversityOverview();
        ui.renderUniversityPrincipalDashboard(uniOverviewCache, "ALL");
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
    pendingCache = pending;
    applyReviewYearFilter();
    ui.renderDeanPanel(facultyObj, catalog.courses, users, logs, {
        onStartEditSubject: startEditSubjectDean,
        onDeleteSubject: handleDeleteSubjectDean,
        onUnassignProfessor: handleReleaseSubject,
        onUpdateStudentAcademic: handleDeanTranscriptUpdate
    });
}

// Auth Tab & Role Toggle
on("showLoginTab", "click", (e) => {
    e.target.classList.add("active");
    document.getElementById("showRegisterTab")?.classList.remove("active");
    document.getElementById("loginForm")?.classList.remove("hidden");
    document.getElementById("registerForm")?.classList.add("hidden");
    document.getElementById("authError").textContent = "";
});

on("showRegisterTab", "click", (e) => {
    e.target.classList.add("active");
    document.getElementById("showLoginTab")?.classList.remove("active");
    document.getElementById("registerForm")?.classList.remove("hidden");
    document.getElementById("loginForm")?.classList.add("hidden");
    document.getElementById("authError").textContent = "";
});

on("regRole", "change", (e) => {
    const role = e.target.value;
    document.getElementById("studentLevelGroup")?.classList.toggle("hidden", role !== "student");
    document.getElementById("profLevelGroup")?.classList.toggle("hidden", role !== "professor");
});

on("loginForm", "submit", async (e) => {
    e.preventDefault();
    try {
        const res = await api.login({
            facultyId: document.getElementById("loginFaculty").value,
            email: document.getElementById("loginEmail").value,
            password: document.getElementById("loginPassword").value
        });
        api.setToken(res.token);
        await loadWorkspace();
    } catch (err) {
        document.getElementById("authError").textContent = err.message;
    }
});

on("registerForm", "submit", async (e) => {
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

on("logoutBtn", "click", () => {
    api.setToken(null);
    location.reload();
});

// Profile Editing & Avatar Upload
on("editProfileBtn", "click", () => {
    document.getElementById("editName").value = currentUser.name;
    document.getElementById("editBio").value = currentUser.bio || "";
    document.getElementById("editLinkedin").value = currentUser.socialLinks?.linkedin || "";
    document.getElementById("editGithub").value = currentUser.socialLinks?.github || "";
    document.getElementById("editBehance").value = currentUser.socialLinks?.behance || "";
    document.getElementById("editPortfolio").value = currentUser.socialLinks?.portfolio || "";
    document.getElementById("profileError").textContent = "";
    const profSuccess = document.getElementById("profileSuccess");
    if (profSuccess) profSuccess.textContent = "";

    const deptWrap = document.getElementById("editDeptWrapper");
    const lvlWrap = document.getElementById("editLevelWrapper");

    if (currentUser.role === "student" || currentUser.role === "professor") {
        const faculty = getFacultyById(currentUser.facultyId);
        deptWrap?.classList.remove("hidden");
        const deptSel = document.getElementById("editDepartment");
        if (deptSel) {
            deptSel.innerHTML = "";
            faculty.departments.forEach((d) => deptSel.add(new Option(d, d)));
            deptSel.value = currentUser.department;
        }

        if (currentUser.role === "student") {
            lvlWrap?.classList.remove("hidden");
            const editLvl = document.getElementById("editLevel");
            if (editLvl) {
                editLvl.innerHTML = "";
                for (let y = 1; y <= faculty.years; y++) editLvl.add(new Option(`Year ${y}`, y));
                editLvl.value = currentUser.level;
            }
        } else {
            lvlWrap?.classList.add("hidden");
        }
    } else {
        deptWrap?.classList.add("hidden");
        lvlWrap?.classList.add("hidden");
    }

    document.getElementById("profileForm")?.classList.remove("hidden");
});

on("cancelProfileBtn", "click", () => document.getElementById("profileForm")?.classList.add("hidden"));

on("uploadAvatarBtn", "click", async () => {
    const file = document.getElementById("avatarFileInput")?.files[0];
    document.getElementById("profileError").textContent = "";
    const profSuccess = document.getElementById("profileSuccess");
    if (profSuccess) profSuccess.textContent = "";

    if (!file) {
        document.getElementById("profileError").textContent = "Please choose a JPG, PNG, or WebP photo first.";
        return;
    }
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
        document.getElementById("profileError").textContent = "Profile picture must be JPG, PNG, or WebP.";
        return;
    }
    if (file.size > 4 * 1024 * 1024) {
        document.getElementById("profileError").textContent = "Profile picture must be 4 MB or less.";
        return;
    }

    try {
        const fd = new FormData();
        fd.append("avatar", file);
        currentUser = await api.uploadAvatar(fd);
        ui.renderProfile(currentUser);
        document.getElementById("avatarFileInput").value = "";
        if (profSuccess) profSuccess.textContent = "Profile picture updated!";
    } catch (err) {
        document.getElementById("profileError").textContent = err.message;
    }
});

on("profileForm", "submit", async (e) => {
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
        ui.renderProfile(currentUser);
        document.getElementById("profileForm")?.classList.add("hidden");
        document.getElementById("profileError").textContent = "";
    } catch (err) {
        document.getElementById("profileError").textContent = err.message;
    }
});

// Student Records CRUD
function applyFilterAndRender() {
    const cat = document.getElementById("categoryFilter")?.value || "ALL";
    const status = document.getElementById("statusFilter")?.value || "ALL";
    const filtered = allRecords.filter((r) => {
        const catOk = cat === "ALL" || r.category === cat;
        const statusOk = status === "ALL" || r.status === status;
        return catOk && statusOk;
    });
    ui.renderRecords(filtered, startEditRecord, handleDeleteRecord);
}

function resetRecordForm() {
    document.getElementById("recordForm")?.reset();
    document.getElementById("recordId").value = "";
    document.getElementById("recordFormTitle").textContent = "Submit Achievement for Faculty Verification";
    document.getElementById("descCounter").textContent = "0 / 450";
    document.getElementById("recordError").textContent = "";
    selectedSkills.clear();
    document.querySelectorAll(".skill-chip").forEach((c) => c.classList.remove("selected"));
}

on("toggleRecordFormBtn", "click", () => {
    resetRecordForm();
    document.getElementById("recordForm")?.classList.toggle("hidden");
});
on("cancelRecordBtn", "click", () => {
    resetRecordForm();
    document.getElementById("recordForm")?.classList.add("hidden");
});
on("recordDescription", "input", (e) => {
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
    document.getElementById("recordForm")?.classList.remove("hidden");
}

on("recordForm", "submit", async (e) => {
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
        document.getElementById("recordForm")?.classList.add("hidden");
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

on("categoryFilter", "change", applyFilterAndRender);
on("statusFilter", "change", applyFilterAndRender);

// Student Course Registration
function updateCreditCounter() {
    let total = 0;
    document.querySelectorAll(".course-cb:checked").forEach((cb) => {
        total += Number(cb.dataset.credits || 0);
    });
    const counter = document.getElementById("selectedCredits");
    if (counter) counter.textContent = total;
}

on("saveCoursesBtn", "click", async () => {
    const selected = [...document.querySelectorAll(".course-cb:checked")].map((cb) => cb.dataset.code);
    document.getElementById("courseError").textContent = "";
    document.getElementById("courseSuccess").textContent = "";
    try {
        const res = await api.registerCourses(selected);
        document.getElementById("courseSuccess").textContent = `${res.message} (${res.totalCredits} credit hours).`;
        const courseData = await api.getCourses();
        ui.renderStudentOfficialReport(currentUser, courseData, allRecords);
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
        ui.renderProfessorSubjectPool(catalog.courses, currentUser.id, handleClaimSubject, handleReleaseSubject);
    } catch (err) {
        document.getElementById("profSubjectError").textContent = err.message;
    }
}

async function handleReleaseSubject(code) {
    await api.releaseCourse(code);
    if (currentUser.role === "professor") {
        const catalog = await api.getCourses();
        ui.renderProfessorSubjectPool(catalog.courses, currentUser.id, handleClaimSubject, handleReleaseSubject);
    } else {
        await refreshDeanWorkspace();
    }
}

async function handleProfessorDecision(recordId, decision, reviewNote) {
    await api.reviewRecord(recordId, decision, reviewNote);
    if (currentUser.role === "faculty_principal") {
        await refreshDeanWorkspace();
    } else {
        pendingCache = await api.getPendingRecords();
        applyReviewYearFilter();
    }
}

// Faculty Dean Subject Creation, Editing & Deletion
function startEditSubjectDean(course) {
    document.getElementById("editSubjectMode").value = "edit";
    document.getElementById("adminSubjectFormTitle").textContent = `Edit Subject: ${course.code}`;
    document.getElementById("subCode").value = course.code;
    document.getElementById("subCode").disabled = true;
    document.getElementById("subName").value = course.name;
    document.getElementById("subYear").value = course.year;
    document.getElementById("subSemester").value = course.semester;
    document.getElementById("subCredits").value = course.credits;
    const subDept = document.getElementById("subDept");
    if (subDept) subDept.value = course.department || "All";
    document.getElementById("subMinGpa").value = course.minGpa;
    document.getElementById("subPrereqs").value = (course.prerequisites || []).join(", ");
    document.getElementById("saveSubjectBtn").textContent = "Save Subject Changes";
    document.getElementById("cancelEditSubjectBtn")?.classList.remove("hidden");
    document.getElementById("adminSubjectForm")?.scrollIntoView({ behavior: "smooth" });
}

async function handleDeleteSubjectDean(code) {
    if (!confirm(`Delete subject ${code} permanently? This will also recalculate affected student GPAs.`)) return;
    document.getElementById("adminSubError").textContent = "";
    document.getElementById("adminSubSuccess").textContent = "";
    try {
        await api.deleteCourseDean(code);
        document.getElementById("adminSubSuccess").textContent = `Deleted ${code} and synced student GPAs.`;
        await refreshDeanWorkspace();
    } catch (err) {
        document.getElementById("adminSubError").textContent = err.message;
    }
}

function resetDeanSubjectForm() {
    document.getElementById("adminSubjectForm")?.reset();
    document.getElementById("editSubjectMode").value = "create";
    document.getElementById("adminSubjectFormTitle").textContent = "Faculty Curriculum Manager — Add or Edit Subject";
    document.getElementById("subCode").disabled = false;
    document.getElementById("saveSubjectBtn").textContent = "Publish Subject to Curriculum";
    document.getElementById("cancelEditSubjectBtn")?.classList.add("hidden");
}

on("cancelEditSubjectBtn", "click", resetDeanSubjectForm);

on("adminSubjectForm", "submit", async (e) => {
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
        department: document.getElementById("subDept")?.value || "All",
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
            document.getElementById("adminSubSuccess").textContent = `Updated ${code} and synced student GPAs.`;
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
on("uniFacultyFilter", "change", (e) => {
    if (uniOverviewCache) {
        ui.renderUniversityPrincipalDashboard(uniOverviewCache, e.target.value);
    }
});

on("uniNewsForm", "submit", async (e) => {
    e.preventDefault();
    await api.publishUniversityNews({
        tag: document.getElementById("newsTag").value,
        title: document.getElementById("newsTitle").value,
        summary: document.getElementById("newsSummary").value
    });
    document.getElementById("uniNewsForm")?.reset();
    document.getElementById("newsSuccess").textContent = "Bulletin published to the PSU landing page.";
    uniOverviewCache = await api.getUniversityOverview();
    ui.renderUniversityPrincipalDashboard(
        uniOverviewCache,
        document.getElementById("uniFacultyFilter").value
    );
});

init();