# Port Said University (PSU) — Academic Transcript & Student Competency Portal

A full-stack web platform built for **Port Said University** connecting all **14 faculties**, undergraduate students, teaching professors, faculty deans, and central university leadership.

---

## Core Features

* **14 Port Said University Faculties:** Supports Engineering, Medicine, Pharmacy, Physical Therapy, Dentistry, Science, Commerce, Management Technology & Information Systems, Education, Specific Education, Arts, Law, Nursing, and Physical Education—each with its own academic years (4 or 5), departments, and predefined Year 1–5 / Semester 1–2 curricula.
* **Four-Tier Role-Based Access Control:**
  * **Students:** Prerequisite- and GPA-gated semester subject registration (up to 18 credit hours), official printable academic & competency transcript report, and multi-format achievement submissions (`JPG`, `PNG`, `WebP`, `PDF`, `DOC/DOCX`, `PPT/PPTX`).
  * **Professors:** Multi-subject teaching selection across any academic year in their faculty (with exclusive lock so only one professor teaches a claimed subject) and year-specific verification of pending student achievements.
  * **Faculty Deans / Principals (`faculty_principal`):** Pre-defined faculty administrators who add/edit subjects, set credit hours and prerequisites, record student past-year grades (auto-recalculating cumulative GPA), and audit faculty logs.
  * **University Principal (`university_principal`):** Read-only executive oversight across all 14 faculties (student/professor rosters, GPA statistics, activity logs) plus live campus news publishing.
* **Security & Validation:** JWT authentication, `bcryptjs` password hashing, strict domain whitelisting for social/portfolio links, automated image compression (`Sharp`), PDF signature verification, and atomic `.json` file storage designed for seamless migration to MongoDB or PostgreSQL.

---

## Project Structure

```text
Web-Project/
├── client/                     # Frontend (HTML5, CSS3, Modular Vanilla JS)
│   ├── index.html
│   ├── css/styles.css
│   └── js/
│       ├── api.js
│       ├── validator.js
│       ├── ui.js
│       └── app.js
├── server/                     # Backend REST API (Node.js + Express)
│   ├── config/seedPrincipals.js
│   ├── controllers/
│   ├── data/                   # JSON data stores & predefined curricula
│   ├── middleware/
│   ├── repositories/           # Isolated data-access layer
│   ├── routes/
│   ├── uploads/
│   ├── .env
│   ├── package.json
│   └── server.js
├── .gitignore
└── README.md