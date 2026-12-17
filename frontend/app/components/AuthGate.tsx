"use client";

import { useEffect, useState, type ReactNode } from "react";
import { usePathname, useRouter } from "next/navigation";

type AuthGateProps = {
  children: ReactNode;
};

export default function AuthGate({ children }: AuthGateProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [status, setStatus] = useState<"checking" | "ready" | "error">(
    "checking"
  );
  const [error, setError] = useState("");

  useEffect(() => {
    if (pathname === "/login") return;

    let active = true;

    async function checkSession() {
      try {
        const response = await fetch(
          `${process.env.NEXT_PUBLIC_API_URL}/api/auth/me`,
          { credentials: "include" }
        );

        if (response.status === 401) {
          router.replace("/login");
          return;
        }

        const result = await response.json();
        if (!response.ok || !result.success) {
          throw new Error(result.message || "Нэвтрэлтийг шалгаж чадсангүй");
        }

        if (pathname === "/users" && result.data.role !== "admin") {
          router.replace("/");
          return;
        }

        if (active) setStatus("ready");
      } catch (err) {
        if (active) {
          setError(err instanceof Error ? err.message : "Алдаа гарлаа");
          setStatus("error");
        }
      }
    }

    checkSession();

    return () => {
      active = false;
    };
  }, [pathname, router]);

  if (pathname === "/login") return children;

  if (status === "error") {
    return (
      <main className="flex min-h-screen items-center justify-center bg-slate-100 p-6">
        <p className="rounded-xl bg-red-50 p-6 text-red-700">{error}</p>
      </main>
    );
  }

  if (status !== "ready") {
    return (
      <main className="flex min-h-screen items-center justify-center bg-slate-100">
        <p className="text-slate-600">Нэвтрэлтийг шалгаж байна...</p>
      </main>
    );
  }

  return children;
}
