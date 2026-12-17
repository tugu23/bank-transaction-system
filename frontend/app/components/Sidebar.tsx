"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import {
  LayoutDashboard,
  Users,
  Wallet,
  ArrowLeftRight,
  Settings,
  LogOut,
} from "lucide-react";

const menuItems = [
  { name: "Dashboard", icon: LayoutDashboard, href: "/" },
  { name: "Хэрэглэгчид", icon: Users, href: "/users" },
  { name: "Данснууд", icon: Wallet, href: "/accounts" },
  { name: "Гүйлгээнүүд", icon: ArrowLeftRight, href: "/transactions" },
  { name: "Тохиргоо", icon: Settings, href: "/settings" },
];

export default function Sidebar() {
  const pathname = usePathname();
  const router = useRouter();
  const [role, setRole] = useState<"admin" | "customer" | null>(null);
  const [roleError, setRoleError] = useState("");
  const [logoutError, setLogoutError] = useState("");
  const [loggingOut, setLoggingOut] = useState(false);

  useEffect(() => {
    let active = true;

    fetch(`${process.env.NEXT_PUBLIC_API_URL}/api/auth/me`, {
      credentials: "include",
    })
      .then(async (response) => {
        const result = await response.json();
        if (!response.ok || !result.success) {
          throw new Error(result.message || "Хэрэглэгчийн эрхийг шалгаж чадсангүй");
        }
        if (active && (result.data.role === "admin" || result.data.role === "customer")) {
          setRole(result.data.role);
        }
      })
      .catch((error: unknown) => {
        if (active) {
          setRoleError(
            error instanceof Error ? error.message : "Хэрэглэгчийн эрхийг шалгаж чадсангүй"
          );
        }
      });

    return () => {
      active = false;
    };
  }, []);

  async function logout() {
    setLoggingOut(true);
    setLogoutError("");

    try {
      const response = await fetch(
        `${process.env.NEXT_PUBLIC_API_URL}/api/auth/logout`,
        { method: "POST", credentials: "include" }
      );
      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(result.message || "Системээс гарахад алдаа гарлаа");
      }

      router.replace("/login");
      router.refresh();
    } catch (err) {
      setLogoutError(
        err instanceof Error ? err.message : "Системээс гарахад алдаа гарлаа"
      );
    } finally {
      setLoggingOut(false);
    }
  }

  return (
    <aside className="hidden w-64 shrink-0 bg-slate-900 text-white md:flex md:flex-col">
      <div className="border-b border-slate-700 px-6 py-7">
        <h1 className="text-xl font-bold">Transaction MS</h1>
        <p className="mt-1 text-xs text-slate-400">
          Bank Management System
        </p>
      </div>

      <nav className="flex-1 space-y-2 p-4">
        {menuItems
          .filter((item) => item.href !== "/users" || role === "admin")
          .map((item) => {
            const Icon = item.icon;
            const active = pathname === item.href;

            return (
              <Link
                key={item.name}
                href={item.href}
                className={`flex items-center gap-3 rounded-lg px-4 py-3 text-sm ${
                  active
                    ? "bg-blue-600 text-white"
                    : "text-slate-300 hover:bg-slate-800"
                }`}
              >
                <Icon size={19} />
                {item.name}
              </Link>
            );
          })}
      </nav>

      <div className="p-4">
        {roleError && (
          <p role="alert" className="mb-3 text-xs text-red-300">
            {roleError}
          </p>
        )}
        {logoutError && (
          <p role="alert" className="mb-3 text-xs text-red-300">
            {logoutError}
          </p>
        )}
        <button
          type="button"
          onClick={logout}
          disabled={loggingOut}
          className="flex w-full items-center gap-3 rounded-lg px-4 py-3 text-sm text-slate-300 hover:bg-slate-800 disabled:opacity-60"
        >
          <LogOut size={19} />
          {loggingOut ? "Гарч байна..." : "Системээс гарах"}
        </button>
      </div>

      <div className="border-t border-slate-700 p-5 text-xs text-slate-400">
        Transaction Management System
      </div>
    </aside>
  );
}
