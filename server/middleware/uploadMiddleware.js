const path = require("path");
const os = require("os");
const fs = require("fs/promises");
const crypto = require("crypto");
const multer = require("multer");
const sharp = require("sharp");
const approvedLists = require("../data/approvedLists.json");

const UPLOADS_DIR = path.join(os.tmpdir(), "psu-uploads");

const IMAGE_MIMES = ["image/jpeg", "image/png", "image/webp"];
const DOC_MIMES = [
    "application/pdf",
    "application/msword",
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    "application/vnd.ms-powerpoint",
    "application/vnd.openxmlformats-officedocument.presentationml.presentation"
];
const ALL_ALLOWED_MIMES = [...IMAGE_MIMES, ...DOC_MIMES];

const upload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: approvedLists.limits?.docMaxBytes || 10 * 1024 * 1024 },
    fileFilter: (req, file, cb) => {
        if (!ALL_ALLOWED_MIMES.includes(file.mimetype)) {
            return cb(new Error("Allowed formats: JPG, PNG, WebP, PDF, DOC/DOCX, or PPT/PPTX."));
        }
        cb(null, true);
    }
}).single("attachment");

function handleRecordUpload(req, res, next) {
    upload(req, res, async (err) => {
        if (err instanceof multer.MulterError && err.code === "LIMIT_FILE_SIZE") {
            return res.status(400).json({ error: "Attachment exceeds the 10 MB maximum size." });
        }
        if (err) {
            return res.status(400).json({ error: err.message });
        }
        if (!req.file) return next();

        try {
            // Ensure server/uploads exists in fresh cloud containers
            await fs.mkdir(UPLOADS_DIR, { recursive: true });

            const isImage = IMAGE_MIMES.includes(req.file.mimetype);

            if (isImage) {
                const filename = `${crypto.randomUUID()}.webp`;
                const outputPath = path.join(UPLOADS_DIR, filename);

                await sharp(req.file.buffer)
                    .rotate()
                    .resize({ width: 1200, withoutEnlargement: true })
                    .webp({ quality: 80 })
                    .toFile(outputPath);

                req.uploadedAttachment = {
                    attachmentUrl: `/uploads/${filename}`,
                    attachmentType: "image",
                    attachmentName: req.file.originalname
                };
                return next();
            }

            if (req.file.mimetype === "application/pdf") {
                const header = req.file.buffer.subarray(0, 5).toString("ascii");
                if (header !== "%PDF-") {
                    return res.status(400).json({ error: "Invalid or corrupted PDF file." });
                }
            }

            const safeExt = path.extname(req.file.originalname).toLowerCase() || ".bin";
            const filename = `${crypto.randomUUID()}${safeExt}`;
            const outputPath = path.join(UPLOADS_DIR, filename);

            await fs.writeFile(outputPath, req.file.buffer);

            req.uploadedAttachment = {
                attachmentUrl: `/uploads/${filename}`,
                attachmentType: "document",
                attachmentName: req.file.originalname
            };
            next();
        } catch (processErr) {
            console.error("Attachment processing error:", processErr);
            res.status(500).json({ error: `Failed to process the file: ${processErr.message}` });
        }
    });
}

module.exports = { handleRecordUpload };