function escapeHtml(str = "") {
  return String(str)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

const GRADE_POINTS = {
  "A+": 4.0, "A": 4.0, "A-": 3.7,
  "B+": 3.3, "B": 3.0, "B-": 2.7,
  "C+": 2.3, "C": 2.0, "C-": 1.7,
  "D+": 1.3, "D": 1.0, "F": 0.0
};

export function openAttachmentModal(url, type, name) {
  const modal = document.getElementById("attachmentModal");
  document.getElementById("modalFileTitle").textContent = name || "Supporting Evidence";
  document.getElementById("modalOpenTabBtn").href = url;
  const body = document.getElementById("modalBody");

  body.innerHTML =
    type === "image"
      ? `<img src="${escapeHtml(url)}" alt="${escapeHtml(name)}" />`
      : `<iframe src="${escapeHtml(url)}" title="${escapeHtml(name)}"></iframe>`;

  modal.classList.remove("hidden");
}

function renderAttachmentHtml(rec) {
  if (!rec.attachmentUrl) return "";
  const safeUrl = escapeHtml(rec.attachmentUrl);
  const safeName = escapeHtml(rec.attachmentName || "Attached Proof");

  if (rec.attachmentType === "image") {
    return `
      <div class="attachment-trigger" data-url="${safeUrl}" data-type="image" data-name="${safeName}" title="Click to enlarge image">
        <img src="${safeUrl}" alt="${safeName}" />
      </div>`;
  }
  return `
    <div class="attachment-trigger" data-url="${safeUrl}" data-type="pdf" data-name="${safeName}" title="Click to preview PDF">
      <div class="pdf-card-preview">
        <span>📄 ${safeName}</span>
        <span>Preview PDF ↗</span>
      </div>
    </div>`;
}

function renderStatusBadge(status) {
  if (status === "approved") return `<span class="badge badge-green">✓ Verified</span>`;
  if (status === "rejected") return `<span class="badge badge-red">✕ Rejected</span>`;
  return `<span class="badge badge-gold">⏳ Pending Review</span>`;
}

export function renderLandingShowcase(config, onSelectFacultyPreview) {
  document.getElementById("heroCoursesCount").textContent = `${(config.publicCourses || []).length}+`;

  const facGrid = document.getElementById("facultiesGrid");
  facGrid.innerHTML = config.faculties
    .map(
      (f) => `
      <div class="faculty-tile" data-fac="${f.id}">
        <span class="badge badge-navy">${f.years} Academic Years</span>
        <h4>${escapeHtml(f.name)}</h4>
        <p class="muted">${f.departments.length} Departments • View Curriculum &rarr;</p>
      </div>`
    )
    .join("");

  facGrid.querySelectorAll(".faculty-tile").forEach((tile) =>
    tile.addEventListener("click", () => onSelectFacultyPreview(tile.dataset.fac))
  );

  const newsGrid = document.getElementById("newsGrid");
  newsGrid.innerHTML = (config.news || [])
    .map(
      (n) => `
      <article class="news-card">
        <div class="role-row">
          <span class="badge badge-emerald">${escapeHtml(n.tag)}</span>
          <small class="muted">${escapeHtml(n.date)}</small>
        </div>
        <h4>${escapeHtml(n.title)}</h4>
        <p class="muted">${escapeHtml(n.summary)}</p>
      </article>`
    )
    .join("");
}

export function renderFacultyPreviewDrawer(faculty, courses) {
  const drawer = document.getElementById("facultyPreviewBox");
  document.getElementById("previewFacultyTitle").textContent = `${faculty.name} — Port Said University`;
  document.getElementById("previewFacultyMeta").textContent =
    `Program Duration: ${faculty.years} Years • Faculty Dean Office: ${faculty.deanEmail}`;

  document.getElementById("previewDepartments").innerHTML = faculty.departments
    .map((d) => `<span class="tag">${escapeHtml(d)}</span>`)
    .join("");

  const rows = courses.length
    ? courses
      .map(
        (c) => `
        <tr>
          <td><strong>${escapeHtml(c.code)}</strong></td>
          <td>${escapeHtml(c.name)}</td>
          <td>Year ${c.year} / Sem ${c.semester}</td>
          <td>${c.credits} Cr</td>
        </tr>`
      )
      .join("")
    : `<tr><td colspan="4" class="muted">No subjects match the selected Year/Semester filter.</td></tr>`;

  document.getElementById("previewCoursesTable").innerHTML = `
    <table class="report-table">
      <thead><tr><th>Code</th><th>Subject Name</th><th>Year &amp; Semester</th><th>Credits</th></tr></thead>
      <tbody>${rows}</tbody>
    </table>
  `;
  drawer.classList.remove("hidden");
}

function syncAvatarSlot(boxId, imgId, initialsId, user, initials) {
  const box = document.getElementById(boxId);
  const img = document.getElementById(imgId);
  const initSpan = document.getElementById(initialsId);
  if (!img || !initSpan) return;

  initSpan.textContent = initials || "PSU";
  if (user.avatarUrl) {
    const srcWithBust = `${user.avatarUrl}?v=${Date.now()}`;
    img.src = srcWithBust;
    img.classList.remove("hidden");
    initSpan.classList.add("hidden");
    if (box) box.onclick = () => openAttachmentModal(user.avatarUrl, "image", `${user.name} — Profile Picture`);
  } else {
    img.classList.add("hidden");
    initSpan.classList.remove("hidden");
    if (box) box.onclick = null;
  }
}

export function renderProfile(user) {
  document.getElementById("navFacultyChip").textContent = user.facultyName;
  document.getElementById("profileName").textContent = user.name;
  document.getElementById("profileDeptText").textContent = `${user.facultyName} — ${user.department || ""}`;
  document.getElementById("profileEmail").textContent = user.email;

  const initials = (user.name || "PSU")
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0].toUpperCase())
    .join("");

  syncAvatarSlot("navAvatarBox", "navAvatarImg", "navAvatarInitials", user, initials);
  syncAvatarSlot("profileAvatarBox", "profileAvatarImg", "profileAvatarInitials", user, initials);

  const roleLabels = {
    university_principal: "UNIVERSITY PRINCIPAL (READ-ONLY OVERSIGHT)",
    faculty_principal: "FACULTY DEAN / PRINCIPAL",
    professor: "FACULTY PROFESSOR",
    student: "UNDERGRADUATE STUDENT"
  };

  document.getElementById("profileRoleBadge").textContent = roleLabels[user.role] || user.role.toUpperCase();
  document.getElementById("profileFacultyBadge").textContent = user.facultyName;
  document.getElementById("profileBio").textContent = user.bio || "No academic bio added yet.";

  const lvlBadge = document.getElementById("profileLevelBadge");
  const gpaBadge = document.getElementById("profileGpaBadge");

  if (user.role === "student") {
    lvlBadge.textContent = `Year ${user.level} • Semester ${user.currentSemester || 1}`;
    lvlBadge.classList.remove("hidden");
    gpaBadge.textContent = `Cumulative GPA: ${Number(user.gpa || 0).toFixed(2)}`;
    gpaBadge.classList.remove("hidden");
  } else if (user.role === "professor") {
    lvlBadge.textContent = `Year ${user.assignedLevel} Primary Reviewer`;
    lvlBadge.classList.remove("hidden");
    gpaBadge.classList.add("hidden");
  } else {
    lvlBadge.textContent = user.role === "university_principal" ? "All 14 PSU Faculties" : "Faculty Authority";
    gpaBadge.classList.add("hidden");
  }

  const linksContainer = document.getElementById("profileLinks");
  const labels = { linkedin: "LinkedIn", github: "GitHub", behance: "Behance", portfolio: "Portfolio" };
  linksContainer.innerHTML = Object.entries(user.socialLinks || {})
    .filter(([, url]) => Boolean(url))
    .map(([k, url]) => `<a href="${escapeHtml(url)}" target="_blank" rel="noopener">${labels[k]} ↗</a>`)
    .join("");
}

