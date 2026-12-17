"use client";

import { useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { KeyRound, LogOut, ShieldCheck, UserRound } from "lucide-react";
import Sidebar from "../components/Sidebar";

type Profile = {
  id: number;
  username: string;
  email: string;
  fullName: string;
  phone: string | null;
  role: "admin" | "customer";
};

async function fetchProfile(): Promise<Profile> {
  const response = await fetch(
    `${process.env.NEXT_PUBLIC_API_URL}/api/auth/profile`,
    { credentials: "include" }
  );
  const result = await response.json();

  if (!response.ok || !result.success) {
    throw new Error(result.message || "Профайл мэдээлэл татахад алдаа гарлаа");
  }

  return result.data;
}

export default function SettingsPage() {
  const router = useRouter();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [profileLoading, setProfileLoading] = useState(true);
  const [profileError, setProfileError] = useState("");
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [passwordError, setPasswordError] = useState("");
  const [passwordSuccess, setPasswordSuccess] = useState("");
  const [savingPassword, setSavingPassword] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const [logoutError, setLogoutError] = useState("");

  useEffect(() => {
    let active = true;

    fetchProfile()
      .then((data) => {
        if (active) setProfile(data);
      })
      .catch((error: unknown) => {
        if (active) {
          setProfileError(
            error instanceof Error ? error.message : "Алдаа гарлаа"
          );
        }
      })
      .finally(() => {
        if (active) setProfileLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  async function changePassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPasswordError("");
    setPasswordSuccess("");

    if (newPassword !== confirmPassword) {
      setPasswordError("Шинэ нууц үг болон давтан оруулсан нууц үг таарахгүй байна");
      return;
    }

    setSavingPassword(true);

    try {
      const response = await fetch(
        `${process.env.NEXT_PUBLIC_API_URL}/api/auth/password`,
        {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          credentials: "include",
          body: JSON.stringify({ currentPassword, newPassword }),
        }
      );
      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(result.message || "Нууц үг шинэчлэхэд алдаа гарлаа");
      }

      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      setPasswordSuccess(result.message);
    } catch (error) {
      setPasswordError(
        error instanceof Error ? error.message : "Алдаа гарлаа"
      );
    } finally {
      setSavingPassword(false);
    }
  }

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
    } catch (error) {
      setLogoutError(
        error instanceof Error ? error.message : "Системээс гарахад алдаа гарлаа"
      );
    } finally {
      setLoggingOut(false);
    }
  }

  return (
    <div className="flex min-h-screen bg-slate-100 text-slate-800">
      <Sidebar />
      <main className="min-w-0 flex-1 p-5 md:p-8">
        <div className="mx-auto max-w-4xl">
          <header className="mb-8">
            <h1 className="text-2xl font-bold">Тохиргоо</h1>
            <p className="mt-1 text-sm text-slate-500">
              Профайл болон нэвтрэх эрхийн тохиргоо
            </p>
          </header>

          <section className="mb-6 rounded-xl bg-white p-6 shadow-sm">
            <div className="mb-5 flex items-center gap-3">
              <span className="rounded-lg bg-blue-50 p-2 text-blue-700">
                <UserRound size={20} />
              </span>
              <div>
                <h2 className="font-semibold">Профайл мэдээлэл</h2>
                <p className="text-sm text-slate-500">
                  Нэвтэрсэн хэрэглэгчийн бүртгэлийн мэдээлэл
                </p>
              </div>
            </div>

            {profileLoading ? (
              <p className="text-sm text-slate-500">Мэдээлэл ачаалж байна...</p>
            ) : profileError ? (
              <p role="alert" className="rounded-lg bg-red-50 p-4 text-sm text-red-700">
                {profileError}
              </p>
            ) : profile ? (
              <dl className="grid gap-4 rounded-lg border border-slate-200 p-4 sm:grid-cols-2">
                <div>
                  <dt className="text-sm text-slate-500">Овог, нэр</dt>
                  <dd className="mt-1 font-medium">{profile.fullName}</dd>
                </div>
                <div>
                  <dt className="text-sm text-slate-500">Хэрэглэгчийн нэр</dt>
                  <dd className="mt-1 font-medium">{profile.username}</dd>
                </div>
                <div>
                  <dt className="text-sm text-slate-500">Имэйл</dt>
                  <dd className="mt-1 font-medium">{profile.email}</dd>
                </div>
                <div>
                  <dt className="text-sm text-slate-500">Утасны дугаар</dt>
                  <dd className="mt-1 font-medium">{profile.phone || "Бүртгээгүй"}</dd>
                </div>
                <div>
                  <dt className="text-sm text-slate-500">Эрхийн төрөл</dt>
                  <dd className="mt-1 font-medium">
                    {profile.role === "admin" ? "Админ" : "Харилцагч"}
                  </dd>
                </div>
              </dl>
            ) : null}
          </section>

          <section className="mb-6 rounded-xl bg-white p-6 shadow-sm">
            <div className="mb-5 flex items-center gap-3">
              <span className="rounded-lg bg-blue-50 p-2 text-blue-700">
                <KeyRound size={20} />
              </span>
              <div>
                <h2 className="font-semibold">Нууц үг солих</h2>
                <p className="text-sm text-slate-500">
                  Одоогийн нууц үгээ баталгаажуулж шинэ нууц үг тохируулна уу
                </p>
              </div>
            </div>

            <form onSubmit={changePassword} className="max-w-xl space-y-4">
              <div>
                <label
                  htmlFor="current-password"
                  className="block text-sm font-medium"
                >
                  Одоогийн нууц үг
                </label>
                <input
                  id="current-password"
                  name="currentPassword"
                  type="password"
                  autoComplete="current-password"
                  required
                  value={currentPassword}
                  onChange={(event) => setCurrentPassword(event.target.value)}
                  className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-2.5 outline-none focus:border-blue-500"
                />
              </div>

              <div>
                <label
                  htmlFor="new-password"
                  className="block text-sm font-medium"
                >
                  Шинэ нууц үг
                </label>
                <input
                  id="new-password"
                  name="newPassword"
                  type="password"
                  autoComplete="new-password"
                  minLength={8}
                  maxLength={72}
                  required
                  value={newPassword}
                  onChange={(event) => setNewPassword(event.target.value)}
                  className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-2.5 outline-none focus:border-blue-500"
                />
                <p className="mt-1 text-xs text-slate-500">
                  Хамгийн багадаа 8 тэмдэгт байна.
                </p>
              </div>

              <div>
                <label
                  htmlFor="confirm-password"
                  className="block text-sm font-medium"
                >
                  Шинэ нууц үг давтах
                </label>
                <input
                  id="confirm-password"
                  name="confirmPassword"
                  type="password"
                  autoComplete="new-password"
                  minLength={8}
                  maxLength={72}
                  required
                  value={confirmPassword}
                  onChange={(event) => setConfirmPassword(event.target.value)}
                  className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-2.5 outline-none focus:border-blue-500"
                />
              </div>

              {passwordError && (
                <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">
                  {passwordError}
                </p>
              )}
              {passwordSuccess && (
                <p role="status" className="rounded-lg bg-green-50 p-3 text-sm text-green-700">
                  {passwordSuccess}
                </p>
              )}

              <button
                type="submit"
                disabled={savingPassword}
                className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
              >
                <ShieldCheck size={17} />
                {savingPassword ? "Хадгалж байна..." : "Нууц үг шинэчлэх"}
              </button>
            </form>
          </section>

          <section className="rounded-xl border border-red-100 bg-white p-6 shadow-sm">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h2 className="font-semibold">Системээс гарах</h2>
                <p className="mt-1 text-sm text-slate-500">
                  Энэ төхөөрөмж дээрх нэвтрэлтийн сессийг дуусгана
                </p>
              </div>
              <button
                type="button"
                onClick={logout}
                disabled={loggingOut}
                className="inline-flex items-center justify-center gap-2 rounded-lg border border-red-200 px-4 py-2.5 text-sm font-semibold text-red-700 hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-60"
              >
                <LogOut size={17} />
                {loggingOut ? "Гарч байна..." : "Системээс гарах"}
              </button>
            </div>
            {logoutError && (
              <p role="alert" className="mt-4 rounded-lg bg-red-50 p-3 text-sm text-red-700">
                {logoutError}
              </p>
            )}
          </section>
        </div>
      </main>
    </div>
  );
}
