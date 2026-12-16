const ALLOWED_TYPES = new Set(["image/jpeg", "image/png", "image/webp", "application/pdf"]);

export function validateRegistrationClient({ name, email, password, facultyId, department }) {
    if (!facultyId) return "Please select a Port Said University faculty.";
    if (!department) return "Please select your academic department.";
    if (!name || name.trim().length < 3) return "Full name must be at least 3 characters.";
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return "Enter a valid university email.";
    if (!/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d).{8,}$/.test(password)) {
        return "Password must be 8+ characters with uppercase, lowercase, and a number.";
    }
    return null;
}

export function validateAttachment(file, limits) {
    if (!file) return null;
    if (!ALLOWED_TYPES.has(file.type)) {
        return "Only JPG, PNG, WebP images or PDF files are allowed.";
    }
    const maxBytes = limits?.fileMaxBytes || 8 * 1024 * 1024;
    if (file.size > maxBytes) {
        return "File size must be 8 MB or less.";
    }
    return null;
}

export function validateUrls(socialLinks, allowedDomains) {
    for (const [key, raw] of Object.entries(socialLinks)) {
        if (!raw || !raw.trim()) continue;
        try {
            const parsed = new URL(raw.trim());
            if (key === "portfolio") {
                if (parsed.protocol !== "https:") return "Portfolio URL must start with https://";
                continue;
            }
            const host = parsed.hostname.replace(/^www\./, "").toLowerCase();
            if (!allowedDomains.some((d) => host === d || host.endsWith(`.${d}`))) {
                return `Invalid domain for ${key}. Allowed: ${allowedDomains.join(", ")}`;
            }
        } catch {
            return `Invalid URL format for ${key}.`;
        }
    }
    return null;
}