export function renderStudentOfficialReport(student, catalogData, records) {
  const container = document.getElementById("studentReportContainer");
  const verifiedRecords = records.filter((r) => r.status === "approved");
  const enrolledCourses = (catalogData.courses || []).filter((c) => c.selected);
  const pastGrades = student.pastGrades || [];

  const byYear = new Map();
  pastGrades.forEach((g) => {
    const yr = Number(g.year || 1);
    if (!byYear.has(yr)) byYear.set(yr, []);
    byYear.get(yr).push(g);
  });

  const sortedYears = [...byYear.keys()].sort((a, b) => a - b);

  const yearClassifiedHtml = sortedYears.length
    ? sortedYears
      .map((yr) => {
        const items = byYear.get(yr).sort((a, b) => Number(a.semester) - Number(b.semester));
        let yrCredits = 0;
        let yrPoints = 0;
        items.forEach((g) => {
          const cr = Number(g.credits || 3);
          const pts = GRADE_POINTS[g.grade] ?? 0;
          yrCredits += cr;
          yrPoints += pts * cr;
        });
        const yrGpa = yrCredits > 0 ? (yrPoints / yrCredits).toFixed(2) : "0.00";

        return `
            <div class="year-result-card">
              <div class="year-result-header">
                <strong>Academic Year ${yr} Results (${items.length} Subjects)</strong>
                <div class="actions">
                  <span class="badge badge-navy">${yrCredits} Earned Cr</span>
                  <span class="badge badge-green">Year ${yr} GPA: ${yrGpa}</span>
                </div>
              </div>
              <table class="report-table" style="margin:0;">
                <thead><tr><th>Code</th><th>Subject Name</th><th>Semester</th><th>Credits</th><th>Grade</th></tr></thead>
                <tbody>
                  ${items
            .map(
              (g) => `
                    <tr>
                      <td><strong>${escapeHtml(g.code)}</strong></td>
                      <td>${escapeHtml(g.name)}</td>
                      <td>Semester ${g.semester}</td>
                      <td>${g.credits} Cr</td>
                      <td><span class="badge ${g.grade === "F" ? "badge-red" : "badge-navy"}">${escapeHtml(g.grade)}</span></td>
                    </tr>`
            )
            .join("")}
                </tbody>
              </table>
            </div>`;
      })
      .join("")
    : `<p class="muted" style="margin:0.5rem 0 1rem;">No past-year grades recorded yet (First-Year Entry or awaiting Dean grade entry).</p>`;

  const enrolledRows = enrolledCourses.length
    ? enrolledCourses
      .map(
        (c) => `
        <tr>
          <td><strong>${escapeHtml(c.code)}</strong></td>
          <td>${escapeHtml(c.name)}</td>
          <td>${c.credits} Cr</td>
          <td>${c.professorName ? `Prof. ${escapeHtml(c.professorName)}` : "<span class='muted'>Unassigned</span>"}</td>
        </tr>`
      )
      .join("")
    : `<tr><td colspan="4" class="muted">No subjects registered for the active semester yet.</td></tr>`;

  const verifiedSkillRows = verifiedRecords.length
    ? verifiedRecords
      .map(
        (r) => `
        <tr>
          <td>${escapeHtml(r.date)}</td>
          <td><strong>${escapeHtml(r.title)}</strong></td>
          <td>${escapeHtml(r.category)}</td>
          <td>${escapeHtml(r.reviewedBy || "Faculty")}</td>
        </tr>`
      )
      .join("")
    : `<tr><td colspan="4" class="muted">No faculty-verified achievements yet.</td></tr>`;

  container.innerHTML = `
    <div class="card report-card">
      <div class="report-header">
        <div>
          <h3>Official Student Academic &amp; Competency Report</h3>
          <small class="muted">Port Said University — ${escapeHtml(student.facultyName)} (${escapeHtml(student.department)}) • Generated ${new Date().toLocaleDateString()}</small>
        </div>
        <span class="badge badge-green">VERIFIED TRANSCRIPT</span>
      </div>

      <div class="kpi-strip">
        <div class="kpi-box"><span>Cumulative GPA</span><strong>${Number(student.gpa || 0).toFixed(2)} / 4.00</strong></div>
        <div class="kpi-box"><span>Earned Credits</span><strong>${student.earnedCredits || 0} Cr</strong></div>
        <div class="kpi-box"><span>Current Term</span><strong>Year ${student.level} • Sem ${student.currentSemester || 1}</strong></div>
        <div class="kpi-box"><span>Verified Skills</span><strong>${verifiedRecords.length}</strong></div>
      </div>

      <h4>1. Current Semester Registered Subjects</h4>
      <table class="report-table">
        <thead><tr><th>Code</th><th>Subject Name</th><th>Credits</th><th>Assigned Professor</th></tr></thead>
        <tbody>${enrolledRows}</tbody>
      </table>

      <h4 style="margin-bottom:0.6rem;">2. Year-by-Year Classified Academic Results</h4>
      ${yearClassifiedHtml}

      <h4>3. Faculty-Verified Extracurricular &amp; Skill Portfolio</h4>
      <table class="report-table">
        <thead><tr><th>Date</th><th>Achievement</th><th>Category</th><th>Verified By</th></tr></thead>
        <tbody>${verifiedSkillRows}</tbody>
      </table>
    </div>
  `;
}

