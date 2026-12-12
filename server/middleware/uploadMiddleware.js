const path = require("path");
const fs = require("fs/promises");
const crypto = require("crypto");
const multer = require("multer");
const sharp = require("sharp");
const approvedLists = require("../data/approvedLists.json");

const UPLOAD_DIR = path.join(__dirname, "../uploads");

const IMAGE_MIMES = ["image/jpeg", "image/png", "image/webp"];
const DOC_MIMES = {
    "application/pdf": ".pdf",
    "application/msword": ".doc",
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document": ".docx",
    "application/vnd.ms-powerpoint": ".ppt",
    "application/vnd.openxmlformats-officedocument.presentationml.presentation": ".pptx"
};

const upload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: approvedLists.limits.docMaxBytes },
    fileFilter: (req, file, cb) => {
        if (IMAGE_MIMES.includes(file.mimetype) || DOC_MIMES[file.mimetype]) {
            cb(null, true);
        } else {
            cb(new Error("Allowed formats: JPG, PNG, WebP, PDF, DOC, DOCX, PPT, PPTX."));
        }
    }
});

async function processUpload(req, res, next) {
    if (!req.file) return next();

    try {
        await fs.mkdir(UPLOAD_DIR, { recursive: true });
        const uniqueName = crypto.randomUUID();

        if (IMAGE_MIMES.includes(req.file.mimetype)) {
            let quality = 82;
            let buffer = await sharp(req.file.buffer)
                .resize({ width: 1280, withoutEnlargement: true })
                .webp({ quality })
                .toBuffer();

            while (buffer.length > approvedLists.limits.imageMaxBytes && quality > 30) {
                quality -= 15;
                buffer = await sharp(req.file.buffer)
                    .resize({ width: 1024, withoutEnlargement: true })
                    .webp({ quality })
                    .toBuffer();
            }

            if (buffer.length > approvedLists.limits.imageMaxBytes) {
                return res.status(400).json({ error: "Compressed image still exceeds 500 KB." });
            }

            const fileName = `${uniqueName}.webp`;
            await fs.writeFile(path.join(UPLOAD_DIR, fileName), buffer);
            req.uploadedAttachment = {
                attachmentUrl: `/uploads/${fileName}`,
                attachmentType: "image",
                attachmentName: req.file.originalname
            };
            return next();
        }

        const ext = DOC_MIMES[req.file.mimetype];
        if (ext === ".pdf") {
            const header = req.file.buffer.subarray(0, 5).toString("utf-8");
            if (header !== "%PDF-") {
                return res.status(400).json({ error: "Corrupted or invalid PDF file." });
            }
        }

        const fileName = `${uniqueName}${ext}`;
        await fs.writeFile(path.join(UPLOAD_DIR, fileName), req.file.buffer);
        req.uploadedAttachment = {
            attachmentUrl: `/uploads/${fileName}`,
            attachmentType: ext === ".pdf" ? "pdf" : "document",
            attachmentName: req.file.originalname
        };
        return next();
    } catch {
        return res.status(500).json({ error: "Failed to process uploaded file." });
    }
}

function handleRecordUpload(req, res, next) {
    upload.single("attachment")(req, res, (err) => {
        if (err) return res.status(400).json({ error: err.message });
        processUpload(req, res, next);
    });
}

module.exports = { handleRecordUpload };