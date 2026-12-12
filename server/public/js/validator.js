const EMAIL_REGEX = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;
const STRONG_PASSWORD_REGEX = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d).{8,}$/;

export function validateRegistrationClient({ name, email, password }) {
    if (!name || name.trim().length < 3) {
        return "Please enter your full name (at least 3 characters).";
    }
    if (!EMAIL_REGEX.test(email.trim())) {
        return "Please enter a valid email address (e.g., name@eng.psu.edu.eg).";
    }
    if (!STRONG_PASSWORD_REGEX.test(password)) {
        return "Password must be at least 8 characters and include uppercase, lowercase, and a number.";
    }
    return null;
}

export function validateAttachment(file, limits) {
    if (!file) return null;
    const allowedMimes = [
        "image/jpeg",
        "image/png",
        "image/webp",
        "application/pdf",
        "application/msword",
        "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        "application/vnd.ms-powerpoint",
        "application/vnd.openxmlformats-officedocument.presentationml.presentation"
    ];

    if (!allowedMimes.includes(file.type)) {
        return "Unsupported format. Upload JPG, PNG, WebP, PDF, DOC, DOCX, PPT, or PPTX.";
    }
    if (file.size > limits.docMaxBytes) {
        return "File exceeds the 10 MB maximum upload limit.";
    }
    return null;
}

export function validateUrls(links, allowedDomains) {
    const checks = [
        { value: links.linkedin, strict: true },
        { value: links.github, strict: true },
        { value: links.behance, strict: true },
        { value: links.portfolio, strict: false }
    ];

    for (const item of checks) {
        if (!item.value) continue;
        try {
            const url = new URL(item.value);
            if (item.strict) {
                const host = url.hostname.replace(/^www\./, "").toLowerCase();
                const ok = allowedDomains.some((d) => host === d || host.endsWith(`.${d}`));
                if (!ok) return `Domain ${host} is not in the approved platform list.`;
            }
        } catch {
            return `Invalid URL format: ${item.value}`;
        }
    }
    return null;
}