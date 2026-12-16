const fs = require("fs/promises");
const path = require("path");
const os = require("os");

const SEED_DIR = path.resolve(__dirname, "../data");
const RUNTIME_DIR =
    process.env.NODE_ENV === "production"
        ? path.join(os.tmpdir(), "psu-portal-data")
        : SEED_DIR;

const writeQueues = new Map();

async function resolveStoragePath(filePath) {
    const filename = path.basename(filePath);
    if (RUNTIME_DIR === SEED_DIR) return filePath;

    await fs.mkdir(RUNTIME_DIR, { recursive: true });
    const targetPath = path.join(RUNTIME_DIR, filename);

    try {
        await fs.access(targetPath);
    } catch {
        const seedContent = await fs.readFile(path.join(SEED_DIR, filename), "utf8").catch(() => "[]");
        await fs.writeFile(targetPath, seedContent, "utf8");
    }
    return targetPath;
}

async function readJson(filePath, fallback = []) {
    try {
        const target = await resolveStoragePath(filePath);
        const raw = await fs.readFile(target, "utf8");
        return raw.trim() ? JSON.parse(raw) : fallback;
    } catch (err) {
        if (err.code === "ENOENT") return fallback;
        throw err;
    }
}

function writeJson(filePath, data) {
    const prev = writeQueues.get(filePath) || Promise.resolve();
    const next = prev.then(async () => {
        const target = await resolveStoragePath(filePath);
        const tmp = `${target}.tmp`;
        await fs.writeFile(tmp, JSON.stringify(data, null, 2), "utf8");
        await fs.rename(tmp, target);
    });
    writeQueues.set(filePath, next.catch(() => { }));
    return next;
}

module.exports = { readJson, writeJson };