"use client";

import { useEffect, useState } from "react";
import { RefreshCw } from "lucide-react";
import Sidebar from "../components/Sidebar";

type Account = {
  id: number;
  user_id: number;
  username: string;
  full_name: string;
  email: string;
  account_number: string;
  balance: string;
  currency: string;
  currency_name: string;
};

async function fetchAccounts(): Promise<Account[]> {
  const response = await fetch(
    `${process.env.NEXT_PUBLIC_API_URL}/api/accounts`,
    { credentials: "include" }
  );
  const result = await response.json();

  if (!response.ok || !result.success) {
    throw new Error(result.message || "Данс татахад алдаа гарлаа");
  }

  return result.data;
}

export default function AccountsPage() {
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  async function loadAccounts() {
    try {
      setLoading(true);
      setError("");
      setAccounts(await fetchAccounts());
    } catch (err) {
      setError(err instanceof Error ? err.message : "Алдаа гарлаа");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    let active = true;

    fetchAccounts()
      .then((data) => {
        if (active) setAccounts(data);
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

  return (
    <div className="flex min-h-screen bg-slate-100 text-slate-800">
      <Sidebar />
      <main className="min-w-0 flex-1 p-5 md:p-8">
      <div className="mx-auto max-w-6xl">
        <div className="mb-8 flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold">Данснууд</h1>
            <p className="mt-1 text-sm text-slate-500">
              Бүртгэлтэй бүх дансны мэдээлэл
            </p>
          </div>
          <button
            onClick={loadAccounts}
            className="flex items-center gap-2 rounded-lg bg-white px-4 py-3 shadow-sm hover:bg-slate-50"
          >
            <RefreshCw size={17} /> Шинэчлэх
          </button>
        </div>

        <div className="mb-5 rounded-xl bg-white p-5 shadow-sm">
          <p className="text-sm text-slate-500">Нийт данс</p>
          <p className="mt-2 text-3xl font-bold">{accounts.length}</p>
        </div>

        {loading ? (
          <p className="rounded-xl bg-white p-8 text-center">Ачаалж байна...</p>
        ) : error ? (
          <p className="rounded-xl bg-red-50 p-6 text-red-600">{error}</p>
        ) : (
          <div className="overflow-x-auto rounded-xl bg-white shadow-sm">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-slate-500">
                <tr>
                  <th className="p-4">Дансны дугаар</th>
                  <th className="p-4">Эзэмшигч</th>
                  <th className="p-4">Username</th>
                  <th className="p-4">Имэйл</th>
                  <th className="p-4">Валют</th>
                  <th className="p-4 text-right">Үлдэгдэл</th>
                </tr>
              </thead>
              <tbody>
                {accounts.map((account) => (
                  <tr key={account.id} className="border-t hover:bg-slate-50">
                    <td className="p-4 font-semibold">{account.account_number}</td>
                    <td className="p-4">{account.full_name}</td>
                    <td className="p-4">{account.username}</td>
                    <td className="p-4">{account.email}</td>
                    <td className="p-4">{account.currency}</td>
                    <td className="p-4 text-right font-semibold">
                      {Number(account.balance).toLocaleString("en-US", {
                        maximumFractionDigits: 2,
                      })}{" "}
                      {account.currency}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
      </main>
    </div>
  );
}
