import { Router } from "express";
import type { ResultSetHeader, RowDataPacket } from "mysql2";
import bcrypt from "bcryptjs";
import pool from "../config/db";
import {
  createSessionToken,
  isSessionSecretConfigured,
  readSession,
  sessionCookieName,
  sessionCookieOptions,
  sessionDurationMs,
} from "../middleware/auth";

type UserRow = RowDataPacket & {
  id: number;
  username: string;
  password: string;
  role: "admin" | "customer";
};

type ProfileRow = RowDataPacket & {
  id: number;
  username: string;
  email: string;
  full_name: string;
  phone: string | null;
  role: "admin" | "customer";
};

type PasswordRow = RowDataPacket & {
  id: number;
  password: string;
};

const router = Router();

router.post("/login", async (request, response) => {
  const username =
    typeof request.body?.username === "string"
      ? request.body.username.trim()
      : "";
  const password =
    typeof request.body?.password === "string" ? request.body.password : "";

  if (!username || !password) {
    response.status(400).json({
      success: false,
      message: "Хэрэглэгчийн нэр болон нууц үгээ оруулна уу",
    });
    return;
  }

  if (!isSessionSecretConfigured()) {
    console.error("SESSION_SECRET must contain at least 32 characters");
    response.status(500).json({
      success: false,
      message: "Нэвтрэх тохиргоо дутуу байна",
    });
    return;
  }

  try {
    const [users] = await pool.execute<UserRow[]>(
      "SELECT id, username, password, role FROM users WHERE username = ? LIMIT 1",
      [username]
    );
    const user = users[0];

    if (!user || !(await bcrypt.compare(password, user.password))) {
      response.status(401).json({
        success: false,
        message: "Хэрэглэгчийн нэр эсвэл нууц үг буруу байна",
      });
      return;
    }

    const token = createSessionToken(user.id, user.username, user.role);
    if (!token) {
      console.error("Unable to create a session token");
      response.status(500).json({
        success: false,
        message: "Нэвтрэх үед алдаа гарлаа",
      });
      return;
    }

    response.cookie(sessionCookieName, token, {
      ...sessionCookieOptions,
      maxAge: sessionDurationMs,
    });
    response.json({
      success: true,
      data: {
        id: user.id,
        username: user.username,
        role: user.role,
      },
    });
  } catch (error) {
    console.error("Login error:", error);
    response.status(500).json({
      success: false,
      message: "Нэвтрэх үед алдаа гарлаа",
    });
  }
});

router.get("/me", async (request, response) => {
  const session = readSession(request);

  if (!session) {
    response.status(401).json({
      success: false,
      message: "Нэвтэрнэ үү",
    });
    return;
  }

  try {
    const [users] = await pool.execute<ProfileRow[]>(
      "SELECT id, username, email, full_name, phone, role FROM users WHERE id = ? AND username = ? LIMIT 1",
      [session.userId, session.username]
    );
    const user = users[0];

    if (!user) {
      response.clearCookie(sessionCookieName, sessionCookieOptions);
      response.status(401).json({
        success: false,
        message: "Таны нэвтрэлтийн сесс хүчингүй болсон байна. Дахин нэвтэрнэ үү",
      });
      return;
    }

    if (user.role !== session.role) {
      response.clearCookie(sessionCookieName, sessionCookieOptions);
      response.status(401).json({
        success: false,
        message: "Таны эрх шинэчлэгдсэн байна. Дахин нэвтэрнэ үү",
      });
      return;
    }

    response.json({
      success: true,
      data: {
        id: user.id,
        username: user.username,
        role: user.role,
      },
    });
  } catch (error) {
    console.error("Session user verification error:", error);
    response.status(500).json({
      success: false,
      message: "Нэвтрэлтийг шалгахад алдаа гарлаа",
    });
  }
});

