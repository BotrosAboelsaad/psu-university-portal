const API_BASE = `${window.location.origin}/api`;
function getToken() {
    return localStorage.getItem("psu_token");
}

function setToken(token) {
    if (token) localStorage.setItem("psu_token", token);
    else localStorage.removeItem("psu_token");
}

async function request(endpoint, options = {}) {
    const headers = { ...(options.headers || {}) };
    const token = getToken();
    if (token) headers.Authorization = `Bearer ${token}`;

    if (!(options.body instanceof FormData)) {
        headers["Content-Type"] = "application/json";
    }

    const res = await fetch(`${API_BASE}${endpoint}`, { ...options, headers });
    const text = await res.text();
    let data = {};
    try {
        data = text ? JSON.parse(text) : {};
    } catch {
        throw new Error(`Server returned invalid response (HTTP ${res.status}).`);
    }

    if (!res.ok) throw new Error(data.error || `Request failed (${res.status})`);
    return data;
}

export const api = {
    getToken,
    setToken,
    getConfig: () => request("/config"),
    register: (body) => request("/auth/register", { method: "POST", body: JSON.stringify(body) }),
    login: (body) => request("/auth/login", { method: "POST", body: JSON.stringify(body) }),
    getProfile: () => request("/profile"),
    updateProfile: (body) => request("/profile", { method: "PUT", body: JSON.stringify(body) }),
    getRecords: () => request("/records"),
    getPendingRecords: () => request("/records/pending"),
    createRecord: (formData) => request("/records", { method: "POST", body: formData }),
    updateRecord: (id, formData) => request(`/records/${id}`, { method: "PUT", body: formData }),
    reviewRecord: (id, decision, reviewNote) =>
        request(`/records/${id}/review`, {
            method: "PATCH",
            body: JSON.stringify({ decision, reviewNote })
        }),
    deleteRecord: (id) => request(`/records/${id}`, { method: "DELETE" }),
    getCourses: () => request("/courses"),
    registerCourses: (selectedCourses) =>
        request("/courses/register", {
            method: "POST",
            body: JSON.stringify({ selectedCourses })
        }),
    claimCourse: (code) => request(`/courses/${code}/claim`, { method: "POST" }),
    releaseCourse: (code) => request(`/courses/${code}/release`, { method: "POST" }),
    createCourseDean: (body) => request("/courses", { method: "POST", body: JSON.stringify(body) }),
    updateCourseDean: (code, body) => request(`/courses/${code}`, { method: "PUT", body: JSON.stringify(body) }),
    getFacultyLogsDean: () => request("/courses/dean/logs"),
    getUsersDean: () => request("/profile/dean/users"),
    updateStudentAcademicDean: (id, body) =>
        request(`/profile/dean/students/${id}/academic`, {
            method: "PUT",
            body: JSON.stringify(body)
        }),
    getUniversityOverview: () => request("/profile/university/overview"),
    publishUniversityNews: (body) =>
        request("/courses/university/news", { method: "POST", body: JSON.stringify(body) })
};