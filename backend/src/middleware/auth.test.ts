import assert from "node:assert/strict";
import { test } from "node:test";
import {
  createSessionToken,
  readSession,
  sessionCookieName,
  sessionDurationMs,
} from "./auth";

const sessionSecret = "test-secret-value-that-is-at-least-32-characters";

function withSessionSecret(run: () => void): void {
  const previousSecret = process.env.SESSION_SECRET;
  process.env.SESSION_SECRET = sessionSecret;

  try {
    run();
  } finally {
    if (previousSecret === undefined) {
      delete process.env.SESSION_SECRET;
    } else {
      process.env.SESSION_SECRET = previousSecret;
    }
  }
}

test("reads a valid signed session cookie", () => {
  withSessionSecret(() => {
    const token = createSessionToken(42, "test-user", "customer");
    assert.ok(token);

    const session = readSession({
      headers: { cookie: `${sessionCookieName}=${token}` },
    });

    assert.equal(session?.userId, 42);
    assert.equal(session?.username, "test-user");
    assert.equal(session?.role, "customer");
  });
});

test("rejects a tampered session cookie", () => {
  withSessionSecret(() => {
    const token = createSessionToken(42, "test-user", "customer");
    assert.ok(token);
    const tamperedToken = `${token.slice(0, -1)}${
      token.endsWith("a") ? "b" : "a"
    }`;

    const session = readSession({
      headers: { cookie: `${sessionCookieName}=${tamperedToken}` },
    });

    assert.equal(session, null);
  });
});

test("rejects an expired session cookie", () => {
  withSessionSecret(() => {
    const originalNow = Date.now;
    let token: string | null = null;

    try {
      Date.now = () => 1_000;
      token = createSessionToken(42, "test-user", "customer");
      Date.now = () => sessionDurationMs + 1_001;
    } finally {
      if (Date.now !== originalNow) Date.now = originalNow;
    }

    assert.ok(token);
    const session = readSession({
      headers: { cookie: `${sessionCookieName}=${token}` },
    });

    assert.equal(session, null);
  });
});

test("rejects a session when the secret is missing", () => {
  const previousSecret = process.env.SESSION_SECRET;
  delete process.env.SESSION_SECRET;

  try {
    const session = readSession({
      headers: { cookie: `${sessionCookieName}=invalid.token` },
    });
    assert.equal(session, null);
  } finally {
    if (previousSecret !== undefined) {
      process.env.SESSION_SECRET = previousSecret;
    }
  }
});
