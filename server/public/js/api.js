const API_BASE = `${window.location.origin}/api`;

const getToken = () => localStorage.getItem("psu_token");
const setToken = (t) => (t ? localStorage.setItem("psu_token", t) : localStorage.removeItem("psu_token"));

async function request(endpoint, options = {}) {
    const headers = { ...(options.headers || {}) };
    const token = getToken();
    if (token) headers.Authorization = `Bearer ${token}`;
    if (!(options.body instanceof FormData)) headers["Content-Type"] = "application/json";

    const res = await fetch(`${API_BASE}${endpoint}`, { ...options, headers });
    const text = await res.text();
    let data = {};
    try {
        data = text ? JSON.parse(text) : {};
    } catch {
        throw new Error(`Invalid server response (HTTP ${res.status}).`);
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
    uploadAvatar: (fd) => request("/profile/avatar", { method: "POST", body: fd }),
    getRecords: () => request("/records"),
    getPendingRecords: () => request("/records/pending"),
    createRecord: (fd) => request("/records", { method: "POST", body: fd }),
    updateRecord: (id, fd) => request(`/records/${id}`, { method: "PUT", body: fd }),
    reviewRecord: (id, decision, reviewNote) =>
        request(`/records/${id}/review`, { method: "PATCH", body: JSON.stringify({ decision, reviewNote }) }),
    deleteRecord: (id) => request(`/records/${id}`, { method: "DELETE" }),
    getCourses: () => request("/courses"),
    registerCourses: (selectedCourses) =>
        request("/courses/register", { method: "POST", body: JSON.stringify({ selectedCourses }) }),
    claimCourse: (code) => request(`/courses/${code}/claim`, { method: "POST" }),
    releaseCourse: (code) => request(`/courses/${code}/release`, { method: "POST" }),
    createCourseDean: (body) => request("/courses", { method: "POST", body: JSON.stringify(body) }),
    updateCourseDean: (code, body) => request(`/courses/${code}`, { method: "PUT", body: JSON.stringify(body) }),
    deleteCourseDean: (code) => request(`/courses/${code}`, { method: "DELETE" }),
    getFacultyLogsDean: () => request("/courses/dean/logs"),
    getUsersDean: () => request("/profile/dean/users"),
    updateStudentAcademicDean: (id, body) =>
        request(`/profile/dean/students/${id}/academic`, { method: "PUT", body: JSON.stringify(body) }),
    getUniversityOverview: () => request("/profile/university/overview"),
    publishUniversityNews: (body) =>
        request("/courses/university/news", { method: "POST", body: JSON.stringify(body) })
};