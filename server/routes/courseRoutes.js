const express = require("express");
const { requireAuth, authorizeRoles } = require("../middleware/authMiddleware");
const {
    getCourseCatalog,
    registerSemesterCourses,
    claimSubjectProfessor,
    releaseSubjectProfessor,
    createSubjectDean,
    updateSubjectDean,
    deleteSubjectDean,
    getFacultyLogsDean,
    publishUniversityNews
} = require("../controllers/courseController");

const router = express.Router();

router.get("/", requireAuth, getCourseCatalog);
router.post("/register", requireAuth, authorizeRoles("student"), registerSemesterCourses);

// Professor exclusive subject selection
router.post("/:code/claim", requireAuth, authorizeRoles("professor"), claimSubjectProfessor);
router.post(
    "/:code/release",
    requireAuth,
    authorizeRoles("professor", "faculty_principal"),
    releaseSubjectProfessor
);

// Faculty Dean curriculum & logs
router.post("/", requireAuth, authorizeRoles("faculty_principal"), createSubjectDean);
router.put("/:code", requireAuth, authorizeRoles("faculty_principal"), updateSubjectDean);
router.delete("/:code", requireAuth, authorizeRoles("faculty_principal"), deleteSubjectDean);
router.get("/dean/logs", requireAuth, authorizeRoles("faculty_principal"), getFacultyLogsDean);

// University Principal news publishing
router.post("/university/news", requireAuth, authorizeRoles("university_principal"), publishUniversityNews);

module.exports = router;