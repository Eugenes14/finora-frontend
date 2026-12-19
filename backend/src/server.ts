import "dotenv/config";
import { createHash, randomBytes, randomUUID } from "node:crypto";
import bcrypt from "bcryptjs";
import cookieParser from "cookie-parser";
import cors from "cors";
import express, { type NextFunction, type Request, type Response } from "express";
import rateLimit from "express-rate-limit";
import helmet from "helmet";
import { Pool, type PoolClient } from "pg";
import { z } from "zod";

const app = express();
const pool = new Pool({ connectionString: process.env.DATABASE_URL });
const port = Number(process.env.PORT ?? 4000);
const frontendOrigin = process.env.FRONTEND_ORIGIN ?? "http://localhost:3000";
const isProduction = process.env.NODE_ENV === "production";
const sessionCookie = "finora_session";
const sessionDurationMs = 7 * 24 * 60 * 60 * 1000;

app.disable("x-powered-by");
app.use(helmet());
app.use(cors({ origin: frontendOrigin, credentials: true }));
app.use(express.json({ limit: "10kb" }));
app.use(cookieParser());

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: { error: "Terlalu banyak percobaan. Coba lagi beberapa saat." },
});

const registrationSchema = z.object({
  displayName: z.string().trim().min(2).max(80),
  email: z.string().trim().email().max(254),
  password: z.string().min(8).refine((password) => Buffer.byteLength(password, "utf8") <= 72),
});
const loginSchema = z.object({
  email: z.string().trim().email().max(254),
  password: z.string().min(8).refine((password) => Buffer.byteLength(password, "utf8") <= 72),
});
const passwordChangeSchema = z.object({
  currentPassword: z.string().min(8).refine((password) => Buffer.byteLength(password, "utf8") <= 72),
  newPassword: z.string().min(8).refine((password) => Buffer.byteLength(password, "utf8") <= 72),
});
const profileSchema = z.object({ displayName: z.string().trim().min(2).max(80) });
const sessionIdSchema = z.string().uuid();

type UserRow = { id: string; display_name: string; email: string; created_at: Date };

function publicUser(user: UserRow) {
  return {
    id: user.id,
    displayName: user.display_name,
    email: user.email,
    createdAt: user.created_at.toISOString(),
  };
}

