"use client";

import { useEffect, useState } from "react";
import {
  Users,
  Wallet,
  ArrowLeftRight,
  Bell,
  Search,
  TrendingUp,
} from "lucide-react";
import Sidebar from "./components/Sidebar";

type DashboardData = {
  role: "admin" | "customer";
  totalUsers: number | null;
  totalAccounts: number;
  totalTransactions: number;
  balances: {
    currency: string;
    currency_name: string;
    total_balance: string;
  }[];
  recentTransactions: {
    id: number;
    sender_account: string;
    receiver_account: string;
    amount: string;
    currency: string;
    description: string | null;
    created_at: string;
  }[];
};

export default function Home() {
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    async function loadDashboard() {
      try {
        const response = await fetch(
          `${process.env.NEXT_PUBLIC_API_URL}/api/dashboard`,
          { credentials: "include" }
        );
        if (!response.ok) {
          throw new Error("Dashboard мэдээлэл татахад алдаа гарлаа");
        }

        const result = await response.json();

        if (!result.success) {
          throw new Error(result.message);
        }

        setData(result.data);
      } catch (err) {
        setError(
          err instanceof Error ? err.message : "Алдаа гарлаа"
        );
      } finally {
        setLoading(false);
      }
    }

    loadDashboard();
  }, []);

  const isAdmin = data?.role === "admin";
  const stats = isAdmin
    ? [
        {
          title: "Нийт харилцагч",
          value: data?.totalUsers ?? 0,
          color: "bg-blue-500",
          icon: Users,
        },
        {
          title: "Нийт данс",
          value: data?.totalAccounts ?? 0,
          color: "bg-emerald-500",
          icon: Wallet,
        },
        {
          title: "Нийт гүйлгээ",
          value: data?.totalTransactions ?? 0,
          color: "bg-violet-500",
          icon: ArrowLeftRight,
        },
      ]
    : [
        {
          title: "Миний данс",
          value: data?.totalAccounts ?? 0,
          color: "bg-emerald-500",
          icon: Wallet,
        },
        {
          title: "Миний гүйлгээ",
          value: data?.totalTransactions ?? 0,
          color: "bg-violet-500",
          icon: ArrowLeftRight,
        },
      ];

  return (
    <div className="flex min-h-screen bg-slate-100 text-slate-800">
      <Sidebar />

      <main className="min-w-0 flex-1 p-5 md:p-8">
        <header className="mb-8 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-2xl font-bold">
              {isAdmin ? "Админы хяналтын самбар" : "Миний дансны мэдээлэл"}
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              Банкны гүйлгээний удирдлагын систем
            </p>
          </div>

          <div className="flex items-center gap-3">
            <button className="rounded-lg bg-white p-3 shadow-sm">
              <Search size={19} />
            </button>
            <button className="rounded-lg bg-white p-3 shadow-sm">
              <Bell size={19} />
            </button>
          </div>
        </header>

        {loading ? (
          <p className="rounded-xl bg-white p-8 text-center">
            Мэдээлэл ачаалж байна...
          </p>
        ) : error ? (
          <p className="rounded-xl bg-red-50 p-6 text-red-600">
            {error}
          </p>
        ) : (
          <>
            <section className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-3">
              {stats.map((stat) => {
                const Icon = stat.icon;
                return (
                  <div
                    key={stat.title}
                    className="rounded-xl bg-white p-6 shadow-sm"
                  >
                    <div className="flex items-center justify-between">
                      <p className="text-sm text-slate-500">
                        {stat.title}
                      </p>
                      <div className={`${stat.color} rounded-lg p-3 text-white`}>
                        <Icon size={21} />
                      </div>
                    </div>
                    <h3 className="mt-5 text-3xl font-bold">
                      {stat.value}
                    </h3>
                  </div>
                );
              })}
            </section>

            <section className="mt-6 rounded-xl bg-white p-6 shadow-sm">
              <div className="mb-5 flex items-center gap-3">
                <div className="rounded-lg bg-orange-100 p-3 text-orange-600">
                  <TrendingUp size={22} />
                </div>
                <div>
                  <h3 className="font-semibold">
                    {isAdmin ? "Нийт үлдэгдэл" : "Миний үлдэгдэл"}
                  </h3>
                  <p className="text-sm text-slate-500">
                    Валют тус бүрээр
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                {data?.balances.map((balance) => (
                  <div
                    key={balance.currency}
                    className="rounded-lg bg-slate-50 p-5"
                  >
                    <p className="text-sm text-slate-500">
                      {balance.currency_name} ({balance.currency})
                    </p>
                    <p className="mt-2 text-2xl font-bold">
                      {Number(balance.total_balance).toLocaleString(
                        "en-US",
                        { maximumFractionDigits: 2 }
                      )}
                    </p>
                  </div>
                ))}
              </div>
            </section>

            <section className="mt-8 overflow-hidden rounded-xl bg-white p-6 shadow-sm">
              <h3 className="mb-5 text-lg font-semibold">
                Сүүлийн гүйлгээнүүд
              </h3>

              {data?.recentTransactions.length === 0 ? (
                <p className="py-12 text-center text-slate-400">
                  Одоогоор гүйлгээ бүртгэгдээгүй байна.
                </p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead>
                      <tr className="border-b text-slate-500">
                        <th className="p-3">Илгээгч</th>
                        <th className="p-3">Хүлээн авагч</th>
                        <th className="p-3">Дүн</th>
                        <th className="p-3">Тайлбар</th>
                        <th className="p-3">Огноо</th>
                      </tr>
                    </thead>
                    <tbody>
                      {data?.recentTransactions.map((transaction) => (
                        <tr
                          key={transaction.id}
                          className="border-b last:border-0 hover:bg-slate-50"
                        >
                          <td className="p-3">
                            {transaction.sender_account}
                          </td>
                          <td className="p-3">
                            {transaction.receiver_account}
                          </td>
                          <td className="p-3 font-semibold">
                            {Number(transaction.amount).toLocaleString(
                              "en-US"
                            )}{" "}
                            {transaction.currency}
                          </td>
                          <td className="p-3">
                            {transaction.description || "-"}
                          </td>
                          <td className="whitespace-nowrap p-3">
                            {new Date(
                              transaction.created_at
                            ).toLocaleString("mn-MN")}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          </>
        )}
      </main>
    </div>
  );
}
