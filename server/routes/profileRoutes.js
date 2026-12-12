const express = require("express");
const { requireAuth, authorizeRoles } = require("../middleware/authMiddleware");
const { validateProfileInput } = require("../middleware/validateInput");
const {
    getMyProfile,
    updateMyProfile,
    listUsersByFacultyDean,
    upsertStudentGradeDean,
    getUniversityOverview
} = require("../controllers/profileController");

const router = express.Router();
router.get("/", requireAuth, getMyProfile);
router.put("/", requireAuth, validateProfileInput, updateMyProfile);

// Faculty Dean (Local Faculty Control)
router.get("/dean/users", requireAuth, authorizeRoles("faculty_principal"), listUsersByFacultyDean);
router.put(
    "/dean/students/:id/academic",
    requireAuth,
    authorizeRoles("faculty_principal"),
    upsertStudentGradeDean
);

// University Principal (Read-Only All-University Oversight)
router.get(
    "/university/overview",
    requireAuth,
    authorizeRoles("university_principal"),
    getUniversityOverview
);

module.exports = router;