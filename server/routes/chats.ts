import type { RequestHandler } from "express";
import { randomUUID } from "crypto";
import jwt from "jsonwebtoken";
import { z } from "zod";
import { getDb } from "../db";

function getJwtSecret() {
  const secret = process.env.JWT_SECRET;
  if (!secret) {
    throw new Error("JWT_SECRET is not set");
  }
  return secret;
}

function requireUserId(req: { headers: { authorization?: string } }) {
  const authHeader = req.headers.authorization;
  if (!authHeader?.startsWith("Bearer ")) {
    throw new Error("Missing token");
  }
  const token = authHeader.replace("Bearer ", "").trim();
  const decoded = jwt.verify(token, getJwtSecret()) as { sub: string };
  return decoded.sub;
}

const createChatSchema = z.object({
  title: z.string().trim().min(1).max(160).optional(),
});

const messageSchema = z.object({
  id: z.string().optional(),
  role: z.enum(["user", "assistant"]),
  text: z.string().min(1),
  createdAt: z.string().optional(),
  clickers: z.array(z.record(z.any())).optional(),
  attachments: z.array(z.record(z.any())).optional(),
});

const tokenSavingsSchema = z.object({
  tokensSaved: z.number().int().nonnegative(),
});

export const handleListChats: RequestHandler = async (req, res) => {
  try {
    const userId = requireUserId(req);
    const db = await getDb();
    const result = await db.query(
      `
        SELECT id, title,
               created_at as "createdAt",
               updated_at as "updatedAt",
               message_count as "messageCount",
               token_savings as "tokenSavings"
        FROM chat_threads
        WHERE user_id = $1
        ORDER BY updated_at DESC
      `,
      [userId],
    );
    return res.json({ threads: result.rows });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to load chats";
    const status = message === "Missing token" ? 401 : 500;
    return res.status(status).json({ error: message });
  }
};

