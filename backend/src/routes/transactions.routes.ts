import { Router } from "express";
import type { ResultSetHeader, RowDataPacket } from "mysql2";
import pool from "../config/db";
import {
  ExchangeRateUnavailableError,
  getExchangeRate,
} from "../services/exchange-rate.service";
import {
  convertAmount,
  formatAmount,
  parseBalance,
  parsePositiveAmount,
} from "../services/money";
import { readSession } from "../middleware/auth";

type AccountCurrencyRow = RowDataPacket & {
  id: number;
  user_id: number;
  balance: string;
  currency_id: number;
  currency_code: string;
};

type LockedAccountRow = RowDataPacket & {
  id: number;
  user_id: number;
  balance: string;
  currency_id: number;
};

type TransactionRow = RowDataPacket & {
  id: number;
  sender_account: string;
  sender_username: string;
  receiver_account: string;
  receiver_username: string;
  amount: string;
  currency: string;
  receiver_amount: string | null;
  receiver_currency: string | null;
  exchange_rate: string | null;
  exchange_rate_date: string | null;
  description: string | null;
  created_at: Date | string | null;
};

type TransferInput = {
  senderAccountId: number;
  receiverAccountId: number;
  currencyId: number;
  amount: string;
  description: string;
};

class TransferError extends Error {
  constructor(
    public readonly status: number,
    message: string
  ) {
    super(message);
    this.name = "TransferError";
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function readPositiveId(value: unknown): number | null {
  return typeof value === "number" &&
    Number.isSafeInteger(value) &&
    value > 0
    ? value
    : null;
}

function readTransferInput(value: unknown): TransferInput {
  if (!isRecord(value)) {
    throw new TransferError(400, "Гүйлгээний мэдээлэл буруу байна");
  }

  const senderAccountId = readPositiveId(value.sender_account_id);
  const receiverAccountId = readPositiveId(value.receiver_account_id);
  const currencyId = readPositiveId(value.currency_id);
  const amount = value.amount;
  const description =
    typeof value.description === "string" ? value.description.trim() : "";

  if (!senderAccountId || !receiverAccountId || !currencyId) {
    throw new TransferError(400, "Данс болон валютыг зөв сонгоно уу");
  }
  if (senderAccountId === receiverAccountId) {
    throw new TransferError(400, "Ижил данс хооронд гүйлгээ хийх боломжгүй");
  }
  if (typeof amount !== "string" || parsePositiveAmount(amount) === null) {
    throw new TransferError(
      400,
      "Гүйлгээний дүн 0-ээс их, хоёр орны нарийвчлалтай байна"
    );
  }
  if (!description || description.length > 255) {
    throw new TransferError(
      400,
      "Гүйлгээний утгыг 1-255 тэмдэгтээр оруулна уу"
    );
  }

  return {
    senderAccountId,
    receiverAccountId,
    currencyId,
    amount,
    description,
  };
}

async function createTransfer(
  input: TransferInput,
  session: NonNullable<ReturnType<typeof readSession>>
) {
  const [accountRows] = await pool.execute<AccountCurrencyRow[]>(
    `    SELECT a.id, a.user_id, a.balance, a.currency_id, c.code AS currency_code
     FROM accounts a
     INNER JOIN currencies c ON c.id = a.currency_id
     WHERE a.id IN (?, ?)`,
    [input.senderAccountId, input.receiverAccountId]
  );
  const sender = accountRows.find(
    (account) => account.id === input.senderAccountId
  );
  const receiver = accountRows.find(
    (account) => account.id === input.receiverAccountId
  );

  if (!sender || !receiver) {
    throw new TransferError(404, "Илгээгч эсвэл хүлээн авагч данс олдсонгүй");
  }
  if (session.role !== "admin" && sender.user_id !== session.userId) {
    throw new TransferError(
      403,
      "Та зөвхөн өөрийн данснаас гүйлгээ хийх боломжтой"
    );
  }
  if (sender.currency_id !== input.currencyId) {
    throw new TransferError(
      400,
      "Гүйлгээний валют илгээгч дансны валюттай таарахгүй байна"
    );
  }

  const amountMinorUnits = parsePositiveAmount(input.amount);
  const senderBalance = parseBalance(sender.balance);
  if (amountMinorUnits === null) {
    throw new TransferError(400, "Гүйлгээний дүн буруу байна");
  }
  if (senderBalance === null) {
    throw new TransferError(500, "Дансны үлдэгдлийн формат буруу байна");
  }
  if (senderBalance < amountMinorUnits) {
    throw new TransferError(409, "Дансны үлдэгдэл хүрэлцэхгүй байна");
  }

  const quote = await getExchangeRate(
    sender.currency_code,
    receiver.currency_code
  );

  const receiverAmountMinorUnits = convertAmount(
    amountMinorUnits,
    quote.rate
  );
  if (receiverAmountMinorUnits === null) {
    throw new TransferError(
      400,
      "Хөрвүүлсэн дүн 0.01-ээс бага эсвэл зөвшөөрөгдөх хэмжээнээс их байна"
    );
  }

  const connection = await pool.getConnection();

  try {
    await connection.beginTransaction();

    try {
      const lockedAccounts = new Map<number, LockedAccountRow>();
      const accountIds = [
        input.senderAccountId,
        input.receiverAccountId,
      ].sort((a, b) => a - b);

      for (const accountId of accountIds) {
        const [rows] = await connection.execute<LockedAccountRow[]>(
          "SELECT id, user_id, balance, currency_id FROM accounts WHERE id = ? FOR UPDATE",
          [accountId]
        );
        if (rows[0]) lockedAccounts.set(accountId, rows[0]);
      }

      const lockedSender = lockedAccounts.get(input.senderAccountId);
      const lockedReceiver = lockedAccounts.get(input.receiverAccountId);

      if (!lockedSender || !lockedReceiver) {
        throw new TransferError(404, "Данс олдсонгүй");
      }
      if (
        lockedSender.currency_id !== sender.currency_id ||
        lockedReceiver.currency_id !== receiver.currency_id
      ) {
        throw new TransferError(
          409,
          "Дансны валют өөрчлөгдсөн тул дахин оролдоно уу"
        );
      }
      if (session.role !== "admin" && lockedSender.user_id !== session.userId) {
        throw new TransferError(
          403,
          "Та зөвхөн өөрийн данснаас гүйлгээ хийх боломжтой"
        );
      }

      const senderBalance = parseBalance(lockedSender.balance);
      if (senderBalance === null) {
        throw new TransferError(500, "Дансны үлдэгдлийн формат буруу байна");
      }
      if (senderBalance < amountMinorUnits) {
        throw new TransferError(409, "Дансны үлдэгдэл хүрэлцэхгүй байна");
      }

      const amount = formatAmount(amountMinorUnits);
      const receiverAmount = formatAmount(receiverAmountMinorUnits);
      const [debitResult] = await connection.execute<ResultSetHeader>(
        "UPDATE accounts SET balance = balance - ? WHERE id = ? AND balance >= ?",
        [amount, input.senderAccountId, amount]
      );
      if (debitResult.affectedRows !== 1) {
        throw new TransferError(409, "Дансны үлдэгдэл хүрэлцэхгүй байна");
      }

      const [creditResult] = await connection.execute<ResultSetHeader>(
        "UPDATE accounts SET balance = balance + ? WHERE id = ?",
        [receiverAmount, input.receiverAccountId]
      );
      if (creditResult.affectedRows !== 1) {
        throw new TransferError(
          500,
          "Хүлээн авагчийн дансыг шинэчилж чадсангүй"
        );
      }

      const [insertResult] = await connection.execute<ResultSetHeader>(
        `INSERT INTO transactions (
          sender_account_id,
          receiver_account_id,
          amount,
          currency_id,
          receiver_amount,
          receiver_currency_id,
          exchange_rate,
          exchange_rate_date,
          description
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          input.senderAccountId,
          input.receiverAccountId,
          amount,
          sender.currency_id,
          receiverAmount,
          receiver.currency_id,
          quote.rate,
          quote.rateDate,
          input.description,
        ]
      );

      await connection.commit();

      return {
        id: insertResult.insertId,
        amount,
        currency: sender.currency_code,
        receiverAmount,
        receiverCurrency: receiver.currency_code,
        exchangeRate: quote.rate,
        exchangeRateDate: quote.rateDate,
      };
    } catch (error) {
      try {
        await connection.rollback();
      } catch (rollbackError) {
        console.error("Transaction rollback error:", rollbackError);
      }
      throw error;
    }
  } finally {
    connection.release();
  }
}

const router = Router();

router.get("/recipients", async (request, response) => {
  const rawSearch = request.query.q;
  if (typeof rawSearch !== "string" || rawSearch.trim().length < 2) {
    response.status(400).json({
      success: false,
      message: "Хүлээн авагчийг нэр эсвэл утасны дугаараар дор хаяж 2 тэмдэгтээр хайна уу",
    });
    return;
  }

  const search = rawSearch.trim();
  if (search.length > 100) {
    response.status(400).json({
      success: false,
      message: "Хайлтын утга 100 тэмдэгтээс урт байж болохгүй",
    });
    return;
  }

  try {
    const [recipients] = await pool.execute(
      `SELECT
        a.id,
        u.username,
        u.full_name,
        CASE
          WHEN u.phone IS NULL THEN NULL
          ELSE CONCAT(
            SUBSTRING(u.phone, 1, 4),
            REPEAT('*', GREATEST(0, CHAR_LENGTH(u.phone) - 7)),
            RIGHT(u.phone, 3)
          )
        END AS phone,
        CONCAT(
          REPEAT('*', GREATEST(0, CHAR_LENGTH(a.account_number) - 4)),
          RIGHT(a.account_number, 4)
        ) AS account_number,
        a.currency_id,
        c.code AS currency,
        c.name AS currency_name
      FROM users u
      INNER JOIN accounts a ON a.user_id = u.id
      INNER JOIN currencies c ON c.id = a.currency_id
      WHERE u.full_name LIKE ?
        OR u.username LIKE ?
        OR u.phone LIKE ?
      ORDER BY u.full_name, a.account_number
      LIMIT 30`,
      [`%${search}%`, `%${search}%`, `%${search}%`]
    );

    response.json({ success: true, data: recipients });
  } catch (error) {
    console.error("Recipient search error:", error);
    response.status(500).json({
      success: false,
      message: "Хүлээн авагч хайхад алдаа гарлаа",
    });
  }
});

router.get("/", async (request, response) => {
  const session = readSession(request);
  if (!session) {
    response.status(401).json({ success: false, message: "Нэвтэрнэ үү" });
    return;
  }

  const rawSearch = request.query.q;
  if (rawSearch !== undefined && typeof rawSearch !== "string") {
    response.status(400).json({
      success: false,
      message: "Хайлтын утга буруу байна",
    });
    return;
  }

  const search = rawSearch?.trim() ?? "";
  if (search.length > 100) {
    response.status(400).json({
      success: false,
      message: "Хайлтын утга 100 тэмдэгтээс урт байж болохгүй",
    });
    return;
  }

  try {
    const conditions: string[] = [];
    const params: (number | string)[] = [];

    if (session.role !== "admin") {
      conditions.push("(sender.user_id = ? OR receiver.user_id = ?)");
      params.push(session.userId, session.userId);
    }

    if (search) {
      conditions.push(`(
           sender.account_number LIKE ?
           OR receiver.account_number LIKE ?
           OR t.description LIKE ?
           OR source_currency.code LIKE ?
           OR target_currency.code LIKE ?
           OR sender_user.full_name LIKE ?
           OR receiver_user.full_name LIKE ?
           OR sender_user.username LIKE ?
           OR receiver_user.username LIKE ?
           OR sender_user.phone LIKE ?
           OR receiver_user.phone LIKE ?)`);
      params.push(...Array(11).fill(`%${search}%`));
    }
    const whereClause = conditions.length
      ? `WHERE ${conditions.join(" AND ")}`
      : "";

    const [transactions] = await pool.execute<TransactionRow[]>(
      `SELECT
        t.id,
        sender.account_number AS sender_account,
        sender_user.username AS sender_username,
        receiver.account_number AS receiver_account,
        receiver_user.username AS receiver_username,
        t.amount,
        source_currency.code AS currency,
        t.receiver_amount,
        target_currency.code AS receiver_currency,
        t.exchange_rate,
        t.exchange_rate_date,
        t.description,
        t.created_at
      FROM transactions t
      INNER JOIN accounts sender ON sender.id = t.sender_account_id
      INNER JOIN users sender_user ON sender_user.id = sender.user_id
      INNER JOIN accounts receiver ON receiver.id = t.receiver_account_id
      INNER JOIN users receiver_user ON receiver_user.id = receiver.user_id
      INNER JOIN currencies source_currency ON source_currency.id = t.currency_id
      LEFT JOIN currencies target_currency
        ON target_currency.id = t.receiver_currency_id
      ${whereClause}
      ORDER BY t.created_at DESC, t.id DESC
      LIMIT 100`,
      params
    );

    response.json({ success: true, data: transactions });
  } catch (error) {
    console.error("Transactions fetch error:", error);
    response.status(500).json({
      success: false,
      message: "Гүйлгээний жагсаалт авахад алдаа гарлаа",
    });
  }
});

router.post("/", async (request, response) => {
  const session = readSession(request);
  if (!session) {
    response.status(401).json({ success: false, message: "Нэвтэрнэ үү" });
    return;
  }

  let input: TransferInput;
  try {
    const body: unknown = request.body;
    input = readTransferInput(body);
  } catch (error) {
    if (error instanceof TransferError) {
      response.status(error.status).json({
        success: false,
        message: error.message,
      });
      return;
    }
    throw error;
  }

  try {
    const transaction = await createTransfer(input, session);
    response.status(201).json({
      success: true,
      message: "Гүйлгээ амжилттай хийгдлээ",
      data: transaction,
    });
  } catch (error) {
    if (error instanceof TransferError) {
      response.status(error.status).json({
        success: false,
        message: error.message,
      });
      return;
    }
    if (error instanceof ExchangeRateUnavailableError) {
      response.status(503).json({
        success: false,
        message: error.message,
      });
      return;
    }

    console.error("Transaction creation error:", error);
    response.status(500).json({
      success: false,
      message: "Гүйлгээ хийхэд алдаа гарлаа",
    });
  }
});

export default router;
