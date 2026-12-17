import { createInterface } from "node:readline/promises";
import type { RowDataPacket } from "mysql2";
import bcrypt from "bcryptjs";
import pool from "../config/db";

type UserIdRow = RowDataPacket & {
  id: number;
};

function promptHidden(label: string): Promise<string> {
  const input = process.stdin;

  if (!input.isTTY) {
    return Promise.reject(
      new Error("Run this command in an interactive terminal")
    );
  }

  return new Promise((resolve, reject) => {
    const bytes: number[] = [];
    const wasRaw = input.isRaw;

    function finish(error?: Error) {
      input.removeListener("data", handleData);
      input.setRawMode(wasRaw ?? false);
      input.pause();
      process.stdout.write("\n");

      if (error) {
        reject(error);
      } else {
        resolve(Buffer.from(bytes).toString("utf8"));
      }
    }

    function handleData(chunk: Buffer) {
      for (const byte of chunk) {
        if (byte === 3) {
          finish(new Error("Password reset cancelled"));
          return;
        }

        if (byte === 10 || byte === 13) {
          finish();
          return;
        }

        if (byte === 8 || byte === 127) {
          if (bytes.length > 0) {
            let index = bytes.length - 1;
            while (index > 0 && (bytes[index] & 0xc0) === 0x80) {
              index--;
            }
            bytes.splice(index);
            process.stdout.write("\b \b");
          }
          continue;
        }

        if (byte >= 32) {
          bytes.push(byte);
          process.stdout.write("*");
        }
      }
    }

    process.stdout.write(label);
    input.setRawMode(true);
    input.resume();
    input.on("data", handleData);
  });
}

async function main() {
  try {
    const usernamePrompt = createInterface({
      input: process.stdin,
      output: process.stdout,
    });
    const username = (await usernamePrompt.question("Username: ")).trim();
    usernamePrompt.close();

    if (!username) {
      throw new Error("Username is required");
    }

    const password = await promptHidden("New password: ");
    const confirmation = await promptHidden("Confirm new password: ");

    if ([...password].length < 8) {
      throw new Error("Password must contain at least 8 characters");
    }
    if (password !== confirmation) {
      throw new Error("The passwords do not match");
    }

    const confirmPrompt = createInterface({
      input: process.stdin,
      output: process.stdout,
    });
    const answer = await confirmPrompt.question(
      `Reset the password for "${username}"? [y/N]: `
    );
    confirmPrompt.close();

    if (!/^y(es)?$/i.test(answer.trim())) {
      console.log("Password reset cancelled");
      return;
    }

    const [users] = await pool.execute<UserIdRow[]>(
      "SELECT id FROM users WHERE username = ? LIMIT 1",
      [username]
    );
    const user = users[0];

    if (!user) {
      throw new Error("No user found with that username");
    }

    const passwordHash = await bcrypt.hash(password, 10);
    await pool.execute("UPDATE users SET password = ? WHERE id = ?", [
      passwordHash,
      user.id,
    ]);

    console.log("Password updated. You can now sign in with the new password.");
  } finally {
    await pool.end();
  }
}

main().catch((error: unknown) => {
  console.error(
    "Password reset failed:",
    error instanceof Error ? error.message : "Unexpected error"
  );
  process.exitCode = 1;
});
