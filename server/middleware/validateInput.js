const approvedLists = require("../data/approvedLists.json");
const faculties = require("../data/faculties.json");

const EMAIL_REGEX = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;
const STRONG_PASSWORD_REGEX = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d).{8,}$/;

function validateRegistrationInput(req, res, next) {
    const { name, email, password, role = "student", facultyId, department, level, assignedLevel } = req.body;

    // Never permit public signup as Principal (admin)
    if (!approvedLists.publicRoles.includes(role)) {
        return res.status(403).json({
            error: "Principal accounts are pre-assigned by Port Said University and cannot be created via public registration."
        });
    }

    const faculty = faculties.find((f) => f.id === facultyId);
    if (!faculty) {
        return res.status(400).json({ error: "Please select a valid Port Said University faculty." });
    }

    if (!department || !faculty.departments.includes(department)) {
        return res.status(400).json({ error: "Please select a valid department within your chosen faculty." });
    }

    if (!name || name.trim().length < 3 || name.trim().length > 60) {
        return res.status(400).json({ error: "Full name must be between 3 and 60 characters." });
    }

    if (!email || !EMAIL_REGEX.test(email.trim())) {
        return res.status(400).json({ error: "Please enter a valid academic email address." });
    }

    if (!password || !STRONG_PASSWORD_REGEX.test(password)) {
        return res.status(400).json({
            error: "Password must be at least 8 characters with 1 uppercase letter, 1 lowercase letter, and 1 number."
        });
    }

    if (role === "student") {
        const lvl = Number(level);
        if (!Number.isInteger(lvl) || lvl < 1 || lvl > faculty.years) {
            return res.status(400).json({
                error: `${faculty.name} academic years range from 1 to ${faculty.years}.`
            });
        }
    }

    if (role === "professor") {
        const aLvl = Number(assignedLevel);
        if (!Number.isInteger(aLvl) || aLvl < 1 || aLvl > faculty.years) {
            return res.status(400).json({
                error: `Supervising year must be between 1 and ${faculty.years} for ${faculty.name}.`
            });
        }
    }

    next();
}

function isAllowedUrl(rawUrl, allowAnyHttpsPortfolio = false) {
    if (!rawUrl || !rawUrl.trim()) return true;
    try {
        const parsed = new URL(rawUrl.trim());
        if (parsed.protocol !== "https:" && parsed.protocol !== "http:") return false;
        if (allowAnyHttpsPortfolio && parsed.protocol === "https:") return true;

        const host = parsed.hostname.replace(/^www\./, "").toLowerCase();
        return approvedLists.allowedDomains.some(
            (domain) => host === domain || host.endsWith(`.${domain}`)
        );
    } catch {
        return false;
    }
}

function validateRecordInput(req, res, next) {
    const { category, title, description, date } = req.body;
    let { skills } = req.body;

    if (!approvedLists.categories.includes(category)) {
        return res.status(400).json({ error: "Invalid achievement category selected." });
    }

    if (!title || title.trim().length < 3 || title.trim().length > approvedLists.limits.titleMax) {
        return res.status(400).json({
            error: `Title must be between 3 and ${approvedLists.limits.titleMax} characters.`
        });
    }

    if (description && description.length > approvedLists.limits.descriptionMax) {
        return res.status(400).json({
            error: `Description cannot exceed ${approvedLists.limits.descriptionMax} characters.`
        });
    }

    if (!date || Number.isNaN(Date.parse(date))) {
        return res.status(400).json({ error: "Valid achievement date is required." });
    }

    if (typeof skills === "string") {
        try {
            skills = JSON.parse(skills);
        } catch {
            skills = skills.split(",").map((s) => s.trim()).filter(Boolean);
        }
    }

    if (!Array.isArray(skills)) skills = [];
    if (skills.length > approvedLists.limits.maxSkillsPerRecord) {
        return res.status(400).json({
            error: `Select up to ${approvedLists.limits.maxSkillsPerRecord} skills.`
        });
    }

    const invalidSkill = skills.find((s) => !approvedLists.skills.includes(s));
    if (invalidSkill) {
        return res.status(400).json({ error: `Unapproved skill detected: ${invalidSkill}` });
    }

    req.validatedRecord = {
        category,
        title: title.trim(),
        description: (description || "").trim(),
        skills,
        date
    };
    next();
}

function validateProfileInput(req, res, next) {
    const { name, level, department, bio, socialLinks = {} } = req.body;

    if (!name || name.trim().length < 3 || name.trim().length > 60) {
        return res.status(400).json({ error: "Name must be 3–60 characters." });
    }

    if (bio && bio.length > approvedLists.limits.bioMax) {
        return res.status(400).json({
            error: `Bio cannot exceed ${approvedLists.limits.bioMax} characters.`
        });
    }

    if (
        !isAllowedUrl(socialLinks.linkedin) ||
        !isAllowedUrl(socialLinks.github) ||
        !isAllowedUrl(socialLinks.behance) ||
        !isAllowedUrl(socialLinks.portfolio, true)
    ) {
        return res.status(400).json({
            error: "One or more social URLs are invalid or from an unapproved platform."
        });
    }

    const updates = {
        name: name.trim(),
        bio: (bio || "").trim(),
        socialLinks: {
            linkedin: (socialLinks.linkedin || "").trim(),
            github: (socialLinks.github || "").trim(),
            behance: (socialLinks.behance || "").trim(),
            portfolio: (socialLinks.portfolio || "").trim()
        }
    };

    if (department) updates.department = department;
    if (level !== undefined && level !== null && level !== "") {
        updates.level = Number(level);
    }

    req.validatedProfile = updates;
    next();
}

module.exports = { validateRegistrationInput, validateRecordInput, validateProfileInput };