function hashToken(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

function describeDevice(userAgent: string) {
  const browser = /Edg\//i.test(userAgent)
    ? "Microsoft Edge"
    : /Firefox\//i.test(userAgent)
      ? "Firefox"
      : /Chrome\//i.test(userAgent)
        ? "Chrome"
        : /Safari\//i.test(userAgent)
          ? "Safari"
          : "Browser lainnya";
  const platform = /Windows/i.test(userAgent)
    ? "Windows"
    : /Macintosh|Mac OS/i.test(userAgent)
      ? "macOS"
      : /Android/i.test(userAgent)
        ? "Android"
        : /iPhone|iPad/i.test(userAgent)
          ? "iOS"
          : /Linux/i.test(userAgent)
            ? "Linux"
            : "perangkat lain";
  return `${browser} di ${platform}`;
}

async function writeAudit(
  connection: Pool | PoolClient,
  userId: string | null,
  action: string,
  details: Record<string, string | boolean> = {},
) {
  await connection.query(
    "INSERT INTO audit_logs (id, user_id, action, details) VALUES ($1, $2, $3, $4::jsonb)",
    [randomUUID(), userId, action, JSON.stringify(details)],
  );
}

async function createSession(client: PoolClient, userId: string, request: Request) {
  const id = randomUUID();
  const token = randomBytes(32).toString("base64url");
  const expiresAt = new Date(Date.now() + sessionDurationMs);
  const userAgent = request.get("user-agent")?.slice(0, 512) ?? "";
  await client.query(
    "INSERT INTO sessions (id, token_hash, user_id, expires_at, user_agent) VALUES ($1, $2, $3, $4, $5)",
    [id, hashToken(token), userId, expiresAt, userAgent],
  );
  return { id, token };
}

function setSessionCookie(response: Response, token: string) {
  response.cookie(sessionCookie, token, {
    httpOnly: true,
    secure: isProduction,
    sameSite: "lax",
    path: "/",
    maxAge: sessionDurationMs,
  });
}

function invalidBody(response: Response) {
  response.status(400).json({ error: "Periksa kembali data yang dimasukkan." });
}

async function requireSession(request: Request, response: Response, next: NextFunction) {
  const token = request.cookies?.[sessionCookie] as string | undefined;
  if (!token) {
    response.status(401).json({ error: "Sesi tidak ditemukan. Silakan masuk kembali." });
    return;
  }

  try {
    const result = await pool.query<{ user_id: string }>(
      "SELECT user_id FROM sessions WHERE token_hash = $1 AND expires_at > NOW()",
      [hashToken(token)],
    );
    if (!result.rows[0]) {
      response.clearCookie(sessionCookie, { httpOnly: true, secure: isProduction, sameSite: "lax", path: "/" });
      response.status(401).json({ error: "Sesi telah berakhir. Silakan masuk kembali." });
      return;
    }
    response.locals.userId = result.rows[0].user_id;
    next();
  } catch (error) {
    next(error);
  }
}

app.get("/health", async (_request, response) => {
  try {
    await pool.query("SELECT 1");
    response.json({ status: "ok", database: "connected" });
  } catch {
    response.status(503).json({ status: "degraded", database: "unavailable" });
  }
});

app.post("/api/auth/register", authLimiter, async (request, response, next) => {
  const parsed = registrationSchema.safeParse(request.body);
  if (!parsed.success) return invalidBody(response);

  try {
    const { displayName, password } = parsed.data;
    const email = parsed.data.email.toLowerCase();
    const passwordHash = await bcrypt.hash(password, 12);
    const client = await pool.connect();
    try {
      await client.query("BEGIN");
      const result = await client.query<UserRow>(
        "INSERT INTO users (id, display_name, email, password_hash) VALUES ($1, $2, $3, $4) RETURNING id, display_name, email, created_at",
        [randomUUID(), displayName, email, passwordHash],
      );
      const user = result.rows[0];
      if (!user) throw new Error("Insert akun tidak mengembalikan profil.");
      const session = await createSession(client, user.id, request);
      await writeAudit(client, user.id, "auth.registered");
      await client.query("COMMIT");
      setSessionCookie(response, session.token);
      response.status(201).json({ user: publicUser(user) });
    } catch (error) {
      await client.query("ROLLBACK");
      throw error;
    } finally {
      client.release();
    }
  } catch (error) {
    if (typeof error === "object" && error !== null && "code" in error && error.code === "23505") {
      await writeAudit(pool, null, "auth.registration.failed", { reason: "email_already_registered" }).catch(() => undefined);
      response.status(409).json({ error: "Email ini sudah terdaftar." });
      return;
    }
    next(error);
  }
});

app.post("/api/auth/login", authLimiter, async (request, response, next) => {
  const parsed = loginSchema.safeParse(request.body);
  if (!parsed.success) return invalidBody(response);

  try {
    const email = parsed.data.email.toLowerCase();
    const result = await pool.query<UserRow & { password_hash: string }>(
      "SELECT id, display_name, email, created_at, password_hash FROM users WHERE email = $1",
      [email],
    );
    const user = result.rows[0];
    if (!user || !(await bcrypt.compare(parsed.data.password, user.password_hash))) {
      await writeAudit(pool, user?.id ?? null, "auth.login.failed", { reason: "invalid_credentials" });
      response.status(401).json({ error: "Email atau kata sandi tidak sesuai." });
      return;
    }
    const client = await pool.connect();
    let session: Awaited<ReturnType<typeof createSession>>;
    try {
      await client.query("BEGIN");
      session = await createSession(client, user.id, request);
      await writeAudit(client, user.id, "auth.login.succeeded", { session_id: session.id });
      await client.query("COMMIT");
    } catch (error) {
      await client.query("ROLLBACK");
      throw error;
    } finally {
      client.release();
    }
    setSessionCookie(response, session.token);
    response.json({ user: publicUser(user) });
  } catch (error) {
    next(error);
  }
});

app.get("/api/auth/me", requireSession, async (request, response, next) => {
  try {
    const result = await pool.query<UserRow>(
      "SELECT id, display_name, email, created_at FROM users WHERE id = $1",
      [response.locals.userId],
    );
    if (!result.rows[0]) {
      response.status(404).json({ error: "Profil tidak ditemukan." });
      return;
    }
    response.json({ user: publicUser(result.rows[0]) });
  } catch (error) {
    next(error);
  }
});

app.patch("/api/auth/me", requireSession, async (request, response, next) => {
  const parsed = profileSchema.safeParse(request.body);
  if (!parsed.success) return invalidBody(response);

  try {
    const client = await pool.connect();
    try {
      await client.query("BEGIN");
      const result = await client.query<UserRow>(
        "UPDATE users SET display_name = $1, updated_at = NOW() WHERE id = $2 RETURNING id, display_name, email, created_at",
        [parsed.data.displayName, response.locals.userId],
      );
      const user = result.rows[0];
      if (!user) {
        await client.query("ROLLBACK");
        response.status(404).json({ error: "Profil tidak ditemukan." });
        return;
      }
      await writeAudit(client, user.id, "profile.updated");
      await client.query("COMMIT");
      response.json({ user: publicUser(user) });
    } catch (error) {
      await client.query("ROLLBACK");
      throw error;
    } finally {
      client.release();
    }
  } catch (error) {
    next(error);
  }
});

app.patch("/api/auth/password", authLimiter, requireSession, async (request, response, next) => {
  const parsed = passwordChangeSchema.safeParse(request.body);
  if (!parsed.success) return invalidBody(response);

  try {
    const userResult = await pool.query<{ password_hash: string }>(
      "SELECT password_hash FROM users WHERE id = $1",
      [response.locals.userId],
    );
    const user = userResult.rows[0];
    if (!user) {
      response.status(404).json({ error: "Profil tidak ditemukan." });
      return;
    }
    if (!(await bcrypt.compare(parsed.data.currentPassword, user.password_hash))) {
      response.status(401).json({ error: "Kata sandi saat ini tidak sesuai." });
      return;
    }
    if (parsed.data.currentPassword === parsed.data.newPassword) {
      response.status(400).json({ error: "Kata sandi baru harus berbeda." });
      return;
    }

    const client = await pool.connect();
    try {
      await client.query("BEGIN");
      await client.query(
        "UPDATE users SET password_hash = $1, updated_at = NOW() WHERE id = $2",
        [await bcrypt.hash(parsed.data.newPassword, 12), response.locals.userId],
      );
      const currentToken = request.cookies?.[sessionCookie] as string | undefined;
      if (currentToken) {
        await client.query(
          "DELETE FROM sessions WHERE user_id = $1 AND token_hash <> $2",
          [response.locals.userId, hashToken(currentToken)],
        );
      }
      await writeAudit(client, response.locals.userId, "auth.password.changed");
      await client.query("COMMIT");
      response.status(204).end();
    } catch (error) {
      await client.query("ROLLBACK");
      throw error;
    } finally {
      client.release();
    }
  } catch (error) {
    next(error);
  }
});

app.get("/api/auth/sessions", requireSession, async (request, response, next) => {
  try {
    const token = request.cookies?.[sessionCookie] as string;
    const result = await pool.query<{
      id: string;
      user_agent: string;
      created_at: Date;
      expires_at: Date;
      is_current: boolean;
    }>(
      `SELECT id, user_agent, created_at, expires_at, token_hash = $2 AS is_current
       FROM sessions
       WHERE user_id = $1 AND expires_at > NOW()
       ORDER BY is_current DESC, created_at DESC`,
      [response.locals.userId, hashToken(token)],
    );
    response.json({
      sessions: result.rows.map((session) => ({
        id: session.id,
        device: describeDevice(session.user_agent),
        createdAt: session.created_at.toISOString(),
        expiresAt: session.expires_at.toISOString(),
        isCurrent: session.is_current,
      })),
    });
  } catch (error) {
    next(error);
  }
});

app.delete("/api/auth/sessions/:sessionId", requireSession, async (request, response, next) => {
  const parsedSessionId = sessionIdSchema.safeParse(request.params.sessionId);
  if (!parsedSessionId.success) {
    response.status(400).json({ error: "Sesi tidak valid." });
    return;
  }

  try {
    const currentToken = request.cookies?.[sessionCookie] as string;
    const client = await pool.connect();
    try {
      await client.query("BEGIN");
      const deleted = await client.query<{ token_hash: string }>(
        "DELETE FROM sessions WHERE id = $1 AND user_id = $2 RETURNING token_hash",
        [parsedSessionId.data, response.locals.userId],
      );
      const session = deleted.rows[0];
      if (!session) {
        await client.query("ROLLBACK");
        response.status(404).json({ error: "Sesi tidak ditemukan." });
        return;
      }
      const isCurrent = session.token_hash === hashToken(currentToken);
      await writeAudit(client, response.locals.userId, "auth.session.revoked", {
        session_id: parsedSessionId.data,
        current: isCurrent,
      });
      await client.query("COMMIT");
      if (isCurrent) {
        response.clearCookie(sessionCookie, { httpOnly: true, secure: isProduction, sameSite: "lax", path: "/" });
      }
      response.json({ currentRevoked: isCurrent });
    } catch (error) {
      await client.query("ROLLBACK");
      throw error;
    } finally {
      client.release();
    }
  } catch (error) {
    next(error);
  }
});

app.get("/api/auth/audit-log", requireSession, async (_request, response, next) => {
  try {
    const result = await pool.query<{ id: string; action: string; details: Record<string, unknown>; created_at: Date }>(
      "SELECT id, action, details, created_at FROM audit_logs WHERE user_id = $1 ORDER BY created_at DESC LIMIT 25",
      [response.locals.userId],
    );
    response.json({
      events: result.rows.map((event) => ({
        id: event.id,
        action: event.action,
        details: event.details,
        createdAt: event.created_at.toISOString(),
      })),
    });
  } catch (error) {
    next(error);
  }
});

app.post("/api/auth/logout", async (request, response, next) => {
  const token = request.cookies?.[sessionCookie] as string | undefined;
  try {
    if (token) {
      const client = await pool.connect();
      try {
        await client.query("BEGIN");
        const deleted = await client.query<{ user_id: string }>(
          "DELETE FROM sessions WHERE token_hash = $1 RETURNING user_id",
          [hashToken(token)],
        );
        if (deleted.rows[0]) await writeAudit(client, deleted.rows[0].user_id, "auth.logout");
        await client.query("COMMIT");
      } catch (error) {
        await client.query("ROLLBACK");
        throw error;
      } finally {
        client.release();
      }
    }
    response.clearCookie(sessionCookie, { httpOnly: true, secure: isProduction, sameSite: "lax", path: "/" });
    response.status(204).end();
  } catch (error) {
    next(error);
  }
});

app.use((error: unknown, _request: Request, response: Response, _next: NextFunction) => {
  void _next;
  console.error("Permintaan API gagal", error);
  response.status(500).json({ error: "Terjadi kendala pada server. Coba lagi nanti." });
});

app.listen(port, () => {
  console.log(`Finora API berjalan pada port ${port}.`);
});