export function renderRecords(records, onEdit, onDelete) {
  const grid = document.getElementById("recordsGrid");
  document.getElementById("recordCount").textContent = records.length;

  if (!records.length) {
    grid.innerHTML = `<p class="muted">No records match the current filter.</p>`;
    return;
  }

  grid.innerHTML = records
    .map((rec) => {
      const skillsHtml = (rec.skills || []).map((s) => `<span class="tag">${escapeHtml(s)}</span>`).join("");
      const noteHtml = rec.reviewNote
        ? `<div class="review-note"><strong>Reviewer (${escapeHtml(rec.reviewedBy || "Faculty")}):</strong> ${escapeHtml(rec.reviewNote)}</div>`
        : "";

      return `
        <article class="card record-card">
          <div>
            <div class="role-row">
              <span class="badge badge-navy">${escapeHtml(rec.category)}</span>
              ${renderStatusBadge(rec.status)}
            </div>
            <small class="muted">${escapeHtml(rec.date)}</small>
            <h4>${escapeHtml(rec.title)}</h4>
            <p class="muted">${escapeHtml(rec.description)}</p>
            ${renderAttachmentHtml(rec)}
            <div class="tag-list">${skillsHtml}</div>
            ${noteHtml}
          </div>
          <div class="actions" style="margin-top:0.75rem;">
            <button class="btn btn-outline edit-rec-btn" data-id="${rec.id}">Edit</button>
            <button class="btn btn-danger del-rec-btn" data-id="${rec.id}">Delete</button>
          </div>
        </article>
      `;
    })
    .join("");

  grid.querySelectorAll(".edit-rec-btn").forEach((b) => b.addEventListener("click", () => onEdit(b.dataset.id)));
  grid.querySelectorAll(".del-rec-btn").forEach((b) => b.addEventListener("click", () => onDelete(b.dataset.id)));
}

