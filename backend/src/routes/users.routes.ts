import { Router } from "express";
import type { ResultSetHeader } from "mysql2";
import pool from "../config/db";
import bcrypt from "bcryptjs";

const router = Router();

// GET: Хэрэглэгчдийн жагсаалт
router.get("/", async (_req, res) => {
  try {
    const [users] = await pool.query(`
      SELECT
        id,
        username,
        email,
        full_name,
        phone,
        role
      FROM users
      ORDER BY id DESC
    `);

    res.json({
      success: true,
      data: users,
    });
  } catch (error) {
    console.error("Users API error:", error);

    res.status(500).json({
      success: false,
      message: "Хэрэглэгчдийн мэдээлэл авахад алдаа гарлаа",
    });
  }
});

// POST: Шинэ хэрэглэгч бүртгэх
router.post("/", async (req, res) => {
  try {
    const { username, email, password, full_name, phone } = req.body;

    if (!username || !email || !password) {
      res.status(400).json({
        success: false,
        message: "Бүх талбарыг бөглөнө үү",
      });
      return;
    }

    if (
      typeof username !== "string" ||
      typeof email !== "string" ||
      typeof password !== "string"
    ) {
      res.status(400).json({
        success: false,
        message: "Оруулсан мэдээллийн төрөл буруу байна",
      });
      return;
    }

    if (password.length < 8) {
      res.status(400).json({
        success: false,
        message: "Нууц үг хамгийн багадаа 8 тэмдэгт байна",
      });
      return;
    }

    if (
      (full_name !== undefined &&
        (typeof full_name !== "string" || full_name.trim().length > 100)) ||
      (phone !== undefined &&
        (typeof phone !== "string" || phone.trim().length > 20))
    ) {
      res.status(400).json({
        success: false,
        message: "Нэр эсвэл утасны дугаарын формат буруу байна",
      });
      return;
    }

    const hashedPassword = await bcrypt.hash(password, 10);

    const [result] = await pool.execute<ResultSetHeader>(
      "INSERT INTO users (username, email, password, full_name, phone) VALUES (?, ?, ?, ?, ?)",
      [
        username.trim(),
        email.trim(),
        hashedPassword,
        typeof full_name === "string" && full_name.trim()
          ? full_name.trim()
          : username.trim(),
        typeof phone === "string" && phone.trim() ? phone.trim() : null,
      ]
    );

    res.status(201).json({
      success: true,
      message: "Хэрэглэгч амжилттай бүртгэгдлээ",
      userId: result.insertId,
    });
  } catch (error: any) {
    console.error("Create user error:", error);

    if (error.code === "ER_DUP_ENTRY") {
      res.status(409).json({
        success: false,
        message: "Username эсвэл email бүртгэлтэй байна",
      });
      return;
    }

    res.status(500).json({
      success: false,
      message: "Хэрэглэгч бүртгэхэд алдаа гарлаа",
    });
  }
});

export default router;
