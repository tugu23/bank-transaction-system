import { Router } from "express";
import type { RowDataPacket } from "mysql2";
import pool from "../config/db";
import { readSession } from "../middleware/auth";

type CountRow = RowDataPacket & {
  total: number;
};

const router = Router();

router.get("/", async (request, response) => {
  const session = readSession(request);

  if (!session) {
    response.status(401).json({ success: false, message: "Нэвтэрнэ үү" });
    return;
  }

  try {
    const isAdmin = session.role === "admin";
    const accountFilter = isAdmin ? "" : "WHERE a.user_id = ?";
    const transactionFilter = isAdmin
      ? ""
      : "WHERE sender.user_id = ? OR receiver.user_id = ?";
    const accountParams = isAdmin ? [] : [session.userId];
    const transactionParams = isAdmin
      ? []
      : [session.userId, session.userId];

    let totalUsers: number | null = null;
    if (isAdmin) {
      const [users] = await pool.query<CountRow[]>(
        "SELECT COUNT(*) AS total FROM users"
      );
      totalUsers = users[0]?.total ?? 0;
    }
    const [accounts] = await pool.execute<CountRow[]>(
      `SELECT COUNT(*) AS total FROM accounts a ${accountFilter}`,
      accountParams
    );
    const [transactions] = await pool.execute<CountRow[]>(
      `SELECT COUNT(*) AS total
       FROM transactions t
       INNER JOIN accounts sender ON sender.id = t.sender_account_id
       INNER JOIN accounts receiver ON receiver.id = t.receiver_account_id
       ${transactionFilter}`,
      transactionParams
    );
    const [balances] = await pool.execute(
      `SELECT
        c.code AS currency,
        c.name AS currency_name,
        COALESCE(SUM(a.balance), 0) AS total_balance
      FROM currencies c
      LEFT JOIN accounts a
        ON a.currency_id = c.id ${isAdmin ? "" : "AND a.user_id = ?"}
      GROUP BY c.id, c.code, c.name`,
      accountParams
    );
    const [recentTransactions] = await pool.execute(
      `SELECT
        t.id,
        sender.account_number AS sender_account,
        receiver.account_number AS receiver_account,
        t.amount,
        c.code AS currency,
        t.description,
        t.created_at
      FROM transactions t
      INNER JOIN accounts sender ON sender.id = t.sender_account_id
      INNER JOIN accounts receiver ON receiver.id = t.receiver_account_id
      INNER JOIN currencies c ON c.id = t.currency_id
      ${transactionFilter}
      ORDER BY t.created_at DESC, t.id DESC
      LIMIT 5`,
      transactionParams
    );

    response.json({
      success: true,
      data: {
        role: session.role,
        totalUsers,
        totalAccounts: accounts[0]?.total ?? 0,
        totalTransactions: transactions[0]?.total ?? 0,
        balances,
        recentTransactions,
      },
    });
  } catch (error) {
    console.error("Dashboard API error:", error);

    response.status(500).json({
      success: false,
      message: "Dashboard мэдээлэл авахад алдаа гарлаа",
    });
  }
});

export default router;
