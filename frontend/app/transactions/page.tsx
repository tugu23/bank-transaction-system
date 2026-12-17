"use client";

import { useEffect, useMemo, useState, type FormEvent } from "react";
import { RefreshCw, Search, ArrowLeftRight } from "lucide-react";
import Sidebar from "../components/Sidebar";

type Account = {
  id: number;
  user_id: number;
  username: string;
  full_name: string;
  phone?: string | null;
  account_number: string;
  balance: string;
  currency_id: number;
  currency: string;
  currency_name: string;
};

type RecipientAccount = {
  id: number;
  username: string;
  full_name: string;
  phone: string | null;
  account_number: string;
  currency: string;
  currency_name: string;
};

type Transaction = {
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
  created_at: string | null;
};

type ApiResult<T> = {
  success: boolean;
  message?: string;
  data: T;
};

async function fetchAccounts(): Promise<Account[]> {
  const response = await fetch(
    `${process.env.NEXT_PUBLIC_API_URL}/api/accounts`,
    { credentials: "include" }
  );
  const result: ApiResult<Account[]> = await response.json();

  if (!response.ok || !result.success) {
    throw new Error(result.message || "Дансны мэдээлэл авахад алдаа гарлаа");
  }

  return result.data;
}

async function fetchTransactions(search: string): Promise<Transaction[]> {
  const query = new URLSearchParams();
  if (search.trim()) query.set("q", search.trim());

  const response = await fetch(
    `${process.env.NEXT_PUBLIC_API_URL}/api/transactions?${query.toString()}`,
    { credentials: "include" }
  );
  const result: ApiResult<Transaction[]> = await response.json();

  if (!response.ok || !result.success) {
    throw new Error(result.message || "Гүйлгээ татахад алдаа гарлаа");
  }

  return result.data;
}

async function fetchRecipients(search: string): Promise<RecipientAccount[]> {
  const query = new URLSearchParams({ q: search.trim() });
  const response = await fetch(
    `${process.env.NEXT_PUBLIC_API_URL}/api/transactions/recipients?${query.toString()}`,
    { credentials: "include" }
  );
  const result: ApiResult<RecipientAccount[]> = await response.json();

  if (!response.ok || !result.success) {
    throw new Error(result.message || "Хүлээн авагч хайхад алдаа гарлаа");
  }

  return result.data;
}

