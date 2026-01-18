import type { RequestHandler } from "express";
import { z } from "zod";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { randomUUID } from "crypto";
import { getDb } from "../db";

const authSchema = z.object({
  email: z.string().email(),
  password: z.string().min(8),
});

const profileSchema = z.object({
  email: z.string().email(),
  fullName: z.string().min(1).max(120).optional().nullable(),
  bio: z.string().max(280).optional().nullable(),
});

const passwordSchema = z.object({
  currentPassword: z.string().min(8),
  newPassword: z.string().min(8),
});

function getJwtSecret() {
  const secret = process.env.JWT_SECRET;
  if (!secret) {
    throw new Error("JWT_SECRET is not set");
  }
  return secret;
}

function signToken(userId: string, email: string) {
  return jwt.sign({ sub: userId, email }, getJwtSecret(), {
    expiresIn: "7d",
  });
}

function verifyToken(token: string) {
  return jwt.verify(token, getJwtSecret()) as { sub: string; email: string };
}

export const handleSignup: RequestHandler = async (req, res) => {
  try {
    const { email, password } = authSchema.parse(req.body);
    const db = await getDb();
    const existing = await db.query("SELECT id FROM users WHERE email = $1", [
      email,
    ]);

    if (existing.rowCount && existing.rowCount > 0) {
      return res.status(409).json({ error: "Email already registered" });
    }

    const passwordHash = bcrypt.hashSync(password, 12);
    const id = randomUUID();
    const createdAt = new Date().toISOString();

    await db.query(
      "INSERT INTO users (id, email, full_name, bio, password_hash, created_at) VALUES ($1, $2, $3, $4, $5, $6)",
      [id, email, null, null, passwordHash, createdAt]
    );

    const token = signToken(id, email);

    return res.json({
      token,
      user: {
        id,
        email,
        fullName: null,
        bio: null,
        createdAt,
      },
    });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return res.status(400).json({ error: "Invalid input" });
    }

    console.error("Signup error:", error);
    const message =
      error instanceof Error && process.env.NODE_ENV !== "production"
        ? error.message
        : "Unable to create account";
    return res.status(500).json({ error: message });
  }
};

export const handleLogin: RequestHandler = async (req, res) => {
  try {
    const { email, password } = authSchema.parse(req.body);
    const db = await getDb();
    const result = await db.query(
      "SELECT id, email, full_name as \"fullName\", bio, password_hash as \"passwordHash\", created_at as \"createdAt\" FROM users WHERE email = $1",
      [email]
    );
    const user = (result.rows[0] as {
      id: string;
      email: string;
      fullName: string | null;
      bio: string | null;
      passwordHash: string;
      createdAt: string;
    }) ?? null;

    if (!user) {
      return res.status(401).json({ error: "Invalid credentials" });
    }

    const valid = bcrypt.compareSync(password, user.passwordHash);
    if (!valid) {
      return res.status(401).json({ error: "Invalid credentials" });
    }

    const token = signToken(user.id, user.email);
    return res.json({
      token,
      user: {
        id: user.id,
        email: user.email,
        fullName: user.fullName ?? null,
        bio: user.bio ?? null,
        createdAt: user.createdAt,
      },
    });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return res.status(400).json({ error: "Invalid input" });
    }

    console.error("Login error:", error);
    const message =
      error instanceof Error && process.env.NODE_ENV !== "production"
        ? error.message
        : "Unable to sign in";
    return res.status(500).json({ error: message });
  }
};

export const handleMe: RequestHandler = async (req, res) => {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader?.startsWith("Bearer ")) {
      return res.status(401).json({ error: "Missing token" });
    }

    const token = authHeader.replace("Bearer ", "").trim();
    const decoded = verifyToken(token);
    const db = await getDb();
    const result = await db.query(
      "SELECT id, email, full_name as \"fullName\", bio, created_at as \"createdAt\" FROM users WHERE id = $1",
      [decoded.sub]
    );
    const user = (result.rows[0] as {
      id: string;
      email: string;
      fullName: string | null;
      bio: string | null;
      createdAt: string;
    }) ?? null;

    if (!user) {
      return res.status(401).json({ error: "Invalid token" });
    }

    return res.json({ user });
  } catch (error) {
    return res.status(401).json({ error: "Invalid token" });
  }
};

export const handleUpdateProfile: RequestHandler = async (req, res) => {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader?.startsWith("Bearer ")) {
      return res.status(401).json({ error: "Missing token" });
    }

    const token = authHeader.replace("Bearer ", "").trim();
    const decoded = verifyToken(token);
    const { email, fullName, bio } = profileSchema.parse(req.body);

    const db = await getDb();

    const existing = await db.query(
      "SELECT id FROM users WHERE email = $1 AND id != $2",
      [email, decoded.sub]
    );

    if (existing.rowCount && existing.rowCount > 0) {
      return res.status(409).json({ error: "Email already registered" });
    }

    await db.query(
      "UPDATE users SET email = $1, full_name = $2, bio = $3 WHERE id = $4",
      [email, fullName ?? null, bio ?? null, decoded.sub]
    );

    const userResult = await db.query(
      "SELECT id, email, full_name as \"fullName\", bio, created_at as \"createdAt\" FROM users WHERE id = $1",
      [decoded.sub]
    );
    const user = (userResult.rows[0] as {
      id: string;
      email: string;
      fullName: string | null;
      bio: string | null;
      createdAt: string;
    }) ?? null;

    if (!user) {
      return res.status(404).json({ error: "User not found" });
    }

    return res.json({ user });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return res.status(400).json({ error: "Invalid input" });
    }

    console.error("Update profile error:", error);
    const message =
      error instanceof Error && process.env.NODE_ENV !== "production"
        ? error.message
        : "Unable to update profile";
    return res.status(500).json({ error: message });
  }
};

export const handleUpdatePassword: RequestHandler = async (req, res) => {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader?.startsWith("Bearer ")) {
      return res.status(401).json({ error: "Missing token" });
    }

    const token = authHeader.replace("Bearer ", "").trim();
    const decoded = verifyToken(token);
    const { currentPassword, newPassword } = passwordSchema.parse(req.body);

    const db = await getDb();
    const result = await db.query(
      "SELECT password_hash as \"passwordHash\" FROM users WHERE id = $1",
      [decoded.sub]
    );
    const user = (result.rows[0] as { passwordHash: string }) ?? null;

    if (!user) {
      return res.status(404).json({ error: "User not found" });
    }

    const valid = bcrypt.compareSync(currentPassword, user.passwordHash);
    if (!valid) {
      return res.status(401).json({ error: "Invalid current password" });
    }

    const nextHash = bcrypt.hashSync(newPassword, 12);
    await db.query("UPDATE users SET password_hash = $1 WHERE id = $2", [
      nextHash,
      decoded.sub,
    ]);

    return res.json({ ok: true });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return res.status(400).json({ error: "Invalid input" });
    }

    console.error("Update password error:", error);
    const message =
      error instanceof Error && process.env.NODE_ENV !== "production"
        ? error.message
        : "Unable to update password";
    return res.status(500).json({ error: message });
  }
};