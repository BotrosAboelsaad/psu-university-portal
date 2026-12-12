const express = require("express");
const { requireAuth, authorizeRoles } = require("../middleware/authMiddleware");
const { handleRecordUpload } = require("../middleware/uploadMiddleware");
const { validateRecordInput } = require("../middleware/validateInput");
const {
    listRecords,
    listPendingForReview,
    createMyRecord,
    updateMyRecord,
    reviewRecord,
    deleteMyRecord
} = require("../controllers/recordController");

const router = express.Router();
router.get("/", requireAuth, listRecords);
router.get(
    "/pending",
    requireAuth,
    authorizeRoles("professor", "faculty_principal"),
    listPendingForReview
);
router.post(
    "/",
    requireAuth,
    authorizeRoles("student"),
    handleRecordUpload,
    validateRecordInput,
    createMyRecord
);
router.put(
    "/:id",
    requireAuth,
    authorizeRoles("student"),
    handleRecordUpload,
    validateRecordInput,
    updateMyRecord
);
router.patch(
    "/:id/review",
    requireAuth,
    authorizeRoles("professor", "faculty_principal"),
    reviewRecord
);
router.delete("/:id", requireAuth, authorizeRoles("student"), deleteMyRecord);

module.exports = router;