export default function TransactionsPage() {
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [recipients, setRecipients] = useState<RecipientAccount[]>([]);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [senderAccountId, setSenderAccountId] = useState("");
  const [receiverAccountId, setReceiverAccountId] = useState("");
  const [recipientSearch, setRecipientSearch] = useState("");
  const [recipientsSearched, setRecipientsSearched] = useState(false);
  const [amount, setAmount] = useState("");
  const [description, setDescription] = useState("");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [searching, setSearching] = useState(false);
  const [searchingRecipients, setSearchingRecipients] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  useEffect(() => {
    let active = true;

    Promise.all([fetchAccounts(), fetchTransactions("")])
      .then(([accountData, transactionData]) => {
        if (!active) return;
        setAccounts(accountData);
        setTransactions(transactionData);
        setSenderAccountId(String(accountData[0]?.id ?? ""));
      })
      .catch((err: unknown) => {
        if (active) {
          setError(err instanceof Error ? err.message : "Алдаа гарлаа");
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const sender = accounts.find(
    (account) => String(account.id) === senderAccountId
  );
  const receiver = recipients.find(
    (account) => String(account.id) === receiverAccountId
  );

  const currencyOptions = useMemo(() => {
    const currencies = new Map<number, { id: number; code: string; name: string }>();
    for (const account of accounts) {
      currencies.set(account.currency_id, {
        id: account.currency_id,
        code: account.currency,
        name: account.currency_name,
      });
    }
    return [...currencies.values()];
  }, [accounts]);

  async function handleSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSearching(true);
    setError("");

    try {
      setTransactions(await fetchTransactions(search));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Алдаа гарлаа");
    } finally {
      setSearching(false);
    }
  }

  async function handleRecipientSearch() {
    const query = recipientSearch.trim();
    if (query.length < 2) {
      setError("Хүлээн авагчийг нэр эсвэл утасны дугаараар дор хаяж 2 тэмдэгтээр хайна уу");
      return;
    }

    setSearchingRecipients(true);
    setError("");
    setRecipientsSearched(true);
    setReceiverAccountId("");

    try {
      setRecipients(await fetchRecipients(query));
    } catch (err) {
      setRecipients([]);
      setError(err instanceof Error ? err.message : "Алдаа гарлаа");
    } finally {
      setSearchingRecipients(false);
    }
  }

  async function refreshData(searchTerm = search) {
    const [accountData, transactionData] = await Promise.all([
      fetchAccounts(),
      fetchTransactions(searchTerm),
    ]);
    setAccounts(accountData);
    setTransactions(transactionData);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setSuccess("");

    if (!sender || !receiver) {
      setError("Илгээгч болон хүлээн авагч дансыг сонгоно уу");
      return;
    }

    if (sender.id === receiver.id) {
      setError("Илгээгч болон хүлээн авагч өөр данс байх ёстой");
      return;
    }

    setSubmitting(true);

    try {
      const response = await fetch(
        `${process.env.NEXT_PUBLIC_API_URL}/api/transactions`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          credentials: "include",
          body: JSON.stringify({
            sender_account_id: sender.id,
            receiver_account_id: receiver.id,
            currency_id: sender.currency_id,
            amount,
            description,
          }),
        }
      );
      const result: ApiResult<{
        amount: string;
        currency: string;
        receiverAmount: string;
        receiverCurrency: string;
        exchangeRate: string;
        exchangeRateDate: string;
      }> = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(result.message || "Гүйлгээ хийхэд алдаа гарлаа");
      }

      setSuccess(
        `${result.data.amount} ${result.data.currency} амжилттай шилжүүлж, ` +
          `${result.data.receiverAmount} ${result.data.receiverCurrency} хүлээн авагчид нэмэгдлээ. ` +
          `Ханш: 1 ${result.data.currency} = ${result.data.exchangeRate} ${result.data.receiverCurrency} ` +
          `(${result.data.exchangeRateDate})`
      );
      setAmount("");
      setDescription("");

      try {
        await refreshData();
      } catch (refreshError) {
        setError(
          refreshError instanceof Error
            ? `Гүйлгээ хийгдсэн боловч жагсаалт шинэчлэгдсэнгүй: ${refreshError.message}`
            : "Гүйлгээ хийгдсэн боловч жагсаалт шинэчлэгдсэнгүй"
        );
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Алдаа гарлаа");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="flex min-h-screen bg-slate-100 text-slate-800">
      <Sidebar />
      <main className="min-w-0 flex-1 p-5 md:p-8">
        <div className="mx-auto max-w-7xl">
          <header className="mb-8">
            <h1 className="text-2xl font-bold">Гүйлгээнүүд</h1>
            <p className="mt-1 text-sm text-slate-500">
              Данс хооронд мөнгө шилжүүлэх болон гүйлгээ хайх
            </p>
          </header>

          <section className="mb-8 rounded-xl bg-white p-6 shadow-sm">
            <div className="mb-5 flex items-center gap-3">
              <div className="rounded-lg bg-blue-100 p-3 text-blue-600">
                <ArrowLeftRight size={22} />
              </div>
              <div>
                <h2 className="text-lg font-semibold">Шинэ гүйлгээ</h2>
                <p className="text-sm text-slate-500">
                  Өдөр тутмын лавлах ханш ExchangeRate-API-аас авна.
                </p>
              </div>
            </div>

            {error && (
              <p role="alert" className="mb-4 rounded-lg bg-red-50 p-4 text-red-700">
                {error}
              </p>
            )}
            {success && (
              <p role="status" className="mb-4 rounded-lg bg-emerald-50 p-4 text-emerald-700">
                {success}
              </p>
            )}

            <form onSubmit={handleSubmit} className="grid gap-5 md:grid-cols-2">
              <label className="block text-sm font-medium">
                Илгээгч данс
                <select
                  required
                  value={senderAccountId}
                  onChange={(event) => setSenderAccountId(event.target.value)}
                  className="mt-2 w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5"
                >
                  <option value="">Данс сонгоно уу</option>
                  {accounts.map((account) => (
                    <option key={account.id} value={account.id}>
                      {account.account_number} — {account.username} —{" "}
                      {account.balance} {account.currency}
                    </option>
                  ))}
                </select>
              </label>

              <div className="text-sm font-medium">
                <label htmlFor="recipient-search">
                  Хүлээн авагчийг нэр эсвэл утсаар хайх
                </label>
                <div className="mt-2 flex gap-2">
                  <input
                    id="recipient-search"
                    value={recipientSearch}
                    onChange={(event) => {
                      setRecipientSearch(event.target.value);
                      setRecipients([]);
                      setRecipientsSearched(false);
                      setReceiverAccountId("");
                    }}
                    maxLength={100}
                    placeholder="Нэр, username эсвэл утасны дугаар"
                    className="min-w-0 flex-1 rounded-lg border border-slate-300 px-3 py-2.5"
                  />
                  <button
                    type="button"
                    onClick={handleRecipientSearch}
                    disabled={searchingRecipients || loading}
                    className="flex shrink-0 items-center gap-2 rounded-lg border border-slate-300 px-3 py-2.5 hover:bg-slate-50 disabled:opacity-60"
                  >
                    {searchingRecipients ? (
                      <RefreshCw size={16} className="animate-spin" />
                    ) : (
                      <Search size={16} />
                    )}
                    Хайх
                  </button>
                </div>
                {recipients.length > 0 && (
                  <select
                    required
                    aria-label="Хүлээн авагчийн данс сонгох"
                    value={receiverAccountId}
                    onChange={(event) => setReceiverAccountId(event.target.value)}
                    className="mt-3 w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5"
                  >
                    <option value="">Хүлээн авагчийн данс сонгоно уу</option>
                    {recipients.map((account) => (
                      <option key={account.id} value={account.id}>
                        {account.full_name} ({account.username}) —{" "}
                        {account.account_number} — {account.currency}
                      </option>
                    ))}
                  </select>
                )}
                {recipientsSearched &&
                  !searchingRecipients &&
                  recipientSearch.trim().length >= 2 &&
                  recipients.length === 0 && (
                    <p className="mt-2 text-xs font-normal text-slate-500">
                      Хайлтад тохирох данстай харилцагч олдсонгүй.
                    </p>
                  )}
              </div>

              <label className="block text-sm font-medium">
                Дүн
                <input
                  required
                  type="text"
                  inputMode="decimal"
                  pattern="[0-9]+([.][0-9]{1,2})?"
                  maxLength={19}
                  value={amount}
                  onChange={(event) => setAmount(event.target.value)}
                  placeholder="Жишээ: 100.00"
                  className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-2.5"
                />
              </label>

              <div className="block text-sm font-medium">
                Шилжүүлэх валют
                <select
                  aria-label="Шилжүүлэх валют"
                  disabled
                  value={sender?.currency_id ?? ""}
                  className="mt-2 w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2.5 text-slate-600"
                >
                  <option value="">Илгээгч данс сонгоно уу</option>
                  {currencyOptions.map((currency) => (
                    <option key={currency.id} value={currency.id}>
                      {currency.name} ({currency.code})
                    </option>
                  ))}
                </select>
                <p className="mt-1 text-xs font-normal text-slate-500">
                  Илгээгч дансны валютыг ашиглана; хүлээн авагч өөр валюттай
                  бол ханшаар хөрвүүлнэ.
                </p>
              </div>

              {receiver && sender && (
                <p className="rounded-lg bg-slate-50 p-3 text-sm text-slate-600 md:col-span-2">
                  {receiver.full_name} · {receiver.phone || "Утас бүртгээгүй"} ·
                  {" "}хүлээн авах валют: {receiver.currency_name} (
                  {receiver.currency})
                </p>
              )}

              <label className="block text-sm font-medium md:col-span-2">
                Гүйлгээний утга
                <input
                  required
                  maxLength={255}
                  value={description}
                  onChange={(event) => setDescription(event.target.value)}
                  className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-2.5"
                  placeholder="Гүйлгээний утгыг бичнэ үү"
                />
              </label>

              <button
                type="submit"
                disabled={submitting || loading || accounts.length < 2}
                className="rounded-lg bg-blue-600 px-5 py-3 font-semibold text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60 md:col-span-2"
              >
                {submitting ? "Гүйлгээ хийж байна..." : "Гүйлгээ хийх"}
              </button>
            </form>
          </section>

          <section className="rounded-xl bg-white p-6 shadow-sm">
            <div className="mb-5 flex flex-wrap items-center justify-between gap-4">
              <div>
                <h2 className="text-lg font-semibold">Гүйлгээний жагсаалт</h2>
                <p className="mt-1 text-sm text-slate-500">
                  Сүүлийн 100 гүйлгээ; харилцагчийн нэр, утас, дансны дугаар,
                  валют, утгаар хайна.
                </p>
              </div>
              <form onSubmit={handleSearch} className="flex gap-2">
                <input
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  maxLength={100}
                  placeholder="Хайх..."
                  aria-label="Гүйлгээ хайх"
                  className="min-w-0 rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
                <button
                  type="submit"
                  disabled={searching}
                  className="flex items-center gap-2 rounded-lg border px-3 py-2 text-sm hover:bg-slate-50 disabled:opacity-60"
                >
                  {searching ? <RefreshCw size={16} className="animate-spin" /> : <Search size={16} />}
                  Хайх
                </button>
              </form>
            </div>

            {loading ? (
              <p className="py-10 text-center text-slate-500">
                Мэдээлэл ачаалж байна...
              </p>
            ) : transactions.length === 0 ? (
              <p className="py-10 text-center text-slate-400">
                Гүйлгээ олдсонгүй.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="border-b text-slate-500">
                      <th className="p-3">Илгээгч</th>
                      <th className="p-3">Хүлээн авагч</th>
                      <th className="p-3">Илгээсэн дүн</th>
                      <th className="p-3">Хүлээн авсан дүн</th>
                      <th className="p-3">Утга</th>
                      <th className="p-3">Огноо</th>
                    </tr>
                  </thead>
                  <tbody>
                    {transactions.map((transaction) => (
                      <tr
                        key={transaction.id}
                        className="border-b last:border-0 hover:bg-slate-50"
                      >
                        <td className="p-3">
                          <span className="block font-medium">
                            {transaction.sender_account}
                          </span>
                          <span className="text-xs text-slate-500">
                            {transaction.sender_username}
                          </span>
                        </td>
                        <td className="p-3">
                          <span className="block font-medium">
                            {transaction.receiver_account}
                          </span>
                          <span className="text-xs text-slate-500">
                            {transaction.receiver_username}
                          </span>
                        </td>
                        <td className="whitespace-nowrap p-3">
                          {transaction.amount} {transaction.currency}
                        </td>
                        <td className="whitespace-nowrap p-3">
                          {transaction.receiver_amount &&
                          transaction.receiver_currency ? (
                            <>
                              <span className="block">
                                {transaction.receiver_amount}{" "}
                                {transaction.receiver_currency}
                              </span>
                              {transaction.exchange_rate && (
                                <span className="text-xs text-slate-500">
                                  Ханш {transaction.exchange_rate}
                                </span>
                              )}
                            </>
                          ) : (
                            <span className="text-xs text-slate-500">
                              Хуучин гүйлгээ — хөрвүүлэлтийн мэдээлэлгүй
                            </span>
                          )}
                        </td>
                        <td className="p-3">{transaction.description || "-"}</td>
                        <td className="whitespace-nowrap p-3">
                          {transaction.created_at
                            ? new Date(transaction.created_at).toLocaleString(
                                "mn-MN"
                              )
                            : "-"}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>
      </main>
    </div>
  );
}
