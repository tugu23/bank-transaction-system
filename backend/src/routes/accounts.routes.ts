import { Router } from "express";
import pool from "../config/db";
import { readSession } from "../middleware/auth";

const router = Router();

// Get all accounts
router.get("/", async (request, res) => {
  const session = readSession(request);

  if (!session) {
    res.status(401).json({ success: false, message: "Нэвтэрнэ үү" });
    return;
  }

  try {
    const [rows] = await pool.execute(`
      SELECT
        a.id,
        a.user_id,
        u.username,
        u.full_name,
        u.email,
        a.account_number,
        a.balance,
        a.currency_id,
        c.code AS currency,
        c.name AS currency_name
      FROM accounts a
      INNER JOIN users u ON a.user_id = u.id
      INNER JOIN currencies c ON a.currency_id = c.id
      ${session.role === "admin" ? "" : "WHERE a.user_id = ?"}
      ORDER BY a.id DESC
    `, session.role === "admin" ? [] : [session.userId]);

    res.json({
      success: true,
      data: rows,
    });
  } catch (error) {
    console.error("Accounts fetch error:", error);

    res.status(500).json({
      success: false,
      message: "Дансны мэдээлэл татахад алдаа гарлаа",
    });
  }
});

export default router;
