require("dotenv").config();
const path = require("path");
const fs = require("fs");
const express = require("express");
const cors = require("cors");

const approvedLists = require("./data/approvedLists.json");
const faculties = require("./data/faculties.json");
const courseRepo = require("./repositories/courseRepo");
const { ensurePrincipalsSeeded } = require("./config/seedPrincipals");
const { UPLOADS_DIR } = require("./middleware/uploadMiddleware");

const authRoutes = require("./routes/authRoutes");
const profileRoutes = require("./routes/profileRoutes");
const recordRoutes = require("./routes/recordRoutes");
const courseRoutes = require("./routes/courseRoutes");

fs.mkdirSync(UPLOADS_DIR, { recursive: true });

const app = express();
app.use(cors());
app.use(express.json());

// Serve uploaded images & PDFs inline with proper headers
app.use(
    "/uploads",
    express.static(UPLOADS_DIR, {
        setHeaders: (res, filePath) => {
            res.setHeader("Content-Disposition", "inline");
            if (filePath.endsWith(".pdf")) res.setHeader("Content-Type", "application/pdf");
            if (filePath.endsWith(".webp")) res.setHeader("Content-Type", "image/webp");
        }
    })
);

app.use(express.static(path.join(__dirname, "public")));

app.get("/api/config", async (req, res) => {
    const [allCourses, news] = await Promise.all([
        courseRepo.getAllCourses(),
        courseRepo.getAllNews()
    ]);
    res.json({ ...approvedLists, faculties, publicCourses: allCourses, news });
});

app.use("/api/auth", authRoutes);
app.use("/api/profile", profileRoutes);
app.use("/api/records", recordRoutes);
app.use("/api/courses", courseRoutes);

app.get("/", (req, res) => {
    res.sendFile(path.join(__dirname, "public", "index.html"));
});

const PORT = process.env.PORT || 5000;

ensurePrincipalsSeeded().then(() => {
    app.listen(PORT, () => {
        console.log(`Port Said University Portal running at http://localhost:${PORT}`);
    });
});