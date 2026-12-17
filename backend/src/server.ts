import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import pool from "./config/db";
import dashboardRouter from "./routes/dashboard.routes";
import usersRouter from "./routes/users.routes";
import accountsRouter from "./routes/accounts.routes";
import authRouter from "./routes/auth.routes";
import transactionsRouter from "./routes/transactions.routes";
import { requireAdmin, requireAuth } from "./middleware/auth";

dotenv.config();

const app = express();
const PORT = Number(process.env.PORT || 4000);

app.use(cors({
  origin: "http://localhost:3000",
  credentials: true,
}));

app.use(express.json());
app.use("/api/auth", authRouter);
app.use("/api/dashboard", requireAuth, dashboardRouter);
app.use("/api/users", requireAuth, requireAdmin, usersRouter);
app.use("/api/accounts", requireAuth, accountsRouter);
app.use("/api/transactions", requireAuth, transactionsRouter);

app.get("/api/health", (_req, res) => {
  res.json({
    success: true,
    message: "Backend server is running",
  });
});

app.get("/api/db-test", async (_req, res) => {
  try {
    const [rows] = await pool.query("SELECT 1 AS result");

    res.json({
      success: true,
      message: "MySQL connection successful",
      data: rows,
    });
  } catch (error) {
    console.error("Database connection error:", error);
    res.status(500).json({
      success: false,
      message: "MySQL connection failed",
    });
  }
});

app.listen(PORT, () => {
  console.log(`Backend server running at http://localhost:${PORT}`);
});
