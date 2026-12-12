const bcrypt = require("bcryptjs");
const faculties = require("../data/faculties.json");
const studentRepo = require("../repositories/studentRepo");

async function ensurePrincipalsSeeded() {
    // 1. University-Wide General Principal (Read-Only Oversight + University News)
    const uniEmail = "president@psu.edu.eg";
    const existingUni = await studentRepo.findByEmail(uniEmail);
    if (!existingUni) {
        const uniHash = await bcrypt.hash("University@2026", 10);
        await studentRepo.createPredefinedAccount({
            name: "Prof. Dr. Sherif Saleh (University Principal)",
            email: uniEmail,
            passwordHash: uniHash,
            role: "university_principal",
            facultyId: "university",
            facultyName: "Port Said University — Central Administration",
            department: "University Presidency Office"
        });
    }

    // 2. 14 Faculty Deans / Principals (Full Local Control per Faculty)
    const deanHash = await bcrypt.hash("Dean@2026", 10);
    for (const fac of faculties) {
        const existingDean = await studentRepo.findByEmail(fac.deanEmail);
        if (!existingDean) {
            await studentRepo.createPredefinedAccount({
                name: fac.deanName,
                email: fac.deanEmail,
                passwordHash: deanHash,
                role: "faculty_principal",
                facultyId: fac.id,
                facultyName: fac.name,
                department: "Dean & Faculty Council Office"
            });
        }
    }
}

module.exports = { ensurePrincipalsSeeded };