export function renderReviewQueue(pendingRecords, onDecision) {
  const grid = document.getElementById("reviewGrid");
  document.getElementById("pendingBadge").textContent = pendingRecords.length;

  if (!pendingRecords.length) {
    grid.innerHTML = `<p class="muted">No pending student achievements awaiting verification in this filter.</p>`;
    return;
  }

  grid.innerHTML = pendingRecords
    .map(
      (rec) => `
      <article class="card record-card">
        <div>
          <div class="role-row">
            <span class="badge badge-navy">${escapeHtml(rec.studentName)} (Year ${rec.studentLevel})</span>
            <span class="badge badge-gold">${escapeHtml(rec.category)}</span>
          </div>
          <small class="muted">${escapeHtml(rec.department || "")}</small>
          <h4>${escapeHtml(rec.title)}</h4>
          <p class="muted">${escapeHtml(rec.description)}</p>
          ${renderAttachmentHtml(rec)}
          <input type="text" class="review-input" data-id="${rec.id}" placeholder="Optional verification feedback..." style="margin-top:0.6rem;" />
        </div>
        <div class="actions" style="margin-top:0.75rem;">
          <button class="btn btn-success approve-btn" data-id="${rec.id}">Approve (Real)</button>
          <button class="btn btn-danger reject-btn" data-id="${rec.id}">Refuse (Fake/Invalid)</button>
        </div>
      </article>
    `
    )
    .join("");

  grid.querySelectorAll(".approve-btn").forEach((btn) =>
    btn.addEventListener("click", () => {
      const note = grid.querySelector(`.review-input[data-id="${btn.dataset.id}"]`).value;
      onDecision(btn.dataset.id, "approved", note);
    })
  );
  grid.querySelectorAll(".reject-btn").forEach((btn) =>
    btn.addEventListener("click", () => {
      const note = grid.querySelector(`.review-input[data-id="${btn.dataset.id}"]`).value;
      onDecision(btn.dataset.id, "rejected", note);
    })
  );
}

