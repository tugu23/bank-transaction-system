import assert from "node:assert/strict";
import { test } from "node:test";
import {
  convertAmount,
  formatAmount,
  parseBalance,
  parsePositiveAmount,
} from "./money";

test("parses and formats amounts without floating point arithmetic", () => {
  const amount = parsePositiveAmount("123.45");
  assert.equal(amount, 12345n);
  assert.ok(amount !== null);
  assert.equal(formatAmount(amount), "123.45");
});

test("rejects invalid and out-of-range amounts", () => {
  for (const value of ["0", "-1.00", "1.001", "1e3", "10000000000000000.00"]) {
    assert.equal(parsePositiveAmount(value), null);
  }
});

test("allows a zero account balance", () => {
  assert.equal(parseBalance("0.00"), 0n);
});

test("converts and rounds to two decimal places", () => {
  assert.equal(convertAmount(10000n, "1.23456789"), 12346n);
  assert.equal(convertAmount(1n, "0.00000001"), null);
});