export const handleChatSummary: RequestHandler = async (req, res) => {
  try {
    const userId = requireUserId(req);
    const db = await getDb();
    const result = await db.query(
      `
        SELECT
          COALESCE(SUM(token_savings), 0) as "totalTokensSaved",
          COUNT(*) as "chatCount"
        FROM chat_threads
        WHERE user_id = $1
      `,
      [userId],
    );
    return res.json({
      totalTokensSaved: Number(result.rows[0]?.totalTokensSaved || 0),
      chatCount: Number(result.rows[0]?.chatCount || 0),
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to load summary";
    const status = message === "Missing token" ? 401 : 500;
    return res.status(status).json({ error: message });
  }
};

export const handleCreateChat: RequestHandler = async (req, res) => {
  try {
    const userId = requireUserId(req);
    const { title } = createChatSchema.parse(req.body ?? {});
    const id = randomUUID();
    const createdAt = new Date().toISOString();
    const safeTitle = title && title.trim().length > 0 ? title.trim() : "New Chat";
    const db = await getDb();
    await db.query(
      `
        INSERT INTO chat_threads (id, user_id, title, created_at, updated_at, message_count, token_savings)
        VALUES ($1, $2, $3, $4, $5, 0, 0)
      `,
      [id, userId, safeTitle, createdAt, createdAt],
    );
    return res.status(201).json({
      thread: {
        id,
        title: safeTitle,
        createdAt,
        updatedAt: createdAt,
        messageCount: 0,
        tokenSavings: 0,
      },
    });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return res.status(400).json({ error: "Invalid input" });
    }
    const message = error instanceof Error ? error.message : "Unable to create chat";
    const status = message === "Missing token" ? 401 : 500;
    return res.status(status).json({ error: message });
  }
};

export const handleGetChat: RequestHandler = async (req, res) => {
  try {
    const userId = requireUserId(req);
    const chatId = req.params.id;
    const db = await getDb();
    const result = await db.query(
      `
        SELECT id, title,
               created_at as "createdAt",
               updated_at as "updatedAt",
               message_count as "messageCount",
               token_savings as "tokenSavings"
        FROM chat_threads
        WHERE id = $1 AND user_id = $2
      `,
      [chatId, userId],
    );
    if (!result.rowCount) {
      return res.status(404).json({ error: "Chat not found" });
    }
    return res.json({ thread: result.rows[0] });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to load chat";
    const status = message === "Missing token" ? 401 : 500;
    return res.status(status).json({ error: message });
  }
};

export const handleDeleteChat: RequestHandler = async (req, res) => {
  try {
    const userId = requireUserId(req);
    const chatId = req.params.id;
    const db = await getDb();
    const result = await db.query(
      "DELETE FROM chat_threads WHERE id = $1 AND user_id = $2",
      [chatId, userId],
    );
    if (!result.rowCount) {
      return res.status(404).json({ error: "Chat not found" });
    }
    return res.json({ ok: true });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to delete chat";
    const status = message === "Missing token" ? 401 : 500;
    return res.status(status).json({ error: message });
  }
};

export const handleListMessages: RequestHandler = async (req, res) => {
  try {
    const userId = requireUserId(req);
    const chatId = req.params.id;
    const db = await getDb();
    const thread = await db.query(
      "SELECT id FROM chat_threads WHERE id = $1 AND user_id = $2",
      [chatId, userId],
    );
    if (!thread.rowCount) {
      return res.status(404).json({ error: "Chat not found" });
    }
    const result = await db.query(
      `
        SELECT id, role, text,
               created_at as "createdAt",
               clickers,
               attachments
        FROM chat_messages
        WHERE thread_id = $1
        ORDER BY created_at ASC
      `,
      [chatId],
    );
    const messages = result.rows.map((row) => ({
      ...row,
      clickers: typeof row.clickers === "string" ? JSON.parse(row.clickers) : row.clickers,
      attachments:
        typeof row.attachments === "string" ? JSON.parse(row.attachments) : row.attachments,
    }));
    return res.json({ messages });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to load messages";
    const status = message === "Missing token" ? 401 : 500;
    return res.status(status).json({ error: message });
  }
};

export const handleCreateMessage: RequestHandler = async (req, res) => {
  try {
    const userId = requireUserId(req);
    const chatId = req.params.id;
    const db = await getDb();
    const thread = await db.query(
      "SELECT id, title FROM chat_threads WHERE id = $1 AND user_id = $2",
      [chatId, userId],
    );
    if (!thread.rowCount) {
      return res.status(404).json({ error: "Chat not found" });
    }

    const payload = messageSchema.parse(req.body ?? {});
    const id = payload.id ?? randomUUID();
    const createdAt = payload.createdAt ?? new Date().toISOString();

    await db.query(
      `
        INSERT INTO chat_messages (id, thread_id, role, text, created_at, clickers, attachments)
        VALUES ($1, $2, $3, $4, $5, $6, $7)
      `,
      [
        id,
        chatId,
        payload.role,
        payload.text,
        createdAt,
        payload.clickers ? JSON.stringify(payload.clickers) : null,
        payload.attachments ? JSON.stringify(payload.attachments) : null,
      ],
    );

    const nextTitle =
      payload.role === "user" && thread.rows[0].title === "New Chat"
        ? payload.text.slice(0, 80)
        : thread.rows[0].title;

    await db.query(
      `
        UPDATE chat_threads
        SET updated_at = $1,
            message_count = message_count + 1,
            title = $2
        WHERE id = $3
      `,
      [createdAt, nextTitle, chatId],
    );

    return res.status(201).json({
      message: {
        id,
        role: payload.role,
        text: payload.text,
        createdAt,
        clickers: payload.clickers ?? [],
        attachments: payload.attachments ?? [],
      },
    });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return res.status(400).json({ error: "Invalid input" });
    }
    const message = error instanceof Error ? error.message : "Unable to save message";
    const status = message === "Missing token" ? 401 : 500;
    return res.status(status).json({ error: message });
  }
};

export const handleAddTokenSavings: RequestHandler = async (req, res) => {
  try {
    const userId = requireUserId(req);
    const chatId = req.params.id;
    const { tokensSaved } = tokenSavingsSchema.parse(req.body ?? {});
    const db = await getDb();
    const result = await db.query(
      `
        UPDATE chat_threads
        SET token_savings = token_savings + $1,
            updated_at = $2
        WHERE id = $3 AND user_id = $4
        RETURNING token_savings as "tokenSavings"
      `,
      [tokensSaved, new Date().toISOString(), chatId, userId],
    );
    if (!result.rowCount) {
      return res.status(404).json({ error: "Chat not found" });
    }
    return res.json({ tokenSavings: result.rows[0].tokenSavings });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return res.status(400).json({ error: "Invalid input" });
    }
    const message = error instanceof Error ? error.message : "Unable to update token savings";
    const status = message === "Missing token" ? 401 : 500;
    return res.status(status).json({ error: message });
  }
};

