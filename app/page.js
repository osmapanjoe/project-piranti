"use client";

import { useEffect, useState } from "react";

export default function HomePage() {
  const [user, setUser] = useState(null);
  const [token, setToken] = useState("");
  const [users, setUsers] = useState([]);
  const [tasks, setTasks] = useState([]);
  const [id, setId] = useState("");
  const [role, setRole] = useState("guru");
  const [pin, setPin] = useState("");
  const [statusMsg, setStatusMsg] = useState("");

  async function refreshPublicData() {
    const [uRes, tRes] = await Promise.all([fetch("/api/users"), fetch("/api/tasks")]);
    if (uRes.ok) {
      const uData = await uRes.json();
      setUsers(uData.users || []);
    }
    if (tRes.ok) {
      const tData = await tRes.json();
      setTasks(tData.tasks || []);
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
  }

  async function handleTestAttendance() {
    const res = await fetch("/api/attendance", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify({ records: [{ date: new Date().toISOString().slice(0, 10), status: "Hadir" }] }),
    });
    const data = await res.json();
    setStatusMsg(`Presensi (${res.status}): ${data.message || "OK"}`);
  }

  return (
    <main style={{ maxWidth: 880, margin: "2rem auto", padding: "0 1rem" }}>
      <h1>Portal TKJ MAN 8 Jombang (Next.js)</h1>
      {statusMsg && <p style={{ padding: 12, background: "#1e293b", borderRadius: 8 }}>{statusMsg}</p>}

      {!user ? (
        <form onSubmit={handleLogin} style={{ display: "grid", gap: 10, maxWidth: 380, marginBottom: 24 }}>
          <input placeholder="ID / NIS / NIP" value={id} onChange={(e) => setId(e.target.value)} required />
          <select value={role} onChange={(e) => setRole(e.target.value)}>
            <option value="admin">admin</option>
            <option value="guru">guru</option>
            <option value="siswa">siswa</option>
          </select>
          <input type="password" placeholder="PIN" value={pin} onChange={(e) => setPin(e.target.value)} required />
          <button type="submit">Masuk</button>
        </form>
      ) : (
        <div style={{ marginBottom: 24 }}>
          <p>Masuk sebagai: <strong>{user.name}</strong> ({user.role})</p>
          <button type="button" onClick={handleTestAttendance}>Uji Akses Presensi</button>
        </div>
      )}

      <section>
        <h2>Daftar Pengguna ({users.length}) — Tanpa Eksposur PIN</h2>
        <ul>
          {users.slice(0, 10).map((u) => (
            <li key={u.id}>{u.id} — {u.name} ({u.role})</li>
          ))}
        </ul>
        <h2>Daftar Tugas ({tasks.length})</h2>
        <ul>
          {tasks.map((t) => (
            <li key={t.id}>{t.subject}: {t.title} ({t.targetClass})</li>
          ))}
        </ul>
      </section>
    </main>
  );
}
