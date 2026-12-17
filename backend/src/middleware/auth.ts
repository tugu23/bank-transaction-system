import { createHmac, timingSafeEqual } from "node:crypto";
import type { NextFunction, Request, Response } from "express";

export const sessionCookieName = "go18m1_session";
export const sessionDurationMs = 12 * 60 * 60 * 1000;

const cookieOptions = {
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "lax" as const,
  path: "/",
};

type SessionData = {
  userId: number;
  username: string;
  role: "admin" | "customer";
  expiresAt: number;
};

function getSessionSecret(): string | null {
  const secret = process.env.SESSION_SECRET;
  return secret && Buffer.byteLength(secret) >= 32 ? secret : null;
}

export function isSessionSecretConfigured(): boolean {
  return getSessionSecret() !== null;
}

export function createSessionToken(
  userId: number,
  username: string,
  role: SessionData["role"]
): string | null {
  const secret = getSessionSecret();
  if (!secret) return null;

  const payload = Buffer.from(
    JSON.stringify({
      userId,
      username,
      role,
      expiresAt: Date.now() + sessionDurationMs,
    } satisfies SessionData)
  ).toString("base64url");
  const signature = createHmac("sha256", secret)
    .update(payload)
    .digest("base64url");

  return `${payload}.${signature}`;
}

export function readSession(
  request: Pick<Request, "headers">
): SessionData | null {
  const cookie = request.headers.cookie
    ?.split(";")
    .map((part) => part.trim())
    .find((part) => part.startsWith(`${sessionCookieName}=`));

  if (!cookie) return null;

  const [payload, signature, extra] = cookie
    .slice(sessionCookieName.length + 1)
    .split(".");
  const secret = getSessionSecret();

  if (!payload || !signature || extra !== undefined || !secret) return null;

  const expectedSignature = createHmac("sha256", secret)
    .update(payload)
    .digest();
  const receivedSignature = Buffer.from(signature, "base64url");

  if (
    receivedSignature.length !== expectedSignature.length ||
    !timingSafeEqual(receivedSignature, expectedSignature)
  ) {
    return null;
  }

  try {
    const data: unknown = JSON.parse(
      Buffer.from(payload, "base64url").toString("utf8")
    );

    if (
      typeof data === "object" &&
      data !== null &&
      "userId" in data &&
      typeof data.userId === "number" &&
      "username" in data &&
      typeof data.username === "string" &&
      "role" in data &&
      (data.role === "admin" || data.role === "customer") &&
      "expiresAt" in data &&
      typeof data.expiresAt === "number" &&
      data.expiresAt > Date.now()
    ) {
      return {
        userId: data.userId,
        username: data.username,
        role: data.role,
        expiresAt: data.expiresAt,
      };
    }
  } catch {
    return null;
  }

  return null;
}

export function requireAuth(
  request: Request,
  response: Response,
  next: NextFunction
): void {
  if (!readSession(request)) {
    response.status(401).json({
      success: false,
      message: "Нэвтэрнэ үү",
    });
    return;
  }

  next();
}

export function requireAdmin(
  request: Request,
  response: Response,
  next: NextFunction
): void {
  const session = readSession(request);

  if (!session) {
    response.status(401).json({
      success: false,
      message: "Нэвтэрнэ үү",
    });
    return;
  }

  if (session.role !== "admin") {
    response.status(403).json({
      success: false,
      message: "Энэ үйлдлийг зөвхөн админ хийх эрхтэй",
    });
    return;
  }

  next();
}

export { cookieOptions as sessionCookieOptions };
