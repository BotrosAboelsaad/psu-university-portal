const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const studentRepo = require("../repositories/studentRepo");
const courseRepo = require("../repositories/courseRepo");

function sanitizeUser(user) {
    const { passwordHash, ...safeData } = user;
    return safeData;
}

function signToken(user) {
    return jwt.sign({ id: user.id, role: user.role, facultyId: user.facultyId }, process.env.JWT_SECRET, {
        expiresIn: "7d"
    });
}

async function register(req, res) {
    try {
        const { name, email, password, role, facultyId, department, level, assignedLevel } = req.body;
        const existing = await studentRepo.findByEmail(email);
        if (existing) {
            return res.status(409).json({ error: "An account with this email already exists." });
        }

        const passwordHash = await bcrypt.hash(password, 10);
        const user = await studentRepo.createStudent({
            name: name.trim(),
            email: email.trim(),
            passwordHash,
            role,
            facultyId,
            department,
            level,
            assignedLevel
        });

        await courseRepo.appendActivityLog({
            facultyId: user.facultyId,
            actorName: user.name,
            actorEmail: user.email,
            actorRole: user.role,
            action: "ACCOUNT_JOINED",
            details:
                user.role === "student"
                    ? `Registered as Year ${user.level} Student (${user.department})`
                    : `Joined as Professor (${user.department}, Year ${user.assignedLevel} Reviewer)`
        });

        res.status(201).json({
            token: signToken(user),
            user: sanitizeUser(user)
        });
    } catch (err) {
        res.status(400).json({ error: err.message || "Registration failed." });
    }
}

async function login(req, res) {
    try {
        const { email, password, facultyId } = req.body;
        const user = await studentRepo.findByEmail(email || "");
        if (!user) {
            return res.status(401).json({ error: "Invalid email or password." });
        }

        // Faculty-scoped accounts (student, professor, faculty_principal) must match their faculty
        if (user.role !== "university_principal" && facultyId && user.facultyId !== facultyId) {
            return res.status(403).json({
                error: `This account is registered under ${user.facultyName}. Please select the matching faculty.`
            });
        }

        const valid = await bcrypt.compare(password || "", user.passwordHash);
        if (!valid) {
            return res.status(401).json({ error: "Invalid email or password." });
        }

        await courseRepo.appendActivityLog({
            facultyId: user.facultyId,
            actorName: user.name,
            actorEmail: user.email,
            actorRole: user.role,
            action: "PORTAL_LOGIN",
            details: `Signed into ${user.facultyName}`
        });

        res.json({
            token: signToken(user),
            user: sanitizeUser(user)
        });
    } catch {
        res.status(500).json({ error: "Login failed." });
    }
}

module.exports = { register, login, sanitizeUser };