export function renderProfessorSubjectPool(courses, profId, onClaim, onRelease) {
  const grid = document.getElementById("profSubjectsGrid");
  grid.innerHTML = courses
    .map((c) => {
      const isMine = c.professorId === profId;
      const isTakenByOther = Boolean(c.professorId) && !isMine;

      let statusBadge = `<span class="badge badge-green">Available to Claim</span>`;
      let actionBtn = `<button class="btn btn-primary claim-sub-btn" data-code="${c.code}">Select Subject to Teach</button>`;

      if (isMine) {
        statusBadge = `<span class="badge badge-navy">Assigned to You</span>`;
        actionBtn = `<button class="btn btn-outline release-sub-btn" data-code="${c.code}">Release Subject</button>`;
      } else if (isTakenByOther) {
        statusBadge = `<span class="badge badge-red">Locked — Prof. ${escapeHtml(c.professorName)}</span>`;
        actionBtn = `<button class="btn btn-outline" disabled>Already Taken</button>`;
      }

      return `
        <div class="course-item ${isTakenByOther ? "locked" : ""}">
          <div>
            <div class="course-top">
              <strong>${escapeHtml(c.code)} — ${escapeHtml(c.name)}</strong>
              <span class="badge badge-gold">${c.credits} Cr</span>
            </div>
            <p class="muted">Year ${c.year} • Semester ${c.semester} • ${escapeHtml(c.department || "All")}</p>
            <div style="margin:0.5rem 0;">${statusBadge}</div>
          </div>
          <div>${actionBtn}</div>
        </div>
      `;
    })
    .join("");

  grid.querySelectorAll(".claim-sub-btn").forEach((b) => b.addEventListener("click", () => onClaim(b.dataset.code)));
  grid.querySelectorAll(".release-sub-btn").forEach((b) => b.addEventListener("click", () => onRelease(b.dataset.code)));
}

export function renderCourseRegistration(catalogData, onSelectionChange) {
  document.getElementById("semesterHeaderTitle").textContent =
    `${catalogData.facultyName} — Year ${catalogData.year}, Semester ${catalogData.semester} Registration`;

  const passedBar = document.getElementById("passedCoursesBar");
  const list = document.getElementById("coursesList");

  passedBar.innerHTML = `<strong>Department:</strong> ${escapeHtml(catalogData.department)} &nbsp;|&nbsp; <strong>Cumulative GPA:</strong> ${catalogData.gpa.toFixed(2)} &nbsp;|&nbsp; <strong>Passed Prerequisites:</strong> ${catalogData.passedCourses.length ? catalogData.passedCourses.join(", ") : "None"
    }`;

  if (!catalogData.courses.length) {
    list.innerHTML = `<p class="muted">No subjects are currently scheduled for Year ${catalogData.year}, Semester ${catalogData.semester} in ${escapeHtml(catalogData.facultyName)}.</p>`;
    return;
  }

  list.innerHTML = catalogData.courses
    .map(
      (c) => `
      <div class="course-item ${c.eligible ? "" : "locked"}">
        <div>
          <div class="course-top">
            <strong>${escapeHtml(c.code)} — ${escapeHtml(c.name)}</strong>
            <span class="badge badge-navy">${c.credits} Cr</span>
          </div>
          <p class="muted">Instructor: <strong>${c.professorName ? `Prof. ${escapeHtml(c.professorName)}` : "TBA"}</strong></p>
          <p class="muted">Min GPA: ${c.minGpa.toFixed(2)} • ${escapeHtml(c.reason)}</p>
        </div>
        <label style="display:flex;align-items:center;gap:0.4rem;margin-top:0.6rem;font-weight:600;">
          <input type="checkbox" class="course-cb" data-code="${c.code}" data-credits="${c.credits}"
            ${c.selected ? "checked" : ""} ${c.eligible ? "" : "disabled"} style="width:auto;" />
          Enroll in Subject
        </label>
      </div>
    `
    )
    .join("");

  list.querySelectorAll(".course-cb").forEach((cb) => cb.addEventListener("change", onSelectionChange));
  onSelectionChange();
}

