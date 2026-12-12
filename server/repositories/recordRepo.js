const path = require("path");
const crypto = require("crypto");
const { readJson, writeJson } = require("./jsonStore");

const FILE_PATH = path.join(__dirname, "../data/records.json");

async function getRecordsByFaculty(facultyId) {
    const records = await readJson(FILE_PATH, []);
    return records
        .filter((r) => r.facultyId === facultyId)
        .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
}

async function getRecordsByStudent(studentId) {
    const records = await readJson(FILE_PATH, []);
    return records
        .filter((r) => r.studentId === studentId)
        .sort((a, b) => new Date(b.date) - new Date(a.date));
}

async function getPendingRecordsByFacultyAndLevel(facultyId, level) {
    const records = await readJson(FILE_PATH, []);
    return records
        .filter(
            (r) =>
                r.facultyId === facultyId &&
                r.status === "pending" &&
                Number(r.studentLevel) === Number(level)
        )
        .sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt));
}

async function getRecordById(id) {
    const records = await readJson(FILE_PATH, []);
    return records.find((r) => r.id === id) || null;
}

async function createRecord(data) {
    const records = await readJson(FILE_PATH, []);
    const newRecord = {
        id: crypto.randomUUID(),
        facultyId: data.facultyId,
        facultyName: data.facultyName,
        department: data.department,
        studentId: data.studentId,
        studentName: data.studentName,
        studentLevel: data.studentLevel,
        category: data.category,
        title: data.title,
        description: data.description,
        skills: data.skills || [],
        date: data.date,
        attachmentUrl: data.attachmentUrl || null,
        attachmentType: data.attachmentType || null,
        attachmentName: data.attachmentName || null,
        status: "pending",
        reviewNote: "",
        reviewedBy: null,
        createdAt: new Date().toISOString()
    };
    records.push(newRecord);
    await writeJson(FILE_PATH, records);
    return newRecord;
}

async function updateRecord(id, updates) {
    const records = await readJson(FILE_PATH, []);
    const idx = records.findIndex((r) => r.id === id);
    if (idx === -1) return null;

    records[idx] = {
        ...records[idx],
        ...updates,
        id: records[idx].id,
        studentId: records[idx].studentId,
        facultyId: records[idx].facultyId
    };
    await writeJson(FILE_PATH, records);
    return records[idx];
}

async function deleteRecord(id) {
    const records = await readJson(FILE_PATH, []);
    const idx = records.findIndex((r) => r.id === id);
    if (idx === -1) return null;

    const [deleted] = records.splice(idx, 1);
    await writeJson(FILE_PATH, records);
    return deleted;
}

module.exports = {
    getRecordsByFaculty,
    getRecordsByStudent,
    getPendingRecordsByFacultyAndLevel,
    getRecordById,
    createRecord,
    updateRecord,
    deleteRecord
};