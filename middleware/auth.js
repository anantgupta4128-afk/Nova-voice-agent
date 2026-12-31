import jwt from "jsonwebtoken";
import { findUserById } from "../auth/users.js";

export function signToken(user) {
    const userId = user.id || user._id?.toString();

    if (!userId) {
        throw new Error("User ID is missing.");
    }

    return jwt.sign(
        { sub: userId, role: user.role },
        process.env.JWT_SECRET,
        { expiresIn: "7d" }
    );
}

export function requireAuth(req, res, next) {
    const header = req.headers.authorization || "";
    const token = header.startsWith("Bearer ") ? header.slice(7) : "";

    if (!token) {
        return res.status(401).json({
            success: false,
            message: "Sign in to talk to Nove."
        });
    }

    try {
        const payload = jwt.verify(token, process.env.JWT_SECRET);
        const user = findUserById(payload.sub);
        if (!user) {
            return res.status(401).json({
                success: false,
                message: "This session is no longer valid."
            });
        }
        req.user = user;
        next();
    } catch {
        return res.status(401).json({
            success: false,
            message: "Your session expired. Sign in again."
        });
    }
}

export function requireRole(...roles) {
    return (req, res, next) => {
        if (!req.user || !roles.includes(req.user.role)) {
            return res.status(403).json({
                success: false,
                message: "You do not have access to this part of Nove."
            });
        }
        next();
    };
}
