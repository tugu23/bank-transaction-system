export class ExchangeRateUnavailableError extends Error {
  constructor() {
    super("Өдөр тутмын валютын ханш одоогоор авах боломжгүй байна");
    this.name = "ExchangeRateUnavailableError";
  }
}

export type ExchangeRateQuote = {
  rate: string;
  rateDate: string;
};

type CachedRates = {
  baseCode: string;
  rates: Record<string, number>;
  rateDate: string;
  expiresAt: number;
};

const providerUrl = "https://open.er-api.com/v6/latest";
const rateCache = new Map<string, CachedRates>();

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

async function loadRates(baseCode: string): Promise<CachedRates> {
  const cached = rateCache.get(baseCode);
  if (cached && cached.expiresAt > Date.now()) return cached;

  let response: Response;
  try {
    response = await fetch(`${providerUrl}/${encodeURIComponent(baseCode)}`, {
      signal: AbortSignal.timeout(6000),
    });
  } catch (error) {
    console.error("Exchange rate provider request failed:", error);
    throw new ExchangeRateUnavailableError();
  }

  if (!response.ok) {
    console.error(
      "Exchange rate provider returned an error:",
      response.status
    );
    throw new ExchangeRateUnavailableError();
  }

  let payload: unknown;
  try {
    payload = await response.json();
  } catch (error) {
    console.error("Exchange rate provider returned invalid JSON:", error);
    throw new ExchangeRateUnavailableError();
  }

  if (
    !isRecord(payload) ||
    payload.result !== "success" ||
    payload.base_code !== baseCode ||
    typeof payload.time_last_update_utc !== "string" ||
    typeof payload.time_next_update_unix !== "number" ||
    !isRecord(payload.rates)
  ) {
    console.error("Exchange rate provider returned an invalid response");
    throw new ExchangeRateUnavailableError();
  }

  const updatedAt = new Date(payload.time_last_update_utc);
  const expiresAt = payload.time_next_update_unix * 1000;
  if (
    Number.isNaN(updatedAt.getTime()) ||
    !Number.isFinite(expiresAt) ||
    expiresAt <= Date.now()
  ) {
    console.error("Exchange rate provider returned an invalid update time");
    throw new ExchangeRateUnavailableError();
  }

  const rates: Record<string, number> = {};
  for (const [code, value] of Object.entries(payload.rates)) {
    if (typeof value === "number" && Number.isFinite(value) && value > 0) {
      rates[code] = value;
    }
  }

  const result: CachedRates = {
    baseCode,
    rates,
    rateDate: updatedAt.toISOString().slice(0, 10),
    expiresAt,
  };
  rateCache.set(baseCode, result);
  return result;
}

export async function getExchangeRate(
  baseCode: string,
  targetCode: string
): Promise<ExchangeRateQuote> {
  if (baseCode === targetCode) {
    return {
      rate: "1.00000000",
      rateDate: new Date().toISOString().slice(0, 10),
    };
  }

  const data = await loadRates(baseCode);
  const rate = data.rates[targetCode];

  if (data.baseCode !== baseCode || !rate || !Number.isFinite(rate)) {
    console.error(
      `Exchange rate provider does not have ${baseCode}/${targetCode}`
    );
    throw new ExchangeRateUnavailableError();
  }

  const formattedRate = rate.toFixed(8);
  const numericRate = Number(formattedRate);
  if (
    numericRate === 0 ||
    numericRate >= 10000000000 ||
    !Number.isFinite(numericRate)
  ) {
    console.error(`Exchange rate for ${baseCode}/${targetCode} is out of range`);
    throw new ExchangeRateUnavailableError();
  }

  return {
    rate: formattedRate,
    rateDate: data.rateDate,
  };
}
