const maxMinorUnits = 999999999999999999n;

function parseDecimal(value: string): bigint | null {
  const match = /^(\d{1,16})(?:\.(\d{1,2}))?$/.exec(value);
  if (!match) return null;

  const whole = BigInt(match[1]);
  const fraction = BigInt((match[2] ?? "").padEnd(2, "0") || "0");
  const minorUnits = whole * 100n + fraction;

  return minorUnits <= maxMinorUnits ? minorUnits : null;
}

export function parsePositiveAmount(value: unknown): bigint | null {
  if (typeof value !== "string") return null;

  const amount = parseDecimal(value);
  return amount !== null && amount > 0n ? amount : null;
}

export function parseBalance(value: string): bigint | null {
  return parseDecimal(value);
}

export function formatAmount(minorUnits: bigint): string {
  const whole = minorUnits / 100n;
  const fraction = (minorUnits % 100n).toString().padStart(2, "0");
  return `${whole}.${fraction}`;
}

function parseScaledDecimal(value: string, decimalPlaces: number): bigint | null {
  const match = /^(\d+)(?:\.(\d+))?$/.exec(value);
  if (!match || (match[2]?.length ?? 0) > decimalPlaces) return null;

  const scale = 10n ** BigInt(decimalPlaces);
  const fraction = BigInt((match[2] ?? "").padEnd(decimalPlaces, "0") || "0");
  return BigInt(match[1]) * scale + fraction;
}

export function convertAmount(
  amountMinorUnits: bigint,
  exchangeRate: string
): bigint | null {
  const rateScaled = parseScaledDecimal(exchangeRate, 8);
  if (rateScaled === null || rateScaled <= 0n) return null;

  const converted =
    (amountMinorUnits * rateScaled + 50000000n) / 100000000n;
  return converted > 0n && converted <= maxMinorUnits ? converted : null;
}
