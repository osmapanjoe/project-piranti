"use client";

import { useEffect, useState } from "react";

export default function HomePage() {
  const [view, setView] = useState("home");
  const [darkMode, setDarkMode] = useState(true);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [loginOpen, setLoginOpen] = useState(false);

  const [user, setUser] = useState(null);
  const [token, setToken] = useState("");
  const [users, setUsers] = useState([]);
  const [tasks, setTasks] = useState([]);
  const [news, setNews] = useState([]);
  const [config, setConfig] = useState({});

  const [id, setId] = useState("");
  const [role, setRole] = useState("siswa");
  const [pin, setPin] = useState("");
  const [statusMsg, setStatusMsg] = useState("");

  useEffect(() => {
    document.documentElement.classList.toggle("dark", darkMode);
  }, [darkMode]);

  async function refreshPublicData() {
    const [uRes, tRes, nRes, cRes] = await Promise.all([
      fetch("/api/users"),
      fetch("/api/tasks"),
      fetch("/api/news"),
      fetch("/api/config"),
    ]);
    if (uRes.ok) {
      const uData = await uRes.json();
      setUsers(uData.users || []);
    }
    if (tRes.ok) {
      const tData = await tRes.json();
      setTasks(tData.tasks || []);
    }
    if (nRes.ok) {
      const nData = await nRes.json();
      setNews(nData.news || []);
    }
    if (cRes.ok) {
      const cData = await cRes.json();
      setConfig(cData.config || cData || {});
    }
  }

  useEffect(() => {
    const savedToken = sessionStorage.getItem("pirantireka_token") || "";
    const savedUser = sessionStorage.getItem("pirantireka_user");
    if (savedToken) setToken(savedToken);
    if (savedUser) {
      try {
        setUser(JSON.parse(savedUser));
      } catch {}
    }
    refreshPublicData();
  }, []);

  async function handleLogin(e) {
    e.preventDefault();
    setStatusMsg("");
    const res = await fetch("/api/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, role, pin }),
    });
    const data = await res.json();
    if (!res.ok || !data.success) {
      setStatusMsg(data.message || "Login gagal.");
      return;
    }
    setUser(data.user);
    setToken(data.token || "");
    if (data.token) sessionStorage.setItem("pirantireka_token", data.token);
    sessionStorage.setItem("pirantireka_user", JSON.stringify(data.user));
    setStatusMsg(`Login berhasil sebagai ${data.user.name} (${data.user.role}).`);
    setPin("");
    setLoginOpen(false);
  }

  function handleLogout() {
    setUser(null);
    setToken("");
    sessionStorage.removeItem("pirantireka_token");
    sessionStorage.removeItem("pirantireka_user");
    setStatusMsg("Sesi keluar.");
  }

  async function handleQuickAttendance() {
    setStatusMsg("");
    const headers = { "Content-Type": "application/json" };
    if (token) headers.Authorization = `Bearer ${token}`;
    const res = await fetch("/api/attendance", {
      method: "POST",
      headers,
      body: JSON.stringify({
        userId: user?.id || id || "guest",
        className: user?.className || "XII-1 TKJ",
        status: "Hadir",
      }),
    });
    const data = await res.json();
    setStatusMsg(data.message || (res.ok ? "Presensi tercatat." : "Gagal mencatat presensi."));
  }

  return (
    <div className="min-h-screen">
      <header className="liquid-glass-header fixed top-0 left-0 right-0 z-50 h-20">
        <div className="max-w-6xl mx-auto px-5 sm:px-8 h-full flex items-center justify-between gap-4">
          <a href="#beranda" onClick={() => setView("home")} className="flex items-center gap-3 shrink-0">
            <img
              src="/logo.jpeg"
              alt="Logo PirantiReka"
              className="w-10 h-10 rounded-2xl object-cover bg-white p-0.5 ring-1 ring-white/30 shadow-lg"
            />
            <div className="leading-tight">
              <span className="font-display font-extrabold text-lg tracking-tight block">
                Piranti<span className="text-rose-400">Reka</span>
              </span>
              <span className="text-[11px] opacity-75 block">TKJ MAN 8 Jombang</span>
            </div>
          </a>

          <nav className="hidden md:flex items-center gap-1 liquid-pill p-1 rounded-full">
            {[
              ["home", "Beranda"],
              ["tasks", `Tugas (${tasks.length})`],
              ["attendance", "Presensi"],
            ].map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setView(key)}
                className={`nav-link px-3.5 py-1.5 rounded-full text-xs font-medium transition-all ${view === key ? "active" : ""}`}
              >
                {label}
              </button>
            ))}
          </nav>

          <div className="hidden md:flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => setDarkMode((d) => !d)}
              className="liquid-icon-btn px-3 py-2 rounded-full text-xs font-medium"
            >
              {darkMode ? "Light" : "Dark"}
            </button>
            {user ? (
              <button
                type="button"
                onClick={handleLogout}
                className="liquid-surface px-4 py-2 rounded-full text-xs font-semibold"
              >
                Keluar ({user.name})
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setLoginOpen(true)}
                className="liquid-cta-primary px-4 py-2 rounded-full text-xs font-semibold"
              >
                Masuk
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={() => setMobileOpen((o) => !o)}
            className="md:hidden liquid-icon-btn px-3 py-2 rounded-xl text-xs font-semibold"
          >
            {mobileOpen ? "Tutup" : "Menu"}
          </button>
        </div>

        {mobileOpen && (
          <div className="md:hidden liquid-glass border-t border-white/15 px-5 py-4 space-y-2">
            {[
              ["home", "Beranda"],
              ["tasks", "Tugas Praktikum"],
              ["attendance", "Presensi Kelas"],
            ].map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => {
                  setView(key);
                  setMobileOpen(false);
                }}
                className="block w-full text-left px-3.5 py-2.5 rounded-xl text-sm font-medium hover:bg-white/10"
              >
                {label}
              </button>
            ))}
            <div className="pt-2 flex items-center gap-2">
              <button
                type="button"
                onClick={() => setDarkMode((d) => !d)}
                className="liquid-surface px-3 py-2 rounded-xl text-xs font-semibold"
              >
                Tema: {darkMode ? "Gelap" : "Terang"}
              </button>
              {user ? (
                <button
                  type="button"
                  onClick={handleLogout}
                  className="liquid-surface px-3.5 py-2 rounded-xl text-xs font-semibold"
                >
                  Keluar
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setMobileOpen(false);
                    setLoginOpen(true);
                  }}
                  className="liquid-cta-primary px-4 py-2 rounded-xl text-xs font-semibold"
                >
                  Masuk
                </button>
              )}
            </div>
          </div>
        )}
      </header>

      <main className="pt-20">
        <div className="border-b border-white/10 bg-slate-950/60 py-2.5 px-4">
          <div className="max-w-6xl mx-auto flex items-center justify-center gap-2.5 text-center">
            <span className="px-2 py-0.5 rounded-md bg-rose-600 text-white text-[10px] font-mono font-bold uppercase">
              INFO LAB
            </span>
            <p className="text-xs font-medium opacity-90 truncate">
              {config.announcement || "Portal Praktikum & Pengumpulan Tugas Teknik Komputer dan Jaringan MAN 8 Jombang."}
            </p>
          </div>
        </div>

        {statusMsg && (
          <div className="max-w-5xl mx-auto mt-5 px-5 sm:px-8">
            <div className="liquid-glass rounded-2xl px-4 py-3 text-xs font-mono flex items-center justify-between gap-3">
              <span>{statusMsg}</span>
              <button type="button" onClick={() => setStatusMsg("")} className="opacity-70 hover:opacity-100">
                Tutup
              </button>
            </div>
          </div>
        )}

        {view === "home" && (
          <>
            <section id="beranda" className="relative py-12 sm:py-20 px-5 sm:px-8 overflow-hidden">
              <div className="liquid-orb liquid-orb-forest -top-16 left-10 w-[460px] h-[320px]" />
              <div className="liquid-orb liquid-orb-bordo top-10 right-10 w-[440px] h-[320px]" />

              <div className="max-w-5xl mx-auto relative z-10">
                <div className="liquid-glass rounded-[34px] p-8 sm:p-12 lg:p-14 relative overflow-hidden">
                  <div className="max-w-3xl space-y-6">
                    <div className="liquid-pill inline-flex items-center gap-2 px-4 py-1.5 rounded-full text-xs font-semibold">
                      <span className="w-2 h-2 rounded-full bg-rose-400 animate-pulse" />
                      <span>Liquid Glass Edition • Next.js App Router</span>
                    </div>

                    <h1 className="font-display font-extrabold text-4xl sm:text-5xl lg:text-[54px] tracking-tight leading-[1.08]">
                      Pusat Praktikum &amp; Rekayasa Jaringan Digital.
                    </h1>

                    <p className="text-base sm:text-lg opacity-80 max-w-2xl leading-relaxed">
                      Platform siswa dan guru Teknik Komputer dan Jaringan MAN 8 Jombang untuk tugas praktikum, presensi, dan informasi lab.
                    </p>

                    <div className="flex flex-wrap items-center gap-3.5 pt-2">
                      <button
                        type="button"
                        onClick={() => setView("tasks")}
                        className="liquid-cta-primary px-7 py-3.5 rounded-full font-semibold text-sm transition-all"
                      >
                        Buka Daftar Tugas ({tasks.length})
                      </button>
                      <button
                        type="button"
                        onClick={() => setLoginOpen(true)}
                        className="liquid-surface px-6 py-3.5 rounded-full font-semibold text-sm hover:bg-white/15 transition-all"
                      >
                        {user ? `Akun: ${user.name}` : "Login Siswa / Guru"}
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            </section>

            <section className="py-12 px-5 sm:px-8">
              <div className="max-w-6xl mx-auto grid md:grid-cols-2 gap-6">
                <div className="liquid-glass-card rounded-3xl p-6">
                  <h2 className="font-display font-bold text-lg mb-3">Berita &amp; Pengumuman ({news.length})</h2>
                  {news.length === 0 ? (
                    <p className="text-sm opacity-70">Belum ada berita tersimpan.</p>
                  ) : (
                    <ul className="space-y-3 text-sm">
                      {news.map((item, idx) => (
                        <li key={item.id || idx} className="p-3 rounded-2xl liquid-surface">
                          <div className="font-semibold">{item.title || "Pengumuman"}</div>
                          <div className="opacity-75 text-xs mt-1">{item.content || ""}</div>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>

                <div className="liquid-glass-card rounded-3xl p-6">
                  <h2 className="font-display font-bold text-lg mb-3">Pengguna Terdaftar ({users.length})</h2>
                  {users.length === 0 ? (
                    <p className="text-sm opacity-70">Belum ada data pengguna di database.</p>
                  ) : (
                    <ul className="space-y-2 text-sm">
                      {users.map((u, idx) => (
                        <li key={u.id || idx} className="px-3.5 py-2 rounded-2xl liquid-surface flex items-center justify-between">
                          <span className="font-medium">{u.name || u.id}</span>
                          <span className="text-xs font-mono uppercase opacity-75">{u.role}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>
            </section>
          </>
        )}

        {view === "tasks" && (
          <section className="max-w-5xl mx-auto py-12 px-5 sm:px-8">
            <div className="liquid-glass rounded-3xl p-7">
              <h1 className="font-display font-bold text-2xl mb-4">Daftar Tugas Praktikum ({tasks.length})</h1>
              {tasks.length === 0 ? (
                <p className="text-sm opacity-75">Belum ada tugas tersedia.</p>
              ) : (
                <div className="space-y-3">
                  {tasks.map((t, idx) => (
                    <div key={t.id || idx} className="p-4 rounded-2xl liquid-surface">
                      <div className="font-semibold">{t.title || "Tugas"}</div>
                      <div className="text-xs opacity-75 mt-1">{t.description || ""}</div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </section>
        )}

        {view === "attendance" && (
          <section className="max-w-3xl mx-auto py-12 px-5 sm:px-8">
            <div className="liquid-glass rounded-3xl p-7 space-y-4">
              <h1 className="font-display font-bold text-2xl">Presensi Kelas</h1>
              <p className="text-sm opacity-75">Catat kehadiran praktikum atau kelas TKJ.</p>
              <button
                type="button"
                onClick={handleQuickAttendance}
                className="liquid-cta-primary px-6 py-3 rounded-full text-sm font-semibold"
              >
                Catat Kehadiran Sekarang
              </button>
            </div>
          </section>
        )}
      </main>

      {loginOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 backdrop-blur-md px-4">
          <div className="liquid-glass w-full max-w-md rounded-3xl p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-display font-bold text-lg">Login Portal TKJ</h2>
              <button type="button" onClick={() => setLoginOpen(false)} className="text-xs opacity-75 hover:opacity-100">
                Tutup
              </button>
            </div>
            <form onSubmit={handleLogin} className="space-y-3">
              <input
                type="text"
                placeholder="ID / NIS / NIP"
                value={id}
                onChange={(e) => setId(e.target.value)}
                required
                className="w-full px-4 py-2.5 rounded-xl text-sm"
              />
              <select
                value={role}
                onChange={(e) => setRole(e.target.value)}
                className="w-full px-4 py-2.5 rounded-xl text-sm"
              >
                <option value="siswa">Siswa</option>
                <option value="guru">Guru</option>
                <option value="admin">Admin</option>
              </select>
              <input
                type="password"
                placeholder="PIN"
                value={pin}
                onChange={(e) => setPin(e.target.value)}
                required
                className="w-full px-4 py-2.5 rounded-xl text-sm"
              />
              <button type="submit" className="w-full liquid-cta-primary py-3 rounded-xl text-sm font-semibold">
                Masuk
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
