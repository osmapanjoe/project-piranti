"use client";

import { useEffect, useMemo, useState } from "react";

const SESSION_OPTIONS = [
  "Kelas 10 Sesi 1 (X-1, X-2)",
  "Kelas 10 Sesi 2 (X-3 - X-6)",
  "Kelas 10 Sesi 3 (X-7 - X-10)",
  "Kelas 11 Sesi 1 (XI-1, XI-2)",
  "Kelas 11 Sesi 2 (XI-3 - XI-6)",
  "Kelas 11 Sesi 3 (XI-7 - XI-9)",
  "Kelas 12 Sesi 1 (XII-1 - XII-4)",
  "Kelas 12 Sesi 2 (XII-5 - XII-9)",
  "Semua Kelas",
];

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
  const [config, setConfig] = useState({
    portalName: "Portal TKJ MAN 8 Jombang",
    schoolName: "MAN 8 Jombang",
    contactEmail: "",
    announcement: "",
  });

  const [statusMsg, setStatusMsg] = useState("");
  const [statusType, setStatusType] = useState("info");

  // Form Login
  const [loginId, setLoginId] = useState("");
  const [loginRole, setLoginRole] = useState("siswa");
  const [loginPin, setLoginPin] = useState("");
  const [loginLoading, setLoginLoading] = useState(false);

  // Filter & Form Tugas
  const [taskSearch, setTaskSearch] = useState("");
  const [taskClassFilter, setTaskClassFilter] = useState("ALL");
  const [subject, setSubject] = useState("");
  const [title, setTitle] = useState("");
  const [targetClass, setTargetClass] = useState("XII-1");
  const [deadline, setDeadline] = useState("");
  const [description, setDescription] = useState("");
  const [taskSubmitting, setTaskSubmitting] = useState(false);

  // Presensi (Guru / Admin)
  const [attendanceClassFilter, setAttendanceClassFilter] = useState("ALL");
  const [attendanceMap, setAttendanceMap] = useState({});
  const [attendanceNoteMap, setAttendanceNoteMap] = useState({});
  const [lastAttendanceBatch, setLastAttendanceBatch] = useState([]);
  const [attendanceSubmitting, setAttendanceSubmitting] = useState(false);

  // Berita (Guru / Admin)
  const [newsCategory, setNewsCategory] = useState("Informasi");
  const [newsTitle, setNewsTitle] = useState("");
  const [newsDate, setNewsDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [newsImage, setNewsImage] = useState("");
  const [newsContent, setNewsContent] = useState("");
  const [newsSubmitting, setNewsSubmitting] = useState(false);

  // Pengguna (Admin)
  const [userSearch, setUserSearch] = useState("");
  const [userRoleFilter, setUserRoleFilter] = useState("ALL");
  const [newUserId, setNewUserId] = useState("");
  const [newUserName, setNewUserName] = useState("");
  const [newUserRole, setNewUserRole] = useState("siswa");
  const [newUserInfo, setNewUserInfo] = useState("");
  const [newUserSession, setNewUserSession] = useState("");
  const [newUserPin, setNewUserPin] = useState("");
  const [userSubmitting, setUserSubmitting] = useState(false);

  // Konfigurasi Portal (Admin)
  const [cfgPortalName, setCfgPortalName] = useState("Portal TKJ MAN 8 Jombang");
  const [cfgSchoolName, setCfgSchoolName] = useState("MAN 8 Jombang");
  const [cfgContactEmail, setCfgContactEmail] = useState("");
  const [cfgAnnouncement, setCfgAnnouncement] = useState("");
  const [cfgSubmitting, setCfgSubmitting] = useState(false);

  const isStaff = user && ["guru", "admin"].includes(String(user.role || "").toLowerCase());
  const isAdmin = user && String(user.role || "").toLowerCase() === "admin";

  function notify(msg, type = "info") {
    setStatusMsg(msg);
    setStatusType(type);
  }

  useEffect(() => {
    document.documentElement.classList.toggle("dark", darkMode);
  }, [darkMode]);

  async function refreshAllData() {
    try {
      const [uRes, tRes, nRes, cRes] = await Promise.all([
        fetch("/api/users"),
        fetch("/api/tasks"),
        fetch("/api/news"),
        fetch("/api/config"),
      ]);

      if (uRes.ok) {
        const uData = await uRes.json();
        const list = Array.isArray(uData.users) ? uData.users : [];
        setUsers(list);
        setAttendanceMap((prev) => {
          const next = { ...prev };
          for (const u of list) {
            if (u.role === "siswa" && !next[u.id]) {
              next[u.id] = "Hadir";
            }
          }
          return next;
        });
      }

      if (tRes.ok) {
        const tData = await tRes.json();
        setTasks(Array.isArray(tData.tasks) ? tData.tasks : []);
      }

      if (nRes.ok) {
        const nData = await nRes.json();
        setNews(Array.isArray(nData.news) ? nData.news : []);
      }

      if (cRes.ok) {
        const cData = await cRes.json();
        if (cData.config) {
          setConfig(cData.config);
          setCfgPortalName(cData.config.portalName || "Portal TKJ MAN 8 Jombang");
          setCfgSchoolName(cData.config.schoolName || "MAN 8 Jombang");
          setCfgContactEmail(cData.config.contactEmail || "");
          setCfgAnnouncement(cData.config.announcement || "");
        }
      }
    } catch (err) {
      notify(`Gagal memuat data: ${err.message}`, "error");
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
    refreshAllData();
  }, []);

  function authHeaders(extra = {}) {
    const headers = { "Content-Type": "application/json", ...extra };
    if (token) headers.Authorization = `Bearer ${token}`;
    return headers;
  }

  async function handleLogin(e) {
    e.preventDefault();
    setLoginLoading(true);
    try {
      const res = await fetch("/api/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: loginId, role: loginRole, pin: loginPin }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        notify(data.message || "Login gagal.", "error");
        return;
      }
      setUser(data.user);
      setToken(data.token || "");
      if (data.token) sessionStorage.setItem("pirantireka_token", data.token);
      sessionStorage.setItem("pirantireka_user", JSON.stringify(data.user));
      setLoginPin("");
      setLoginOpen(false);
      notify(`Berhasil masuk sebagai ${data.user.name} (${data.user.role}).`, "success");
    } catch (err) {
      notify(`Terjadi kesalahan saat login: ${err.message}`, "error");
    } finally {
      setLoginLoading(false);
    }
  }

  function handleLogout() {
    setUser(null);
    setToken("");
    sessionStorage.removeItem("pirantireka_token");
    sessionStorage.removeItem("pirantireka_user");
    notify("Sesi berhasil diakhiri.", "info");
  }

  // Tugas
  const taskClasses = useMemo(() => {
    const set = new Set(tasks.map((t) => t.targetClass).filter(Boolean));
    return ["ALL", ...Array.from(set)];
  }, [tasks]);

  const filteredTasks = useMemo(() => {
    return tasks.filter((t) => {
      const matchClass = taskClassFilter === "ALL" || t.targetClass === taskClassFilter;
      const q = taskSearch.trim().toLowerCase();
      const matchQuery =
        !q ||
        String(t.title || "").toLowerCase().includes(q) ||
        String(t.subject || "").toLowerCase().includes(q) ||
        String(t.description || "").toLowerCase().includes(q) ||
        String(t.targetClass || "").toLowerCase().includes(q);
      return matchClass && matchQuery;
    });
  }, [tasks, taskClassFilter, taskSearch]);

  async function handleCreateTask(e) {
    e.preventDefault();
    if (!isStaff) {
      notify("Akses ditolak: tambah tugas khusus Guru dan Admin.", "error");
      return;
    }
    setTaskSubmitting(true);
    try {
      const res = await fetch("/api/tasks", {
        method: "POST",
        headers: authHeaders(),
        body: JSON.stringify({ subject, title, targetClass, deadline, description }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        notify(data.message || "Gagal menambah tugas.", "error");
        return;
      }
      setSubject("");
      setTitle("");
      setDeadline("");
      setDescription("");
      await refreshAllData();
      notify(`Tugas "${title}" berhasil ditambahkan (${data.id}).`, "success");
    } catch (err) {
      notify(`Gagal menambah tugas: ${err.message}`, "error");
    } finally {
      setTaskSubmitting(false);
    }
  }

  // Presensi
  const students = useMemo(() => users.filter((u) => u.role === "siswa"), [users]);
  const studentClasses = useMemo(() => {
    const set = new Set(students.map((s) => s.info).filter(Boolean));
    return ["ALL", ...Array.from(set)];
  }, [students]);

  const attendanceStudents = useMemo(() => {
    if (attendanceClassFilter === "ALL") return students;
    return students.filter((s) => s.info === attendanceClassFilter);
  }, [students, attendanceClassFilter]);

  function markAllAttendance(status) {
    setAttendanceMap((prev) => {
      const next = { ...prev };
      for (const s of attendanceStudents) {
        next[s.id] = status;
      }
      return next;
    });
  }

  async function handleSubmitAttendance(e) {
    e.preventDefault();
    if (!isStaff) {
      notify("Akses ditolak: fitur presensi khusus Guru dan Admin.", "error");
      return;
    }
    setAttendanceSubmitting(true);
    try {
      const records = attendanceStudents.map((s) => ({
        userId: s.id,
        name: s.name,
        className: s.info,
        session: s.session,
        status: attendanceMap[s.id] || "Hadir",
        note: attendanceNoteMap[s.id] || "",
      }));

      const res = await fetch("/api/attendance", {
        method: "POST",
        headers: authHeaders(),
        body: JSON.stringify({ records }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        notify(data.message || "Gagal menyimpan presensi.", "error");
        return;
      }
      setLastAttendanceBatch(records);
      notify(`Presensi terkirim untuk ${data.count} siswa oleh ${data.actor?.id || user.id}.`, "success");
    } catch (err) {
      notify(`Gagal mengirim presensi: ${err.message}`, "error");
    } finally {
      setAttendanceSubmitting(false);
    }
  }

  // Berita
  async function handleCreateNews(e) {
    e.preventDefault();
    if (!isStaff) {
      notify("Akses ditolak: kelola berita khusus Guru dan Admin.", "error");
      return;
    }
    setNewsSubmitting(true);
    try {
      const res = await fetch("/api/news", {
        method: "POST",
        headers: authHeaders(),
        body: JSON.stringify({
          category: newsCategory,
          title: newsTitle,
          date: newsDate,
          image: newsImage,
          content: newsContent,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        notify(data.message || "Gagal menerbitkan berita.", "error");
        return;
      }
      setNewsTitle("");
      setNewsImage("");
      setNewsContent("");
      await refreshAllData();
      notify(`Berita "${newsTitle}" berhasil diterbitkan.`, "success");
    } catch (err) {
      notify(`Gagal menerbitkan berita: ${err.message}`, "error");
    } finally {
      setNewsSubmitting(false);
    }
  }

  // Pengguna (Admin)
  const filteredUsers = useMemo(() => {
    return users.filter((u) => {
      const matchRole = userRoleFilter === "ALL" || u.role === userRoleFilter;
      const q = userSearch.trim().toLowerCase();
      const matchQ =
        !q ||
        String(u.id || "").toLowerCase().includes(q) ||
        String(u.name || "").toLowerCase().includes(q) ||
        String(u.info || "").toLowerCase().includes(q) ||
        String(u.session || "").toLowerCase().includes(q);
      return matchRole && matchQ;
    });
  }, [users, userRoleFilter, userSearch]);

  async function handleCreateUser(e) {
    e.preventDefault();
    if (!isAdmin) {
      notify("Akses ditolak: tambah akun khusus Admin.", "error");
      return;
    }
    setUserSubmitting(true);
    try {
      const res = await fetch("/api/users", {
        method: "POST",
        headers: authHeaders(),
        body: JSON.stringify({
          id: newUserId,
          name: newUserName,
          role: newUserRole,
          info: newUserInfo,
          session: newUserSession,
          pin: newUserPin,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        notify(data.message || "Gagal menambah akun.", "error");
        return;
      }
      setNewUserId("");
      setNewUserName("");
      setNewUserInfo("");
      setNewUserSession("");
      setNewUserPin("");
      await refreshAllData();
      notify(`Akun ${newUserName} (${newUserId}) berhasil disimpan.`, "success");
    } catch (err) {
      notify(`Gagal menambah akun: ${err.message}`, "error");
    } finally {
      setUserSubmitting(false);
    }
  }

  // Konfigurasi (Admin)
  async function handleSaveConfig(e) {
    e.preventDefault();
    if (!isAdmin) {
      notify("Akses ditolak: ubah konfigurasi khusus Admin.", "error");
      return;
    }
    setCfgSubmitting(true);
    try {
      const res = await fetch("/api/config", {
        method: "PUT",
        headers: authHeaders(),
        body: JSON.stringify({
          portalName: cfgPortalName,
          schoolName: cfgSchoolName,
          contactEmail: cfgContactEmail,
          announcement: cfgAnnouncement,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        notify(data.message || "Gagal menyimpan konfigurasi.", "error");
        return;
      }
      await refreshAllData();
      notify("Konfigurasi portal berhasil diperbarui.", "success");
    } catch (err) {
      notify(`Gagal menyimpan konfigurasi: ${err.message}`, "error");
    } finally {
      setCfgSubmitting(false);
    }
  }

  const navItems = [
    ["home", "Beranda"],
    ["tasks", `Tugas (${tasks.length})`],
    ["attendance", "Presensi"],
    ["news", `Berita (${news.length})`],
    ["users", `Akun (${users.length})`],
    ["config", "Pengaturan"],
  ];

  return (
    <div className="min-h-screen">
      {/* Header */}
      <header className="liquid-glass-header fixed top-0 left-0 right-0 z-50 h-20">
        <div className="max-w-6xl mx-auto px-5 sm:px-8 h-full flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => setView("home")}
            className="flex items-center gap-3 shrink-0 text-left"
          >
            <img
              src="/logo.jpeg"
              alt="Logo PirantiReka"
              className="w-10 h-10 rounded-2xl object-cover bg-white p-0.5 ring-1 ring-white/30 shadow-lg"
            />
            <div className="leading-tight">
              <span className="font-display font-extrabold text-lg tracking-tight block">
                Piranti<span className="text-rose-400">Reka</span>
              </span>
              <span className="text-[11px] opacity-75 block">
                {config.schoolName || "TKJ MAN 8 Jombang"}
              </span>
            </div>
          </button>

          <nav className="hidden lg:flex items-center gap-1 liquid-pill p-1 rounded-full">
            {navItems.map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setView(key)}
                className={`nav-link px-3 py-1.5 rounded-full text-xs font-medium transition-all ${
                  view === key ? "active" : ""
                }`}
              >
                {label}
              </button>
            ))}
          </nav>

          <div className="hidden md:flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setDarkMode((d) => !d)}
              className="liquid-icon-btn px-3 py-2 rounded-full text-xs font-medium"
            >
              {darkMode ? "Light" : "Dark"}
            </button>
            {user ? (
              <div className="flex items-center gap-2">
                <span className="liquid-pill px-3 py-1.5 rounded-full text-xs font-mono">
                  {user.name} • {user.role}
                </span>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="liquid-surface px-3.5 py-2 rounded-full text-xs font-semibold"
                >
                  Keluar
                </button>
              </div>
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
            className="lg:hidden liquid-icon-btn px-3 py-2 rounded-xl text-xs font-semibold"
          >
            {mobileOpen ? "Tutup" : "Menu"}
          </button>
        </div>

        {mobileOpen && (
          <div className="lg:hidden liquid-glass border-t border-white/15 px-5 py-4 space-y-2">
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {navItems.map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => {
                    setView(key);
                    setMobileOpen(false);
                  }}
                  className={`px-3.5 py-2 rounded-xl text-xs font-semibold text-left ${
                    view === key ? "liquid-cta-primary" : "liquid-surface"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
            <div className="pt-2 flex flex-wrap items-center gap-2">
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
                  Keluar ({user.role})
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
                  Masuk Akun
                </button>
              )}
            </div>
          </div>
        )}
      </header>

      <main className="pt-20 pb-16">
        {/* Info Lab / Pengumuman */}
        <div className="border-b border-white/10 bg-slate-950/60 py-2.5 px-4">
          <div className="max-w-6xl mx-auto flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="px-2 py-0.5 rounded-md bg-rose-600 text-white text-[10px] font-mono font-bold uppercase shrink-0">
                INFO LAB
              </span>
              <p className="text-xs font-medium opacity-90 truncate">
                {config.announcement ||
                  `${config.portalName || "Portal TKJ MAN 8 Jombang"} — Praktikum, Tugas, Presensi & Berita Lab.`}
              </p>
            </div>
            <button
              type="button"
              onClick={refreshAllData}
              className="text-[11px] font-mono opacity-75 hover:opacity-100 shrink-0"
            >
              Sinkronkan
            </button>
          </div>
        </div>

        {/* Notifikasi Status */}
        {statusMsg && (
          <div className="max-w-6xl mx-auto mt-5 px-5 sm:px-8">
            <div
              className={`liquid-glass rounded-2xl px-4 py-3 text-xs font-mono flex items-center justify-between gap-3 border ${
                statusType === "error"
                  ? "border-rose-500/50"
                  : statusType === "success"
                  ? "border-emerald-500/40"
                  : "border-white/15"
              }`}
            >
              <span>{statusMsg}</span>
              <button type="button" onClick={() => setStatusMsg("")} className="opacity-70 hover:opacity-100">
                Tutup
              </button>
            </div>
          </div>
        )}

        {/* BERANDA */}
        {view === "home" && (
          <>
            <section className="relative py-12 sm:py-16 px-5 sm:px-8 overflow-hidden">
              <div className="liquid-orb liquid-orb-forest -top-16 left-10 w-[460px] h-[320px]" />
              <div className="liquid-orb liquid-orb-bordo top-10 right-10 w-[440px] h-[320px]" />

              <div className="max-w-6xl mx-auto relative z-10">
                <div className="liquid-glass rounded-[34px] p-8 sm:p-12 relative overflow-hidden">
                  <div className="max-w-3xl space-y-5">
                    <div className="liquid-pill inline-flex items-center gap-2 px-4 py-1.5 rounded-full text-xs font-semibold">
                      <span className="w-2 h-2 rounded-full bg-rose-400 animate-pulse" />
                      <span>{config.portalName || "Portal TKJ MAN 8 Jombang"} • Liquid Glass</span>
                    </div>

                    <h1 className="font-display font-extrabold text-4xl sm:text-5xl tracking-tight leading-[1.08]">
                      Pusat Praktikum &amp; Rekayasa Jaringan Digital.
                    </h1>

                    <p className="text-base sm:text-lg opacity-80 max-w-2xl leading-relaxed">
                      Kelola tugas praktikum, presensi sesi kelas, berita lab, dan data akun warga Teknik Komputer dan Jaringan MAN 8 Jombang secara terpusat.
                    </p>

                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-1">
                      <div className="liquid-surface rounded-2xl p-3.5">
                        <div className="text-[11px] opacity-70 font-mono">PENGGUNA</div>
                        <div className="text-2xl font-display font-bold mt-0.5">{users.length}</div>
                      </div>
                      <div className="liquid-surface rounded-2xl p-3.5">
                        <div className="text-[11px] opacity-70 font-mono">SISWA</div>
                        <div className="text-2xl font-display font-bold mt-0.5">{students.length}</div>
                      </div>
                      <div className="liquid-surface rounded-2xl p-3.5">
                        <div className="text-[11px] opacity-70 font-mono">TUGAS AKTIF</div>
                        <div className="text-2xl font-display font-bold mt-0.5">{tasks.length}</div>
                      </div>
                      <div className="liquid-surface rounded-2xl p-3.5">
                        <div className="text-[11px] opacity-70 font-mono">BERITA LAB</div>
                        <div className="text-2xl font-display font-bold mt-0.5">{news.length}</div>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-3 pt-2">
                      <button
                        type="button"
                        onClick={() => setView("tasks")}
                        className="liquid-cta-primary px-6 py-3 rounded-full font-semibold text-sm"
                      >
                        Lihat Tugas ({tasks.length})
                      </button>
                      <button
                        type="button"
                        onClick={() => setView("attendance")}
                        className="liquid-surface px-5 py-3 rounded-full font-semibold text-sm hover:bg-white/15"
                      >
                        Presensi Kelas
                      </button>
                      {!user && (
                        <button
                          type="button"
                          onClick={() => setLoginOpen(true)}
                          className="liquid-surface px-5 py-3 rounded-full font-semibold text-sm hover:bg-white/15"
                        >
                          Login Akun
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            </section>

            <section className="px-5 sm:px-8">
              <div className="max-w-6xl mx-auto grid lg:grid-cols-2 gap-6">
                <div className="liquid-glass-card rounded-3xl p-6 space-y-4">
                  <div className="flex items-center justify-between">
                    <h2 className="font-display font-bold text-lg">Tugas Terbaru</h2>
                    <button
                      type="button"
                      onClick={() => setView("tasks")}
                      className="text-xs text-rose-400 hover:underline font-medium"
                    >
                      Semua Tugas →
                    </button>
                  </div>
                  {tasks.length === 0 ? (
                    <p className="text-sm opacity-70">Belum ada tugas yang dipublikasikan.</p>
                  ) : (
                    <div className="space-y-3">
                      {tasks.slice(0, 4).map((t) => (
                        <div key={t.id} className="p-3.5 rounded-2xl liquid-surface space-y-1">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-semibold text-sm">{t.title}</span>
                            <span className="text-[11px] font-mono px-2 py-0.5 rounded-full bg-white/10">
                              {t.targetClass}
                            </span>
                          </div>
                          <div className="text-xs opacity-75">
                            {t.subject} • Deadline: {t.deadline}
                          </div>
                          {t.description && <p className="text-xs opacity-80 pt-1">{t.description}</p>}
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="liquid-glass-card rounded-3xl p-6 space-y-4">
                  <div className="flex items-center justify-between">
                    <h2 className="font-display font-bold text-lg">Berita &amp; Informasi</h2>
                    <button
                      type="button"
                      onClick={() => setView("news")}
                      className="text-xs text-rose-400 hover:underline font-medium"
                    >
                      Semua Berita →
                    </button>
                  </div>
                  {news.length === 0 ? (
                    <p className="text-sm opacity-70">Belum ada berita terbaru.</p>
                  ) : (
                    <div className="space-y-3">
                      {news.slice(0, 4).map((n) => (
                        <div key={n.id} className="p-3.5 rounded-2xl liquid-surface space-y-1">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-semibold text-sm">{n.title}</span>
                            <span className="text-[11px] font-mono opacity-75">{n.date}</span>
                          </div>
                          <div className="text-[11px] opacity-70">
                            {n.category} • {n.author}
                          </div>
                          <p className="text-xs opacity-80 pt-1">{n.content}</p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </section>
          </>
        )}

        {/* TUGAS */}
        {view === "tasks" && (
          <section className="max-w-6xl mx-auto pt-10 px-5 sm:px-8 space-y-6">
            <div className="liquid-glass rounded-3xl p-6 sm:p-8 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <h1 className="font-display font-bold text-2xl">Tugas Praktikum ({filteredTasks.length})</h1>
                  <p className="text-xs opacity-75 mt-1">
                    Daftar tugas per mata pelajaran dan kelas target.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    type="text"
                    placeholder="Cari judul / mapel / kelas..."
                    value={taskSearch}
                    onChange={(e) => setTaskSearch(e.target.value)}
                    className="px-3.5 py-2 rounded-xl text-xs w-52"
                  />
                  <select
                    value={taskClassFilter}
                    onChange={(e) => setTaskClassFilter(e.target.value)}
                    className="px-3.5 py-2 rounded-xl text-xs"
                  >
                    {taskClasses.map((cls) => (
                      <option key={cls} value={cls}>
                        {cls === "ALL" ? "Semua Kelas" : cls}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {filteredTasks.length === 0 ? (
                <p className="text-sm opacity-75 py-4">Tidak ada tugas yang cocok dengan filter.</p>
              ) : (
                <div className="grid md:grid-cols-2 gap-4">
                  {filteredTasks.map((t) => (
                    <div key={t.id} className="liquid-surface rounded-2xl p-4 space-y-2">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <span className="text-[11px] font-mono uppercase text-rose-400 block">{t.subject}</span>
                          <h3 className="font-display font-bold text-base">{t.title}</h3>
                        </div>
                        <span className="text-xs font-mono px-2.5 py-1 rounded-full bg-white/10 shrink-0">
                          {t.targetClass}
                        </span>
                      </div>
                      <p className="text-xs opacity-80 leading-relaxed">{t.description || "Tanpa catatan tambahan."}</p>
                      <div className="text-[11px] font-mono opacity-70 pt-1">Batas waktu: {t.deadline}</div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {isStaff && (
              <div className="liquid-glass rounded-3xl p-6 sm:p-8 space-y-4">
                <h2 className="font-display font-bold text-lg">Tambah Tugas Baru (Guru / Admin)</h2>
                <form onSubmit={handleCreateTask} className="grid sm:grid-cols-2 gap-4">
                  <input
                    type="text"
                    placeholder="Mata Pelajaran (cth: ASJ / TLJ)"
                    value={subject}
                    onChange={(e) => setSubject(e.target.value)}
                    required
                    className="px-4 py-2.5 rounded-xl text-sm"
                  />
                  <input
                    type="text"
                    placeholder="Judul Tugas"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    required
                    className="px-4 py-2.5 rounded-xl text-sm"
                  />
                  <div className="space-y-1.5">
                    <input
                      type="text"
                      list="session-class-list"
                      placeholder="Target Kelas / Sesi (cth: Kelas 10 Sesi 1)"
                      value={targetClass}
                      onChange={(e) => setTargetClass(e.target.value)}
                      required
                      className="w-full px-4 py-2.5 rounded-xl text-sm"
                    />
                    <datalist id="session-class-list">
                      {SESSION_OPTIONS.map((opt) => (
                        <option key={opt} value={opt} />
                      ))}
                    </datalist>
                    <div className="flex flex-wrap gap-1.5">
                      {SESSION_OPTIONS.map((opt) => (
                        <button
                          key={opt}
                          type="button"
                          onClick={() => setTargetClass(opt)}
                          className="px-2.5 py-1 rounded-lg text-[11px] liquid-surface hover:bg-white/15"
                        >
                          {opt}
                        </button>
                      ))}
                    </div>
                  </div>
                  <input
                    type="date"
                    value={deadline}
                    onChange={(e) => setDeadline(e.target.value)}
                    required
                    className="w-full max-w-xs px-3.5 py-2.5 rounded-xl text-sm"
                  />
                  <textarea
                    placeholder="Deskripsi / instruksi tugas"
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    rows={3}
                    className="sm:col-span-2 px-4 py-2.5 rounded-xl text-sm"
                  />
                  <div className="sm:col-span-2">
                    <button
                      type="submit"
                      disabled={taskSubmitting}
                      className="liquid-cta-primary px-6 py-2.5 rounded-xl text-sm font-semibold"
                    >
                      {taskSubmitting ? "Menyimpan..." : "Simpan Tugas"}
                    </button>
                  </div>
                </form>
              </div>
            )}
          </section>
        )}

        {/* PRESENSI */}
        {view === "attendance" && (
          <section className="max-w-6xl mx-auto pt-10 px-5 sm:px-8 space-y-6">
            <div className="liquid-glass rounded-3xl p-6 sm:p-8 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <h1 className="font-display font-bold text-2xl">Presensi Kelas</h1>
                  <p className="text-xs opacity-75 mt-1">
                    {isStaff
                      ? "Pilih status kehadiran siswa lalu kirim rekap presensi."
                      : "Masuk sebagai Guru atau Admin untuk mencatat dan mengirim presensi."}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <select
                    value={attendanceClassFilter}
                    onChange={(e) => setAttendanceClassFilter(e.target.value)}
                    className="px-3.5 py-2 rounded-xl text-xs"
                  >
                    {studentClasses.map((cls) => (
                      <option key={cls} value={cls}>
                        {cls === "ALL" ? `Semua Kelas (${students.length})` : cls}
                      </option>
                    ))}
                  </select>
                  {isStaff && (
                    <>
                      <button
                        type="button"
                        onClick={() => markAllAttendance("Hadir")}
                        className="liquid-surface px-3 py-2 rounded-xl text-xs font-semibold"
                      >
                        Semua Hadir
                      </button>
                      <button
                        type="button"
                        onClick={() => markAllAttendance("Alfa")}
                        className="liquid-surface px-3 py-2 rounded-xl text-xs font-semibold"
                      >
                        Semua Alfa
                      </button>
                    </>
                  )}
                </div>
              </div>

              {!isStaff ? (
                <div className="liquid-surface rounded-2xl p-5 flex flex-wrap items-center justify-between gap-3">
                  <span className="text-sm opacity-85">
                    Fitur pengiriman presensi dilindungi khusus akun <strong>Guru</strong> dan <strong>Admin</strong>.
                  </span>
                  <button
                    type="button"
                    onClick={() => setLoginOpen(true)}
                    className="liquid-cta-primary px-5 py-2 rounded-xl text-xs font-semibold"
                  >
                    Login Guru / Admin
                  </button>
                </div>
              ) : (
                <form onSubmit={handleSubmitAttendance} className="space-y-4">
                  <div className="overflow-x-auto rounded-2xl border border-white/10">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-white/5 font-mono uppercase">
                        <tr>
                          <th className="py-3 px-4">NIS</th>
                          <th className="py-3 px-4">Nama Siswa</th>
                          <th className="py-3 px-4">Kelas / Sesi</th>
                          <th className="py-3 px-4">Status</th>
                          <th className="py-3 px-4">Keterangan</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-white/10">
                        {attendanceStudents.map((s) => (
                          <tr key={s.id}>
                            <td className="py-2.5 px-4 font-mono">{s.id}</td>
                            <td className="py-2.5 px-4 font-medium">{s.name}</td>
                            <td className="py-2.5 px-4 opacity-80">
                              {s.info} {s.session ? `• ${s.session}` : ""}
                            </td>
                            <td className="py-2.5 px-4">
                              <select
                                value={attendanceMap[s.id] || "Hadir"}
                                onChange={(e) =>
                                  setAttendanceMap((prev) => ({ ...prev, [s.id]: e.target.value }))
                                }
                                className="px-2.5 py-1.5 rounded-lg text-xs"
                              >
                                <option value="Hadir">Hadir</option>
                                <option value="Izin">Izin</option>
                                <option value="Sakit">Sakit</option>
                                <option value="Alfa">Alfa</option>
                              </select>
                            </td>
                            <td className="py-2.5 px-4">
                              <input
                                type="text"
                                placeholder="Catatan (opsional)"
                                value={attendanceNoteMap[s.id] || ""}
                                onChange={(e) =>
                                  setAttendanceNoteMap((prev) => ({ ...prev, [s.id]: e.target.value }))
                                }
                                className="px-3 py-1.5 rounded-lg text-xs w-44"
                              />
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  <button
                    type="submit"
                    disabled={attendanceSubmitting}
                    className="liquid-cta-primary px-6 py-2.5 rounded-xl text-sm font-semibold"
                  >
                    {attendanceSubmitting
                      ? "Mengirim Presensi..."
                      : `Kirim Presensi (${attendanceStudents.length} Siswa)`}
                  </button>
                </form>
              )}

              {lastAttendanceBatch.length > 0 && (
                <div className="liquid-surface rounded-2xl p-4 space-y-2">
                  <h2 className="font-display font-bold text-sm">
                    Rekap Pengiriman Terakhir ({lastAttendanceBatch.length} Data)
                  </h2>
                  <div className="grid sm:grid-cols-2 md:grid-cols-3 gap-2 text-xs">
                    {lastAttendanceBatch.map((r) => (
                      <div key={r.userId} className="px-3 py-2 rounded-xl bg-white/5 flex justify-between gap-2">
                        <span className="truncate">{r.name}</span>
                        <span className="font-mono font-semibold">{r.status}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </section>
        )}

        {/* BERITA */}
        {view === "news" && (
          <section className="max-w-6xl mx-auto pt-10 px-5 sm:px-8 space-y-6">
            <div className="liquid-glass rounded-3xl p-6 sm:p-8 space-y-5">
              <h1 className="font-display font-bold text-2xl">Berita &amp; Pengumuman Lab ({news.length})</h1>
              {news.length === 0 ? (
                <p className="text-sm opacity-75">Belum ada berita tersimpan.</p>
              ) : (
                <div className="grid md:grid-cols-2 gap-4">
                  {news.map((n) => (
                    <article key={n.id} className="liquid-surface rounded-2xl p-5 space-y-2">
                      <div className="flex items-center justify-between text-[11px] font-mono opacity-75">
                        <span>{n.category}</span>
                        <span>{n.date}</span>
                      </div>
                      <h2 className="font-display font-bold text-lg">{n.title}</h2>
                      <p className="text-xs sm:text-sm opacity-85 leading-relaxed whitespace-pre-line">{n.content}</p>
                      <div className="text-[11px] opacity-70 pt-2">Penulis: {n.author}</div>
                    </article>
                  ))}
                </div>
              )}
            </div>

            {isAdmin && (
              <div className="liquid-glass rounded-3xl p-6 sm:p-8 space-y-4">
                <h2 className="font-display font-bold text-lg">Terbitkan Berita Baru (Guru / Admin)</h2>
                <form onSubmit={handleCreateNews} className="grid sm:grid-cols-2 gap-4">
                  <input
                    type="text"
                    placeholder="Kategori (cth: Informasi, Praktikum, Prestasi)"
                    value={newsCategory}
                    onChange={(e) => setNewsCategory(e.target.value)}
                    className="px-4 py-2.5 rounded-xl text-sm"
                  />
                  <input
                    type="date"
                    value={newsDate}
                    onChange={(e) => setNewsDate(e.target.value)}
                    className="px-4 py-2.5 rounded-xl text-sm"
                  />
                  <input
                    type="text"
                    placeholder="Judul Berita"
                    value={newsTitle}
                    onChange={(e) => setNewsTitle(e.target.value)}
                    required
                    className="px-4 py-2.5 rounded-xl text-sm"
                  />
                  <input
                    type="text"
                    placeholder="URL Gambar (opsional)"
                    value={newsImage}
                    onChange={(e) => setNewsImage(e.target.value)}
                    className="px-4 py-2.5 rounded-xl text-sm"
                  />
                  <textarea
                    placeholder="Isi berita / pengumuman"
                    value={newsContent}
                    onChange={(e) => setNewsContent(e.target.value)}
                    rows={4}
                    required
                    className="sm:col-span-2 px-4 py-2.5 rounded-xl text-sm"
                  />
                  <div className="sm:col-span-2">
                    <button
                      type="submit"
                      disabled={newsSubmitting}
                      className="liquid-cta-primary px-6 py-2.5 rounded-xl text-sm font-semibold"
                    >
                      {newsSubmitting ? "Menerbitkan..." : "Terbitkan Berita"}
                    </button>
                  </div>
                </form>
              </div>
            )}
          </section>
        )}

        {/* AKUN / PENGGUNA */}
        {view === "users" && (
          <section className="max-w-6xl mx-auto pt-10 px-5 sm:px-8 space-y-6">
            <div className="liquid-glass rounded-3xl p-6 sm:p-8 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <h1 className="font-display font-bold text-2xl">Direktori Pengguna ({filteredUsers.length})</h1>
                  <p className="text-xs opacity-75 mt-1">Data akun tanpa eksposur PIN.</p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    type="text"
                    placeholder="Cari ID / Nama / Kelas..."
                    value={userSearch}
                    onChange={(e) => setUserSearch(e.target.value)}
                    className="px-3.5 py-2 rounded-xl text-xs w-52"
                  />
                  <select
                    value={userRoleFilter}
                    onChange={(e) => setUserRoleFilter(e.target.value)}
                    className="px-3.5 py-2 rounded-xl text-xs"
                  >
                    <option value="ALL">Semua Role</option>
                    <option value="admin">Admin</option>
                    <option value="guru">Guru</option>
                    <option value="siswa">Siswa</option>
                  </select>
                </div>
              </div>

              <div className="overflow-x-auto rounded-2xl border border-white/10">
                <table className="w-full text-left text-xs">
                  <thead className="bg-white/5 font-mono uppercase">
                    <tr>
                      <th className="py-3 px-4">ID / NIS / NIP</th>
                      <th className="py-3 px-4">Nama</th>
                      <th className="py-3 px-4">Role</th>
                      <th className="py-3 px-4">Info / Kelas</th>
                      <th className="py-3 px-4">Sesi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/10">
                    {filteredUsers.map((u) => (
                      <tr key={u.id}>
                        <td className="py-2.5 px-4 font-mono">{u.id}</td>
                        <td className="py-2.5 px-4 font-medium">{u.name}</td>
                        <td className="py-2.5 px-4 uppercase font-mono">{u.role}</td>
                        <td className="py-2.5 px-4 opacity-80">{u.info}</td>
                        <td className="py-2.5 px-4 opacity-75">{u.session || "-"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {isAdmin && (
              <div className="liquid-glass rounded-3xl p-6 sm:p-8 space-y-4">
                <h2 className="font-display font-bold text-lg">Tambah Akun Baru (Khusus Admin)</h2>
                <form onSubmit={handleCreateUser} className="grid sm:grid-cols-2 md:grid-cols-3 gap-4">
                  <input
                    type="text"
                    placeholder="ID / NIS / NIP"
                    value={newUserId}
                    onChange={(e) => setNewUserId(e.target.value)}
                    required
                    className="px-4 py-2.5 rounded-xl text-sm"
                  />
                  <input
                    type="text"
                    placeholder="Nama Lengkap"
                    value={newUserName}
                    onChange={(e) => setNewUserName(e.target.value)}
                    required
                    className="px-4 py-2.5 rounded-xl text-sm"
                  />
                  <select
                    value={newUserRole}
                    onChange={(e) => setNewUserRole(e.target.value)}
                    className="px-4 py-2.5 rounded-xl text-sm"
                  >
                    <option value="siswa">siswa</option>
                    <option value="guru">guru</option>
                    <option value="admin">admin</option>
                  </select>
                  <input
                    type="text"
                    placeholder="Info (cth: XII-1 atau Mapel)"
                    value={newUserInfo}
                    onChange={(e) => setNewUserInfo(e.target.value)}
                    required
                    className="px-4 py-2.5 rounded-xl text-sm"
                  />
                  <input
                    type="text"
                    placeholder="Sesi (cth: Kelas 12 Sesi 1)"
                    value={newUserSession}
                    onChange={(e) => setNewUserSession(e.target.value)}
                    className="px-4 py-2.5 rounded-xl text-sm"
                  />
                  <input
                    type="text"
                    placeholder="PIN Akun"
                    value={newUserPin}
                    onChange={(e) => setNewUserPin(e.target.value)}
                    required
                    className="px-4 py-2.5 rounded-xl text-sm"
                  />
                  <div className="sm:col-span-2 md:col-span-3">
                    <button
                      type="submit"
                      disabled={userSubmitting}
                      className="liquid-cta-primary px-6 py-2.5 rounded-xl text-sm font-semibold"
                    >
                      {userSubmitting ? "Menyimpan..." : "Simpan Akun"}
                    </button>
                  </div>
                </form>
              </div>
            )}
          </section>
        )}

        {/* PENGATURAN / KONFIGURASI */}
        {view === "config" && (
          <section className="max-w-4xl mx-auto pt-10 px-5 sm:px-8">
            <div className="liquid-glass rounded-3xl p-6 sm:p-8 space-y-5">
              <div>
                <h1 className="font-display font-bold text-2xl">Pengaturan Portal</h1>
                <p className="text-xs opacity-75 mt-1">
                  Identitas portal dan pengumuman berjalan (`GET /api/config` &amp; `PUT /api/config`).
                </p>
              </div>

              <div className="liquid-surface rounded-2xl p-4 space-y-1 text-xs">
                <div>
                  <span className="opacity-70">Nama Portal:</span>{" "}
                  <strong className="font-semibold">{config.portalName || "Portal TKJ MAN 8 Jombang"}</strong>
                </div>
                <div>
                  <span className="opacity-70">Sekolah:</span>{" "}
                  <strong className="font-semibold">{config.schoolName || "MAN 8 Jombang"}</strong>
                </div>
                <div>
                  <span className="opacity-70">Kontak Email:</span>{" "}
                  <strong className="font-semibold">{config.contactEmail || "-"}</strong>
                </div>
                <div>
                  <span className="opacity-70">Pengumuman:</span>{" "}
                  <strong className="font-semibold">{config.announcement || "-"}</strong>
                </div>
              </div>

              {isAdmin ? (
                <form onSubmit={handleSaveConfig} className="space-y-4">
                  <div className="grid sm:grid-cols-2 gap-4">
                    <input
                      type="text"
                      placeholder="Nama Portal"
                      value={cfgPortalName}
                      onChange={(e) => setCfgPortalName(e.target.value)}
                      required
                      className="px-4 py-2.5 rounded-xl text-sm"
                    />
                    <input
                      type="text"
                      placeholder="Nama Sekolah"
                      value={cfgSchoolName}
                      onChange={(e) => setCfgSchoolName(e.target.value)}
                      required
                      className="px-4 py-2.5 rounded-xl text-sm"
                    />
                  </div>
                  <input
                    type="email"
                    placeholder="Email Kontak Lab (opsional)"
                    value={cfgContactEmail}
                    onChange={(e) => setCfgContactEmail(e.target.value)}
                    className="w-full px-4 py-2.5 rounded-xl text-sm"
                  />
                  <textarea
                    placeholder="Teks pengumuman berjalan di bagian atas portal"
                    value={cfgAnnouncement}
                    onChange={(e) => setCfgAnnouncement(e.target.value)}
                    rows={3}
                    className="w-full px-4 py-2.5 rounded-xl text-sm"
                  />
                  <button
                    type="submit"
                    disabled={cfgSubmitting}
                    className="liquid-cta-primary px-6 py-2.5 rounded-xl text-sm font-semibold"
                  >
                    {cfgSubmitting ? "Menyimpan..." : "Simpan Konfigurasi"}
                  </button>
                </form>
              ) : (
                <p className="text-xs opacity-75">
                  Perubahan konfigurasi portal hanya dapat dilakukan oleh akun <strong>Admin</strong>.
                </p>
              )}
            </div>
          </section>
        )}
      </main>

      {/* Modal Login */}
      {loginOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 backdrop-blur-md px-4">
          <div className="liquid-glass w-full max-w-md rounded-3xl p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-display font-bold text-lg">Masuk ke Portal TKJ</h2>
              <button
                type="button"
                onClick={() => setLoginOpen(false)}
                className="text-xs opacity-75 hover:opacity-100"
              >
                Tutup
              </button>
            </div>
            <form onSubmit={handleLogin} className="space-y-3">
              <input
                type="text"
                placeholder="ID / NIS / NIP"
                value={loginId}
                onChange={(e) => setLoginId(e.target.value)}
                required
                className="w-full px-4 py-2.5 rounded-xl text-sm"
              />
              <select
                value={loginRole}
                onChange={(e) => setLoginRole(e.target.value)}
                className="w-full px-4 py-2.5 rounded-xl text-sm"
              >
                <option value="siswa">Siswa</option>
                <option value="guru">Guru</option>
                <option value="admin">Admin</option>
              </select>
              <input
                type="password"
                placeholder="PIN"
                value={loginPin}
                onChange={(e) => setLoginPin(e.target.value)}
                required
                className="w-full px-4 py-2.5 rounded-xl text-sm"
              />
              <button
                type="submit"
                disabled={loginLoading}
                className="w-full liquid-cta-primary py-3 rounded-xl text-sm font-semibold"
              >
                {loginLoading ? "Memeriksa..." : "Masuk"}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
