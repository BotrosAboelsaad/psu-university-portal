require("dotenv").config();
const path = require("path");
const express = require("express");
const cors = require("cors");

const approvedLists = require("./data/approvedLists.json");
const faculties = require("./data/faculties.json");
const courseRepo = require("./repositories/courseRepo");
const { ensurePrincipalsSeeded } = require("./config/seedPrincipals");

const authRoutes = require("./routes/authRoutes");
const profileRoutes = require("./routes/profileRoutes");
const recordRoutes = require("./routes/recordRoutes");
const courseRoutes = require("./routes/courseRoutes");
const os = require("os");
const app = express();
app.use(cors());
app.use(express.json());

app.use("/uploads", express.static(path.join(os.tmpdir(), "psu-uploads")));
app.use(express.static(path.join(__dirname, "public")));

app.get("/api/config", async (req, res) => {
    const [allCourses, news] = await Promise.all([
        courseRepo.getAllCourses(),
        courseRepo.getAllNews()
    ]);
    res.json({
        ...approvedLists,
        faculties,
        publicCourses: allCourses,
        news
    });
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
        console.log(`University Principal: president@psu.edu.eg / University@2026`);
        console.log(`Faculty Deans: dean.[code]@psu.edu.eg / Dean@2026`);
    });
});
