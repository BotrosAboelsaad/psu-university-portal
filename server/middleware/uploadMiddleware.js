const path = require("path");
const os = require("os");
const fs = require("fs/promises");
const crypto = require("crypto");
const multer = require("multer");
const sharp = require("sharp");
const approvedLists = require("../data/approvedLists.json");

const UPLOADS_DIR = path.join(os.tmpdir(), "psu-uploads");
const IMAGE_MIMES = new Set(["image/jpeg", "image/png", "image/webp"]);
const PDF_MIME = "application/pdf";

const recordUpload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: approvedLists.limits?.fileMaxBytes || 8 * 1024 * 1024 },
    fileFilter: (req, file, cb) => {
        if (!IMAGE_MIMES.has(file.mimetype) && file.mimetype !== PDF_MIME) {
            return cb(new Error("Only JPG, PNG, WebP images and PDF documents are accepted."));
        }
        cb(null, true);
    }
}).single("attachment");

const avatarUpload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: 4 * 1024 * 1024 },
    fileFilter: (req, file, cb) => {
        if (!IMAGE_MIMES.has(file.mimetype)) {
            return cb(new Error("Profile picture must be a JPG, PNG, or WebP image (max 4 MB)."));
        }
        cb(null, true);
    }
}).single("avatar");

function handleRecordUpload(req, res, next) {
    recordUpload(req, res, async (err) => {
        if (err instanceof multer.MulterError && err.code === "LIMIT_FILE_SIZE") {
            return res.status(400).json({ error: "Attachment exceeds the 8 MB maximum limit." });
        }
        if (err) return res.status(400).json({ error: err.message });
        if (!req.file) return next();

        try {
            await fs.mkdir(UPLOADS_DIR, { recursive: true });

            if (IMAGE_MIMES.has(req.file.mimetype)) {
                const filename = `${crypto.randomUUID()}.webp`;
                await sharp(req.file.buffer)
                    .rotate()
                    .resize({ width: 1200, withoutEnlargement: true })
                    .webp({ quality: 82 })
                    .toFile(path.join(UPLOADS_DIR, filename));

                req.uploadedAttachment = {
                    attachmentUrl: `/uploads/${filename}`,
                    attachmentType: "image",
                    attachmentName: req.file.originalname
                };
                return next();
            }

            if (req.file.buffer.subarray(0, 5).toString("ascii") !== "%PDF-") {
                return res.status(400).json({ error: "Invalid or corrupted PDF file." });
            }

            const filename = `${crypto.randomUUID()}.pdf`;
            await fs.writeFile(path.join(UPLOADS_DIR, filename), req.file.buffer);

            req.uploadedAttachment = {
                attachmentUrl: `/uploads/${filename}`,
                attachmentType: "pdf",
                attachmentName: req.file.originalname
            };
            next();
        } catch (processErr) {
            console.error("Attachment error:", processErr);
            res.status(500).json({ error: "Unable to process uploaded image or PDF." });
        }
    });
}

function handleAvatarUpload(req, res, next) {
    avatarUpload(req, res, async (err) => {
        if (err instanceof multer.MulterError && err.code === "LIMIT_FILE_SIZE") {
            return res.status(400).json({ error: "Profile picture must be 4 MB or less." });
        }
        if (err) return res.status(400).json({ error: err.message });
        if (!req.file) return res.status(400).json({ error: "Please select an image file first." });

        try {
            await fs.mkdir(UPLOADS_DIR, { recursive: true });
            const filename = `avatar-${crypto.randomUUID()}.webp`;
            await sharp(req.file.buffer)
                .rotate()
                .resize(320, 320, { fit: "cover" })
                .webp({ quality: 85 })
                .toFile(path.join(UPLOADS_DIR, filename));

            req.uploadedAvatarUrl = `/uploads/${filename}`;
            next();
        } catch (processErr) {
            console.error("Avatar processing error:", processErr);
            res.status(500).json({ error: "Unable to process profile picture." });
        }
    });
}

module.exports = { handleRecordUpload, handleAvatarUpload, UPLOADS_DIR };