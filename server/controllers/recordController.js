const fs = require("fs/promises");
const path = require("path");
const recordRepo = require("../repositories/recordRepo");
const studentRepo = require("../repositories/studentRepo");
const os = require("os");
async function removeFileIfExists(attachmentUrl) {
    if (!attachmentUrl) return;
    const filename = path.basename(attachmentUrl);
    const fullPath = path.join(os.tmpdir(), "psu-uploads", filename);
    await fs.unlink(fullPath).catch(() => { });
}

async function listRecords(req, res) {
    if (req.user.role === "faculty_principal") {
        const all = await recordRepo.getRecordsByFaculty(req.user.facultyId);
        return res.json(all);
    }
    const records = await recordRepo.getRecordsByStudent(req.user.id);
    res.json(records);
}

async function listPendingForReview(req, res) {
    if (req.user.role === "faculty_principal") {
        const all = await recordRepo.getRecordsByFaculty(req.user.facultyId);
        return res.json(all.filter((r) => r.status === "pending"));
    }
    const prof = await studentRepo.findById(req.user.id);
    const pending = await recordRepo.getPendingRecordsByFacultyAndLevel(
        prof.facultyId,
        prof.assignedLevel
    );
    res.json(pending);
}

async function createMyRecord(req, res) {
    const student = await studentRepo.findById(req.user.id);
    const payload = {
        ...req.validatedRecord,
        facultyId: student.facultyId,
        facultyName: student.facultyName,
        department: student.department,
        studentId: student.id,
        studentName: student.name,
        studentLevel: student.level,
        attachmentUrl: req.uploadedAttachment?.attachmentUrl || null,
        attachmentType: req.uploadedAttachment?.attachmentType || null,
        attachmentName: req.uploadedAttachment?.attachmentName || null
    };
    const created = await recordRepo.createRecord(payload);
    res.status(201).json(created);
}

async function updateMyRecord(req, res) {
    const existing = await recordRepo.getRecordById(req.params.id);
    if (!existing) return res.status(404).json({ error: "Record not found." });
    if (existing.studentId !== req.user.id) {
        return res.status(403).json({ error: "Not authorized to edit this record." });
    }

    const updates = {
        ...req.validatedRecord,
        status: "pending",
        reviewNote: "",
        reviewedBy: null
    };

    if (req.uploadedAttachment) {
        await removeFileIfExists(existing.attachmentUrl);
        updates.attachmentUrl = req.uploadedAttachment.attachmentUrl;
        updates.attachmentType = req.uploadedAttachment.attachmentType;
        updates.attachmentName = req.uploadedAttachment.attachmentName;
    }

    const updated = await recordRepo.updateRecord(req.params.id, updates);
    res.json(updated);
}

async function reviewRecord(req, res) {
    const { decision, reviewNote = "" } = req.body;
    if (!["approved", "rejected"].includes(decision)) {
        return res.status(400).json({ error: "Decision must be 'approved' or 'rejected'." });
    }

    const record = await recordRepo.getRecordById(req.params.id);
    if (!record) return res.status(404).json({ error: "Record not found." });

    const reviewer = await studentRepo.findById(req.user.id);
    if (record.facultyId !== reviewer.facultyId) {
        return res.status(403).json({ error: "You can only verify records within your own faculty." });
    }
    if (
        req.user.role === "professor" &&
        Number(record.studentLevel) !== Number(reviewer.assignedLevel)
    ) {
        return res.status(403).json({
            error: `You can only verify submissions from Year ${reviewer.assignedLevel} students.`
        });
    }

    const updated = await recordRepo.updateRecord(req.params.id, {
        status: decision,
        reviewNote: reviewNote.trim(),
        reviewedBy: reviewer.name
    });
    res.json(updated);
}

async function deleteMyRecord(req, res) {
    const existing = await recordRepo.getRecordById(req.params.id);
    if (!existing) return res.status(404).json({ error: "Record not found." });
    if (existing.studentId !== req.user.id) {
        return res.status(403).json({ error: "Not authorized to delete this record." });
    }

    await removeFileIfExists(existing.attachmentUrl);
    await recordRepo.deleteRecord(req.params.id);
    res.json({ message: "Record deleted." });
}

module.exports = {
    listRecords,
    listPendingForReview,
    createMyRecord,
    updateMyRecord,
    reviewRecord,
    deleteMyRecord
};