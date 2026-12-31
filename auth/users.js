import bcrypt from "bcryptjs";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const usersPath = path.join(
    path.dirname(fileURLToPath(import.meta.url)),
    "..",
    "data",
    "users.json"
);

function readUsers() {
    try {
        const raw = fs.readFileSync(usersPath, "utf8");
        const parsed = JSON.parse(raw);
        return Array.isArray(parsed) ? parsed : [];
    } catch {
        return [];
    }
}

function writeUsers(users) {
    fs.mkdirSync(path.dirname(usersPath), { recursive: true });
    fs.writeFileSync(usersPath, JSON.stringify(users, null, 2));
}

export function toPublic(user) {
    return {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        createdAt: user.createdAt
    };
}

function fail(status, message) {
    const error = new Error(message);
    error.status = status;
    return error;
}

function normalizeEmail(email) {
    return String(email || "").trim().toLowerCase();
}

export async function registerUser({ name, email, password }) {
    const cleanName = String(name || "").trim();
    const cleanEmail = normalizeEmail(email);
    const cleanPassword = String(password || "");

    if (cleanName.length < 2 || cleanName.length > 40) {
        throw fail(400, "Name should be between 2 and 40 characters.");
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
        throw fail(400, "Enter a valid email address.");
    }
    if (cleanPassword.length < 8) {
        throw fail(400, "Password must be at least 8 characters.");
    }

    const users = readUsers();
    if (users.some((user) => user.email === cleanEmail)) {
        throw fail(409, "An account with that email already exists.");
    }

    const user = {
        id: crypto.randomUUID(),
        name: cleanName,
        email: cleanEmail,
        passwordHash: await bcrypt.hash(cleanPassword, 10),
        role: users.length === 0 ? "admin" : "member",
        createdAt: new Date().toISOString()
    };

    users.push(user);
    writeUsers(users);
    return toPublic(user);
}

export async function authenticateUser({ email, password }) {
    const cleanEmail = normalizeEmail(email);
    const cleanPassword = String(password || "");
    const user = readUsers().find((entry) => entry.email === cleanEmail);

    if (!user || !(await bcrypt.compare(cleanPassword, user.passwordHash))) {
        throw fail(401, "Email or password is incorrect.");
    }

    return toPublic(user);
}

export function findUserById(id) {
    const user = readUsers().find((entry) => entry.id === id);
    return user ? toPublic(user) : null;
}

export function listPublicUsers() {
    return readUsers()
        .map(toPublic)
        .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
}

export function setUserRole(targetId, role) {
    if (role !== "admin" && role !== "member") {
        throw fail(400, "Role must be admin or member.");
    }

    const users = readUsers();
    const target = users.find((entry) => entry.id === targetId);
    if (!target) {
        throw fail(404, "User not found.");
    }

    if (target.role === "admin" && role !== "admin") {
        const adminCount = users.filter((entry) => entry.role === "admin").length;
        if (adminCount <= 1) {
            throw fail(400, "The studio needs at least one admin.");
        }
    }

    target.role = role;
    writeUsers(users);
    return toPublic(target);
}