router.get("/profile", async (request, response) => {
  const session = readSession(request);

  if (!session) {
    response.status(401).json({
      success: false,
      message: "Нэвтэрнэ үү",
    });
    return;
  }

  try {
    const [users] = await pool.execute<ProfileRow[]>(
      "SELECT id, username, email, full_name, phone, role FROM users WHERE id = ? AND username = ? LIMIT 1",
      [session.userId, session.username]
    );
    const user = users[0];

    if (!user) {
      response.clearCookie(sessionCookieName, sessionCookieOptions);
      response.status(401).json({
        success: false,
        message: "Таны нэвтрэлтийн сесс хүчингүй болсон байна. Дахин нэвтэрнэ үү",
      });
      return;
    }

    if (user.role !== session.role) {
      response.clearCookie(sessionCookieName, sessionCookieOptions);
      response.status(401).json({
        success: false,
        message: "Таны эрх шинэчлэгдсэн байна. Дахин нэвтэрнэ үү",
      });
      return;
    }

    response.json({
      success: true,
      data: {
        id: user.id,
        username: user.username,
        email: user.email,
        fullName: user.full_name,
        phone: user.phone,
        role: user.role,
      },
    });
  } catch (error) {
    console.error("Profile fetch error:", error);
    response.status(500).json({
      success: false,
      message: "Профайл мэдээлэл авахад алдаа гарлаа",
    });
  }
});

router.put("/password", async (request, response) => {
  const session = readSession(request);

  if (!session) {
    response.status(401).json({
      success: false,
      message: "Нэвтэрнэ үү",
    });
    return;
  }

  const currentPassword =
    typeof request.body?.currentPassword === "string"
      ? request.body.currentPassword
      : "";
  const newPassword =
    typeof request.body?.newPassword === "string"
      ? request.body.newPassword
      : "";

  if (!currentPassword || !newPassword) {
    response.status(400).json({
      success: false,
      message: "Одоогийн болон шинэ нууц үгээ оруулна уу",
    });
    return;
  }

  if ([...newPassword].length < 8 || Buffer.byteLength(newPassword, "utf8") > 72) {
    response.status(400).json({
      success: false,
      message: "Шинэ нууц үг 8-аас доошгүй, 72 байтаас ихгүй байна",
    });
    return;
  }

  if (currentPassword === newPassword) {
    response.status(400).json({
      success: false,
      message: "Шинэ нууц үг одоогийн нууц үгтэй ижил байж болохгүй",
    });
    return;
  }

  try {
    const [users] = await pool.execute<PasswordRow[]>(
      "SELECT id, password FROM users WHERE id = ? AND username = ? LIMIT 1",
      [session.userId, session.username]
    );
    const user = users[0];

    if (!user) {
      response.clearCookie(sessionCookieName, sessionCookieOptions);
      response.status(401).json({
        success: false,
        message: "Таны нэвтрэлтийн сесс хүчингүй болсон байна. Дахин нэвтэрнэ үү",
      });
      return;
    }

    if (!(await bcrypt.compare(currentPassword, user.password))) {
      response.status(401).json({
        success: false,
        message: "Одоогийн нууц үг буруу байна",
      });
      return;
    }

    const passwordHash = await bcrypt.hash(newPassword, 10);
    const [updateResult] = await pool.execute<ResultSetHeader>(
      "UPDATE users SET password = ? WHERE id = ? AND password = ?",
      [passwordHash, user.id, user.password]
    );

    if (updateResult.affectedRows !== 1) {
      response.status(409).json({
        success: false,
        message: "Нууц үг зэрэг өөрчлөгдсөн байна. Дахин оролдоно уу",
      });
      return;
    }

    response.json({
      success: true,
      message: "Нууц үг амжилттай шинэчлэгдлээ",
    });
  } catch (error) {
    console.error("Password update error:", error);
    response.status(500).json({
      success: false,
      message: "Нууц үг шинэчлэхэд алдаа гарлаа",
    });
  }
});

router.post("/logout", (_request, response) => {
  response.clearCookie(sessionCookieName, sessionCookieOptions);
  response.json({ success: true });
});

export default router;
