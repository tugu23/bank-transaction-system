
"use client";

import { useEffect, useMemo, useState } from "react";
import {
  Users,
  Bell,
  Search,
  Mail,
  Phone,
  RefreshCw,
} from "lucide-react";
import Sidebar from "../components/Sidebar";

type User = {
  id: number;
  username: string;
  email: string;
  full_name: string;
  phone: string | null;
  role: "admin" | "customer";
};

async function fetchUsers(): Promise<User[]> {
  const response = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/api/users`, {
    credentials: "include",
  });
  if (!response.ok) throw new Error("Мэдээлэл авахад алдаа гарлаа");

  const result = await response.json();
  if (!result.success) throw new Error(result.message);

  return result.data;
}

export default function UsersPage() {
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");

  async function loadUsers() {
    try {
      setLoading(true);
      setError("");
      setUsers(await fetchUsers());
    } catch (err) {
      setError(err instanceof Error ? err.message : "Алдаа гарлаа");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    let active = true;

    fetchUsers()
      .then((data) => {
        if (active) setUsers(data);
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

  const filteredUsers = useMemo(() => {
    const keyword = search.toLowerCase();

    return users.filter(
      (user) =>
        user.username.toLowerCase().includes(keyword) ||
        user.email.toLowerCase().includes(keyword) ||
        user.full_name.toLowerCase().includes(keyword) ||
        (user.phone ?? "").includes(keyword)
    );
  }, [users, search]);

  return (
    <div className="flex min-h-screen bg-slate-100 text-slate-800">
      <Sidebar />

      <main className="min-w-0 flex-1 p-5 md:p-8">
        <header className="mb-8 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-2xl font-bold">Хэрэглэгчид</h2>
            <p className="mt-1 text-sm text-slate-500">
              Системийн хэрэглэгчдийн мэдээллийн удирдлага
            </p>
          </div>

          <button className="rounded-lg bg-white p-3 shadow-sm">
            <Bell size={19} />
          </button>
        </header>

        <section className="mb-6 rounded-xl bg-white p-6 shadow-sm">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-slate-500">Нийт хэрэглэгч</p>
              <h3 className="mt-2 text-3xl font-bold">{users.length}</h3>
            </div>
            <div className="rounded-xl bg-blue-100 p-4 text-blue-600">
              <Users size={26} />
            </div>
          </div>
        </section>

        <section className="rounded-xl bg-white p-6 shadow-sm">
          <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
            <div>
              <h3 className="text-lg font-semibold">Хэрэглэгчдийн жагсаалт</h3>
              <p className="mt-1 text-sm text-slate-500">
                Бүртгэлтэй хэрэглэгчдийн мэдээлэл
              </p>
            </div>

            <button
              onClick={loadUsers}
              className="flex items-center gap-2 rounded-lg border px-4 py-2 text-sm hover:bg-slate-50"
            >
              <RefreshCw size={16} />
              Шинэчлэх
            </button>
          </div>

          <div className="relative mb-5 max-w-md">
            <Search className="absolute left-3 top-3 text-slate-400" size={18} />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Нэр, имэйл эсвэл утсаар хайх..."
              className="w-full rounded-lg border border-slate-200 py-2.5 pl-10 pr-4 text-sm outline-none focus:border-blue-500"
            />
          </div>

          {loading ? (
            <p className="py-12 text-center text-slate-500">
              Мэдээлэл ачаалж байна...
            </p>
          ) : error ? (
            <p className="rounded-lg bg-red-50 p-4 text-red-600">{error}</p>
          ) : filteredUsers.length === 0 ? (
            <p className="py-12 text-center text-slate-400">
              Хэрэглэгч олдсонгүй.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b text-slate-500">
                    <th className="p-3">ID</th>
                    <th className="p-3">Хэрэглэгчийн нэр</th>
                    <th className="p-3">Овог, нэр</th>
                    <th className="p-3">Имэйл хаяг</th>
                    <th className="p-3">Утас</th>
                    <th className="p-3">Эрх</th>
                    <th className="p-3">Төлөв</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredUsers.map((user) => (
                    <tr
                      key={user.id}
                      className="border-b last:border-0 hover:bg-slate-50"
                    >
                      <td className="p-3 text-slate-500">{user.id}</td>
                      <td className="p-3 font-medium">{user.username}</td>
                      <td className="p-3">{user.full_name}</td>
                      <td className="p-3">
                        <span className="flex items-center gap-2">
                          <Mail size={15} className="text-slate-400" />
                          {user.email}
                        </span>
                      </td>
                      <td className="p-3">
                        <span className="flex items-center gap-2">
                          <Phone size={15} className="text-slate-400" />
                          {user.phone || "-"}
                        </span>
                      </td>
                      <td className="p-3">
                        {user.role === "admin" ? "Админ" : "Харилцагч"}
                      </td>
                      <td className="p-3">
                        <span className="rounded-full bg-emerald-100 px-3 py-1 text-xs font-medium text-emerald-700">
                          Идэвхтэй
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          <div className="mt-5 border-t pt-4 text-sm text-slate-500">
            Нийт {filteredUsers.length} хэрэглэгч харуулж байна
          </div>
        </section>
      </main>
    </div>
  );
}