export function renderDeanPanel(facultyObj, courses, users, logs, handlers) {
  const subYearSelect = document.getElementById("subYear");
  const prevYear = subYearSelect.value;
  subYearSelect.innerHTML = "";
  for (let y = 1; y <= facultyObj.years; y++) {
    subYearSelect.add(new Option(`Year ${y}`, y));
  }
  if (prevYear && Number(prevYear) <= facultyObj.years) subYearSelect.value = prevYear;

  const subDeptSelect = document.getElementById("subDept");
  if (subDeptSelect) {
    const prevDept = subDeptSelect.value;
    subDeptSelect.innerHTML = `<option value="All">All Faculty Departments</option>`;
    facultyObj.departments.forEach((d) => subDeptSelect.add(new Option(d, d)));
    if (prevDept) subDeptSelect.value = prevDept;
  }

  const currContainer = document.getElementById("adminCurriculumTable");
  currContainer.innerHTML = `
    <table class="report-table">
      <thead>
        <tr><th>Code</th><th>Subject Name</th><th>Department</th><th>Term</th><th>Credits</th><th>Assigned Professor</th><th>Actions</th></tr>
      </thead>
      <tbody>
        ${courses
      .map(
        (c) => `
          <tr>
            <td><strong>${escapeHtml(c.code)}</strong></td>
            <td>${escapeHtml(c.name)}</td>
            <td>${escapeHtml(c.department || "All")}</td>
            <td>Year ${c.year} / Sem ${c.semester}</td>
            <td>${c.credits} Cr</td>
            <td>${c.professorName ? `Prof. ${escapeHtml(c.professorName)}` : "<span class='muted'>Unassigned</span>"}</td>
            <td class="actions">
              <button class="btn btn-outline admin-edit-sub" data-code="${c.code}">Edit</button>
              ${c.professorId
            ? `<button class="btn btn-outline admin-unassign-sub" data-code="${c.code}">Unassign Prof</button>`
            : ""
          }
              <button class="btn btn-danger admin-del-sub" data-code="${c.code}">Delete</button>
            </td>
          </tr>`
      )
      .join("")}
      </tbody>
    </table>
  `;

  currContainer.querySelectorAll(".admin-edit-sub").forEach((b) =>
    b.addEventListener("click", () => {
      const target = courses.find((c) => c.code === b.dataset.code);
      if (target) handlers.onStartEditSubject(target);
    })
  );
  currContainer.querySelectorAll(".admin-unassign-sub").forEach((b) =>
    b.addEventListener("click", () => handlers.onUnassignProfessor(b.dataset.code))
  );
  currContainer.querySelectorAll(".admin-del-sub").forEach((b) =>
    b.addEventListener("click", () => handlers.onDeleteSubject(b.dataset.code))
  );

  const buildEligibleCourseOptions = (studentDept, maxYear) => {
    const eligible = courses.filter(
      (c) =>
        Number(c.year) <= Number(maxYear) &&
        (!c.department || c.department === "All" || c.department === studentDept)
    );

    let html = `<option value="">-- Select Eligible Subject (Yr 1–${maxYear}) --</option>`;
    for (let y = 1; y <= Number(maxYear); y++) {
      const yrCourses = eligible.filter((c) => Number(c.year) === y);
      if (yrCourses.length) {
        html += `<optgroup label="Academic Year ${y}">`;
        html += yrCourses
          .map((c) => `<option value="${c.code}">${c.code} — ${escapeHtml(c.name)} (Sem ${c.semester})</option>`)
          .join("");
        html += `</optgroup>`;
      }
    }
    return html;
  };

  const usersContainer = document.getElementById("adminUsersList");
  const gradeOptions = [
    ...["A+", "A", "A-", "B+", "B", "B-", "C+", "C", "C-", "D+", "D", "F"].map(
      (g) => `<option value="${g}">${g}</option>`
    ),
    `<option value="REMOVE">✕ Remove Grade</option>`
  ].join("");

  const yearOptsHtml = (selectedYr) => {
    let html = "";
    for (let y = 1; y <= facultyObj.years; y++) {
      html += `<option value="${y}" ${Number(selectedYr) === y ? "selected" : ""}>Year ${y}</option>`;
    }
    return html;
  };

  usersContainer.innerHTML = users
    .map((u) => {
      if (u.role !== "student") {
        return `
          <div class="admin-row">
            <div>
              <strong>${escapeHtml(u.name)}</strong> (${escapeHtml(u.email)})
              <span class="badge badge-navy">${u.role.toUpperCase()}</span>
            </div>
          </div>`;
      }
      return `
        <div class="admin-row">
          <div>
            <strong>${escapeHtml(u.name)}</strong> (${escapeHtml(u.department)}) — Year ${u.level}, Sem ${u.currentSemester || 1}
            <span class="badge badge-green">GPA: ${Number(u.gpa || 0).toFixed(2)}</span>
            <div class="muted">Completed: ${(u.pastGrades || []).map((g) => `${g.code}(${g.grade})`).join(", ") || "None"}</div>
          </div>
          <div class="actions">
            <select class="adm-yr" data-id="${u.id}" data-dept="${escapeHtml(u.department)}" style="width:95px;">${yearOptsHtml(u.level)}</select>
            <select class="adm-sem" data-id="${u.id}" style="width:90px;">
              <option value="1" ${(u.currentSemester || 1) === 1 ? "selected" : ""}>Sem 1</option>
              <option value="2" ${u.currentSemester === 2 ? "selected" : ""}>Sem 2</option>
            </select>
            <select class="adm-sub" data-id="${u.id}" style="width:230px;">
              ${buildEligibleCourseOptions(u.department, u.level)}
            </select>
            <select class="adm-grd" data-id="${u.id}" style="width:110px;">${gradeOptions}</select>
            <button class="btn btn-primary adm-save-grade" data-id="${u.id}">Update</button>
          </div>
        </div>`;
    })
    .join("");

  usersContainer.querySelectorAll(".adm-yr").forEach((yrSel) =>
    yrSel.addEventListener("change", () => {
      const id = yrSel.dataset.id;
      const subSel = usersContainer.querySelector(`.adm-sub[data-id="${id}"]`);
      if (subSel) {
        subSel.innerHTML = buildEligibleCourseOptions(yrSel.dataset.dept, yrSel.value);
      }
    })
  );

  usersContainer.querySelectorAll(".adm-save-grade").forEach((btn) =>
    btn.addEventListener("click", () => {
      const id = btn.dataset.id;
      const level = usersContainer.querySelector(`.adm-yr[data-id="${id}"]`).value;
      const currentSemester = usersContainer.querySelector(`.adm-sem[data-id="${id}"]`).value;
      const code = usersContainer.querySelector(`.adm-sub[data-id="${id}"]`).value;
      const grade = usersContainer.querySelector(`.adm-grd[data-id="${id}"]`).value;
      handlers.onUpdateStudentAcademic(id, { level, currentSemester, code, grade });
    })
  );

  const logsContainer = document.getElementById("adminLogsList");
  logsContainer.innerHTML = logs.length
    ? logs
      .map(
        (l) => `
        <div class="log-item">
          <div>
            <span class="badge badge-navy">${escapeHtml(l.action)}</span>
            <strong>${escapeHtml(l.actorName)}</strong> (${escapeHtml(l.actorRole)}) — ${escapeHtml(l.details)}
          </div>
          <small class="muted">${new Date(l.timestamp).toLocaleString()}</small>
        </div>`
      )
      .join("")
    : `<p class="muted">No activity logs recorded yet for this faculty.</p>`;
}

