const fs = require("fs/promises");
const path = require("path");

const writeQueues = new Map();

async function ensureFile(filePath, defaultContent = []) {
    try {
        await fs.access(filePath);
    } catch {
        await fs.mkdir(path.dirname(filePath), { recursive: true });
        await fs.writeFile(filePath, JSON.stringify(defaultContent, null, 2), "utf-8");
    }
}

async function readJson(filePath, defaultContent = []) {
    await ensureFile(filePath, defaultContent);
    const raw = await fs.readFile(filePath, "utf-8");
    return raw.trim() ? JSON.parse(raw) : defaultContent;
}

function writeJson(filePath, data) {
    const prev = writeQueues.get(filePath) || Promise.resolve();
    const next = prev.then(async () => {
        const tmpPath = `${filePath}.tmp`;
        await fs.writeFile(tmpPath, JSON.stringify(data, null, 2), "utf-8");
        await fs.rename(tmpPath, filePath);
    });
    writeQueues.set(filePath, next.catch(() => { }));
    return next;
}

module.exports = { readJson, writeJson };