export function renderUniversityPrincipalDashboard(overview, filterFacultyId = "ALL") {
  const stats = overview.facultyStats || [];
  const totalStudents = stats.reduce((s, f) => s + f.studentCount, 0);
  const totalProfs = stats.reduce((s, f) => s + f.professorCount, 0);
  const totalCourses = stats.reduce((s, f) => s + f.courseCount, 0);
  const totalVerified = stats.reduce((s, f) => s + f.verifiedAchievements, 0);

  document.getElementById("uniKpiStrip").innerHTML = `
    <div class="kpi-box"><span>Total PSU Students</span><strong>${totalStudents}</strong></div>
    <div class="kpi-box"><span>Faculty Professors</span><strong>${totalProfs}</strong></div>
    <div class="kpi-box"><span>University Subjects</span><strong>${totalCourses}</strong></div>
    <div class="kpi-box"><span>Verified Student Records</span><strong>${totalVerified}</strong></div>
  `;

  document.getElementById("uniFacultiesTable").innerHTML = `
    <table class="report-table">
      <thead>
        <tr>
          <th>PSU Faculty</th>
          <th>Faculty Dean</th>
          <th>Students</th>
          <th>Professors</th>
          <th>Subjects (Assigned)</th>
          <th>Avg GPA</th>
        </tr>
      </thead>
      <tbody>
        ${stats
      .map(
        (f) => `
          <tr>
            <td><strong>${escapeHtml(f.name)}</strong></td>
            <td>${escapeHtml(f.deanName)}<br/><small class="muted">${escapeHtml(f.deanEmail)}</small></td>
            <td>${f.studentCount}</td>
            <td>${f.professorCount}</td>
            <td>${f.courseCount} (${f.assignedCourseCount} claimed)</td>
            <td><span class="badge badge-green">${f.avgGpa.toFixed(2)}</span></td>
          </tr>`
      )
      .join("")}
      </tbody>
    </table>
  `;

  const rosterUsers = (overview.users || []).filter(
    (u) =>
      (u.role === "student" || u.role === "professor") &&
      (filterFacultyId === "ALL" || u.facultyId === filterFacultyId)
  );

  document.getElementById("uniRosterTable").innerHTML = rosterUsers.length
    ? `
      <table class="report-table">
        <thead><tr><th>Name</th><th>Role</th><th>Faculty</th><th>Department</th><th>Standing</th></tr></thead>
        <tbody>
          ${rosterUsers
      .map(
        (u) => `
            <tr>
              <td><strong>${escapeHtml(u.name)}</strong><br/><small class="muted">${escapeHtml(u.email)}</small></td>
              <td><span class="badge badge-navy">${u.role.toUpperCase()}</span></td>
              <td>${escapeHtml(u.facultyName)}</td>
              <td>${escapeHtml(u.department)}</td>
              <td>${u.role === "student" ? `Year ${u.level} • GPA ${Number(u.gpa || 0).toFixed(2)}` : `Year ${u.assignedLevel} Reviewer`}</td>
            </tr>`
      )
      .join("")}
        </tbody>
      </table>`
    : `<p class="muted" style="margin-top:0.75rem;">No students or professors registered under this filter yet.</p>`;

  const logs = overview.logs || [];
  document.getElementById("uniLogsList").innerHTML = logs.length
    ? logs
      .map(
        (l) => `
        <div class="log-item">
          <div>
            <span class="badge badge-emerald">${escapeHtml(l.facultyId.toUpperCase())}</span>
            <span class="badge badge-navy">${escapeHtml(l.action)}</span>
            <strong>${escapeHtml(l.actorName)}</strong> — ${escapeHtml(l.details)}
          </div>
          <small class="muted">${new Date(l.timestamp).toLocaleString()}</small>
        </div>`
      )
      .join("")
    : `<p class="muted">No university logs recorded yet.</p>`;
}