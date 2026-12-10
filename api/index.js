import { EMBEDDED_INDEX_HTML, EMBEDDED_STYLE_CSS, EMBEDDED_SCRIPT_JS, EMBEDDED_LOGO_JPEG_BASE64 } from "./assets.js";
import { fileURLToPath as __fileURLToPath } from 'url';
import { dirname as __dirnameFn } from 'path';
const __filename = __fileURLToPath(import.meta.url);
const __dirname = __dirnameFn(__filename);

import { createRequire } from 'module';
const require = createRequire(import.meta.url);
import 'dotenv/config';
const express = require('express');
const cors = require('cors');
const multer = require('multer');
const path = require('path');
const fs = require('fs');

const app = express();
const PORT = process.env.PORT || 3000;
const isVercel = !!process.env.VERCEL;

const uploadDir = isVercel
  ? path.join('/tmp', 'uploads')
  : path.join(__dirname, '..', 'public', 'uploads');

if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

app.use(cors());
app.use(express.json({ limit: '15mb' }));
app.use(express.static(path.join(__dirname, '..', 'public')));

const storage = isVercel
  ? multer.memoryStorage()
  : multer.diskStorage({
      destination: (req, file, cb) => cb(null, uploadDir),
      filename: (req, file, cb) => {
        const safeName = file.originalname.replace(/[^a-zA-Z0-9._-]/g, '_');
        cb(null, `${Date.now()}-${safeName}`);
      },
    });
const upload = multer({ storage, limits: { fileSize: 25 * 1024 * 1024 } });

// ==================== KONEKSI TURSO (DYNAMIC IMPORT AMAN VERCEL) ====================
let _db = null;
let _initDone = false;

const DEFAULT_TURSO_URL = "libsql://pirantireka-db-osmapanjoe.aws-ap-southeast-1.turso.io";
const DEFAULT_TURSO_TOKEN = "eyJhbGciOiJFZERTQSIsInR5cCI6IkpXVCJ9.eyJhIjoicnciLCJpYXQiOjE3OTYzODYxMDEsImlkIjoiMDFhMjQwZjMtOGQwMS03ODg3LWE5NTYtZTg3NmIxMTdkZGZjIiwia2lkIjoicHBDUklOSmdfbXJfaFBCam9LeHFXaVJFcHhnSVYwTjdXMDNFT2xBVWtlQSIsInJpZCI6Ijk2ZjJkMzE2LTYwNDctNGUyNy05NjdmLWI2Mzg2MzNlODg4NyJ9.XrvCVbkhA2MVKGsV5STLMBx5oqeLdl8i7TFRh3PEjScasnqtQIT-5UWaC9YaGPreYS7PjBtdGlkpSXsajXfBBQ";

async function getDb() {
  if (!_db) {
    const { createClient } = await import("@libsql/client");
    const dbUrl = (process.env.TURSO_DATABASE_URL || DEFAULT_TURSO_URL).trim();
    const dbToken = (process.env.TURSO_AUTH_TOKEN || DEFAULT_TURSO_TOKEN).trim();
    _db = createClient({
      url: dbUrl,
      authToken: dbToken,
    });
  }

  if (!_initDone) {
    await _db.batch([
      `CREATE TABLE IF NOT EXISTS users (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        role TEXT NOT NULL,
        info TEXT NOT NULL,
        session TEXT DEFAULT "",
        pin TEXT NOT NULL
      )`,
      `CREATE TABLE IF NOT EXISTS config (
        id INTEGER PRIMARY KEY CHECK (id = 1),
        portalName TEXT NOT NULL,
        schoolName TEXT NOT NULL,
        contactEmail TEXT NOT NULL,
        announcement TEXT NOT NULL
      )`,
      `CREATE TABLE IF NOT EXISTS news (
        id TEXT PRIMARY KEY,
        category TEXT NOT NULL,
        title TEXT NOT NULL,
        date TEXT NOT NULL,
        author TEXT NOT NULL,
        image TEXT,
        content TEXT NOT NULL,
        createdAt INTEGER NOT NULL
      )`,
      `CREATE TABLE IF NOT EXISTS tasks (
        id TEXT PRIMARY KEY,
        subject TEXT NOT NULL,
        title TEXT NOT NULL,
        targetClass TEXT NOT NULL,
        deadline TEXT NOT NULL,
        description TEXT NOT NULL,
        createdAt INTEGER NOT NULL
      )`,
      `CREATE TABLE IF NOT EXISTS submissions (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        taskId TEXT NOT NULL,
        studentId TEXT NOT NULL,
        studentName TEXT NOT NULL,
        studentClass TEXT NOT NULL,
        fileName TEXT NOT NULL,
        fileUrl TEXT,
        link TEXT,
        note TEXT,
        submittedAt TEXT NOT NULL,
        grade TEXT,
        UNIQUE(taskId, studentId)
      )`
    ], "write");

    const userRes = await _db.execute("SELECT COUNT(*) as count FROM users");
    if (Number(userRes.rows[0].count) === 0) {
      await _db.batch([
        {
          sql: "INSERT INTO users (id, name, role, info, session, pin) VALUES (?, ?, ?, ?, ?, ?)",
          args: ["ADM-TKJ", "Admin Lab TKJ", "admin", "Administrator", "", "hilally11"],
        },
        {
          sql: "INSERT INTO users (id, name, role, info, session, pin) VALUES (?, ?, ?, ?, ?, ?)",
          args: ["1988041201", "Guru Produktif TKJ", "guru", "Guru Administrasi Sistem Jaringan", "", "1234"],
        },
        {
          sql: "INSERT INTO users (id, name, role, info, session, pin) VALUES (?, ?, ?, ?, ?, ?)",
          args: ["20261210", "Faiz Ied Al Hilally", "siswa", "XII-1", "Kelas 12 Sesi 1", "1234"],
        },
      ], "write");
    }

    const cfgRes = await _db.execute("SELECT COUNT(*) as count FROM config");
    if (Number(cfgRes.rows[0].count) === 0) {
      await _db.execute({
        sql: `INSERT INTO config (id, portalName, schoolName, contactEmail, announcement)
              VALUES (1, ?, ?, ?, ?)`,
        args: [
          "PirantiReka",
          "Teknik Komputer & Jaringan — MAN 8 Jombang",
          "faizhilal86@gmail.com",
          "Portal Praktikum & Pengumpulan Tugas Teknik Komputer dan Jaringan MAN 8 Jombang.",
        ],
      });
    }

    const newsRes = await _db.execute("SELECT COUNT(*) as count FROM news");
    if (Number(newsRes.rows[0].count) === 0) {
      await _db.batch([
        {
          sql: `INSERT INTO news (id, category, title, date, author, image, content, createdAt)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
          args: [
            "n1",
            "Info Server",
            "Migrasi Server Praktikum TKJ ke Lingkungan Cloud & Ubuntu Server",
            "29 Nov 2026",
            "Admin Lab TKJ",
            "https://images.unsplash.com/photo-1558494949-ef010cbdcc31?auto=format&fit=crop&w=800&q=80",
            "Seluruh praktikum administrasi sistem jaringan dan pengumpulan tugas berbasis web kini berjalan terpusat dan terintegrasi cloud untuk Lab TKJ MAN 8 Jombang.",
            Date.now(),
          ],
        },
        {
          sql: `INSERT INTO news (id, category, title, date, author, image, content, createdAt)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
          args: [
            "n2",
            "Praktikum Lab",
            "Jadwal Pemakaian Lab Jaringan & Pemeliharaan Perangkat Router",
            "27 Nov 2026",
            "Admin Lab TKJ",
            "https://images.unsplash.com/photo-1544197150-b99a580bb7a8?auto=format&fit=crop&w=800&q=80",
            "Diberitahukan kepada seluruh siswa kelas X, XI, dan XII bahwa pemeliharaan perangkat MikroTik dan switch manageable dilaksanakan pada hari Sabtu pukul 08.00 WIB.",
            Date.now() - 1000,
          ],
        },
      ], "write");
    }

    const taskRes = await _db.execute("SELECT COUNT(*) as count FROM tasks");
    if (Number(taskRes.rows[0].count) === 0) {
      await _db.batch([
        {
          sql: `INSERT INTO tasks (id, subject, title, targetClass, deadline, description, createdAt)
                VALUES (?, ?, ?, ?, ?, ?, ?)`,
          args: [
            "t1",
            "Administrasi Infrastruktur Jaringan",
            "Konfigurasi VLAN & Inter-VLAN Routing",
            "Semua Kelas",
            "Besok, 23:59 WIB",
            "Kumpulkan file topologi Packet Tracer (.pkt) beserta laporan langkah konfigurasi VLAN dalam format PDF.",
            Date.now(),
          ],
        },
        {
          sql: `INSERT INTO tasks (id, subject, title, targetClass, deadline, description, createdAt)
                VALUES (?, ?, ?, ?, ?, ?, ?)`,
          args: [
            "t2",
            "Administrasi Sistem Jaringan",
            "Instalasi Web Server & MySQL di Ubuntu Server",
            "XII-1",
            "Jumat, 17:00 WIB",
            "Unggah dokumentasi pengujian layanan Nginx/Apache dan database MySQL pada server lokal.",
            Date.now() - 1000,
          ],
        },
      ], "write");
    }

    _initDone = true;
  }

  return _db;
}

function resolveUploadedUrl(file, fallbackUrl = '') {
  if (!file) return fallbackUrl;
  if (isVercel && file.buffer) {
    return `data:${file.mimetype};base64,${file.buffer.toString('base64')}`;
  }
  return `/uploads/${file.filename}`;
}



app.post('/api/login', async (req, res) => {
  try {
    const db = await getDb();
    const { id, role, pin } = req.body;
    const result = await db.execute({
      sql: 'SELECT id, name, role, info, session FROM users WHERE id = ? AND role = ? AND pin = ?',
      args: [String(id || '').trim(), role, String(pin || '').trim()],
    });
    const user = result.rows[0];
    if (!user) {
      return res.status(401).json({ success: false, message: 'NIS/NIP atau PIN salah, atau akun belum terdaftar!' });
    }
    res.json({ success: true, user });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

app.get('/api/users', async (req, res) => {
  try {
    const db = await getDb();
    const result = await db.execute(
      'SELECT id, name, role, info, session FROM users ORDER BY role ASC, session ASC, info ASC, name ASC'
    );
    res.json({ users: result.rows });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

function getActorRole(req) {
  return String(
    req.body?.actorRole || req.body?.role || req.headers["x-user-role"] || ""
  )
    .trim()
    .toLowerCase();
}

function requireRole(allowedRoles, message) {
  const allowed = new Set(allowedRoles.map((r) => String(r).toLowerCase()));
  return (req, res, next) => {
    const role = getActorRole(req);
    if (!allowed.has(role)) {
      return res.status(403).json({
        success: false,
        message,
      });
    }
    return next();
  };
}

app.post('/api/users', requireRole(['admin'], 'Akses ditolak: kelola akun khusus Admin.'), async (req, res) => {
  try {
    const db = await getDb();
    const { id, name, role, info, session, pin } = req.body;
    if (!id || !name || !role || !info || !pin) {
      return res.status(400).json({ success: false, message: 'Semua kolom wajib diisi!' });
    }
    await db.execute({
      sql: `INSERT INTO users (id, name, role, info, session, pin)
            VALUES (?, ?, ?, ?, ?, ?)
            ON CONFLICT(id) DO UPDATE SET
              name = excluded.name,
              role = excluded.role,
              info = excluded.info,
              session = excluded.session,
              pin = excluded.pin`,
      args: [id.trim(), name.trim(), role, info.trim(), (session || '').trim(), pin.trim()],
    });
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

app.post('/api/users/bulk', requireRole(['admin'], 'Akses ditolak: impor akun khusus Admin.'), async (req, res) => {
  try {
    const db = await getDb();
    const { users } = req.body;
    if (!Array.isArray(users) || users.length === 0) {
      return res.status(400).json({ success: false, message: 'Data kosong.' });
    }
    const statements = users.map((u) => ({
      sql: `INSERT INTO users (id, name, role, info, session, pin)
            VALUES (?, ?, ?, ?, ?, ?)
            ON CONFLICT(id) DO UPDATE SET
              name = excluded.name,
              role = excluded.role,
              info = excluded.info,
              session = excluded.session,
              pin = excluded.pin`,
      args: [u.id, u.name, u.role, u.info, u.session || '', u.pin],
    }));
    await db.batch(statements, 'write');
    res.json({ success: true, count: users.length });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

app.delete('/api/users/:id', requireRole(['admin'], 'Akses ditolak: hapus akun khusus Admin.'), async (req, res) => {
  try {
    const db = await getDb();
    if (req.params.id === 'ADM-TKJ') {
      return res.status(400).json({ success: false, message: 'Akun Admin utama tidak boleh dihapus.' });
    }
    await db.execute({ sql: 'DELETE FROM users WHERE id = ?', args: [req.params.id] });
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

app.get('/api/bootstrap', async (req, res) => {
  try {
    const db = await getDb();
    const [cfgRes, newsRes, taskRes, subRes] = await db.batch([
      'SELECT * FROM config WHERE id = 1',
      'SELECT * FROM news ORDER BY createdAt DESC',
      'SELECT * FROM tasks ORDER BY createdAt DESC',
      'SELECT * FROM submissions ORDER BY id DESC',
    ], 'read');

    const config = cfgRes.rows[0] || {};
    const news = newsRes.rows;
    const rawTasks = taskRes.rows;
    const allSubs = subRes.rows;

    const tasks = rawTasks.map((t) => ({
      ...t,
      submissions: allSubs.filter((s) => s.taskId === t.id),
    }));

    res.json({ config, news, tasks });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

app.put('/api/config', requireRole(['admin'], 'Akses ditolak: ubah konfigurasi khusus Admin.'), async (req, res) => {
  try {
    const db = await getDb();
    const { portalName, schoolName, contactEmail, announcement } = req.body;
    await db.execute({
      sql: 'UPDATE config SET portalName = ?, schoolName = ?, contactEmail = ?, announcement = ? WHERE id = 1',
      args: [portalName, schoolName, contactEmail, announcement],
    });
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

app.post('/api/news', requireRole(['guru', 'admin'], 'Akses ditolak: kelola berita khusus Guru dan Admin.'), upload.single('photo'), async (req, res) => {
  try {
    const db = await getDb();
    const { category, title, author, photoUrl, content } = req.body;
    const image = resolveUploadedUrl(req.file, photoUrl || '');
    const id = 'n' + Date.now();
    const date = new Date().toLocaleDateString('id-ID', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });

    await db.execute({
      sql: `INSERT INTO news (id, category, title, date, author, image, content, createdAt)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      args: [id, category, title, date, author || 'Admin Lab TKJ', image, content, Date.now()],
    });
    res.json({ success: true, id });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

app.put('/api/news/:id', requireRole(['guru', 'admin'], 'Akses ditolak: kelola berita khusus Guru dan Admin.'), upload.single('photo'), async (req, res) => {
  try {
    const db = await getDb();
    const { id } = req.params;
    const { category, title, photoUrl, content, existingImage } = req.body;
    let image = existingImage || '';
    if (req.file) {
      image = resolveUploadedUrl(req.file, '');
    } else if (photoUrl !== undefined) {
      image = photoUrl;
    }

    await db.execute({
      sql: 'UPDATE news SET category = ?, title = ?, image = ?, content = ? WHERE id = ?',
      args: [category, title, image, content, id],
    });
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

app.delete('/api/news/:id', requireRole(['guru', 'admin'], 'Akses ditolak: kelola berita khusus Guru dan Admin.'), async (req, res) => {
  try {
    const db = await getDb();
    await db.execute({ sql: 'DELETE FROM news WHERE id = ?', args: [req.params.id] });
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

app.post('/api/tasks', requireRole(['guru', 'admin'], 'Akses ditolak: kelola tugas khusus Guru dan Admin.'), async (req, res) => {
  try {
    const db = await getDb();
    const { subject, title, targetClass, deadline, description } = req.body;
    const id = 't' + Date.now();
    await db.execute({
      sql: `INSERT INTO tasks (id, subject, title, targetClass, deadline, description, createdAt)
            VALUES (?, ?, ?, ?, ?, ?, ?)`,
      args: [id, subject, title, targetClass, deadline, description, Date.now()],
    });
    res.json({ success: true, id });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

app.post('/api/tasks/bulk', requireRole(['guru', 'admin'], 'Akses ditolak: kelola tugas khusus Guru dan Admin.'), async (req, res) => {
  try {
    const db = await getDb();
    const { tasks: taskList } = req.body;
    if (!Array.isArray(taskList) || taskList.length === 0) {
      return res.status(400).json({ success: false, message: 'Data tugas kosong.' });
    }
    const baseTime = Date.now();
    const statements = taskList.map((t, idx) => ({
      sql: `INSERT INTO tasks (id, subject, title, targetClass, deadline, description, createdAt)
            VALUES (?, ?, ?, ?, ?, ?, ?)`,
      args: [
        `t${baseTime}_${idx}`,
        t.subject,
        t.title,
        t.targetClass || 'Semua Kelas',
        t.deadline,
        t.description || '-',
        baseTime - idx,
      ],
    }));
    await db.batch(statements, 'write');
    res.json({ success: true, count: taskList.length });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

app.delete('/api/tasks/:id', requireRole(['guru', 'admin'], 'Akses ditolak: kelola tugas khusus Guru dan Admin.'), async (req, res) => {
  try {
    const db = await getDb();
    const { id } = req.params;
    await db.batch([
      { sql: 'DELETE FROM submissions WHERE taskId = ?', args: [id] },
      { sql: 'DELETE FROM tasks WHERE id = ?', args: [id] },
    ], 'write');
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

app.post('/api/tasks/:taskId/submit', upload.single('taskFile'), async (req, res) => {
  try {
    const db = await getDb();
    const { taskId } = req.params;
    const { studentId, studentName, studentClass, link, note } = req.body;

    const fileName = req.file ? req.file.originalname : 'Tautan_Online';
    const fileUrl = resolveUploadedUrl(req.file, '');
    const submittedAt =
      new Date().toLocaleString('id-ID', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      }) + ' WIB';

    await db.execute({
      sql: `INSERT INTO submissions (taskId, studentId, studentName, studentClass, fileName, fileUrl, link, note, submittedAt, grade)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, NULL)
            ON CONFLICT(taskId, studentId) DO UPDATE SET
              studentName = excluded.studentName,
              studentClass = excluded.studentClass,
              fileName = excluded.fileName,
              fileUrl = excluded.fileUrl,
              link = excluded.link,
              note = excluded.note,
              submittedAt = excluded.submittedAt,
              grade = NULL`,
      args: [taskId, studentId, studentName, studentClass, fileName, fileUrl, link || '', note || '', submittedAt],
    });
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

app.delete('/api/tasks/:taskId/submit/:studentId', requireRole(['guru', 'admin'], 'Akses ditolak: hapus pengumpulan tugas khusus Guru dan Admin.'), async (req, res) => {
  try {
    const db = await getDb();
    const { taskId, studentId } = req.params;
    await db.execute({
      sql: 'DELETE FROM submissions WHERE taskId = ? AND studentId = ?',
      args: [taskId, studentId],
    });
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

app.put('/api/tasks/:taskId/grade/:studentId', requireRole(['guru', 'admin'], 'Akses ditolak: beri nilai tugas khusus Guru dan Admin.'), async (req, res) => {
  try {
    const db = await getDb();
    const { taskId, studentId } = req.params;
    const { grade } = req.body;
    await db.execute({
      sql: 'UPDATE submissions SET grade = ? WHERE taskId = ? AND studentId = ?',
      args: [grade, taskId, studentId],
    });
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// ==================== ENDPOINT MODUL & PRESENSI ====================
app.post("/api/modules", requireRole(["guru", "admin"], "Akses ditolak: kelola modul khusus Guru dan Admin."), upload.single("moduleFile"), async (req, res) => {
  try {
    const db = await getDb();
    const {
      id,
      title,
      subject,
      targetClass,
      description,
      link,
      authorId,
      authorName,
      createdAt,
    } = req.body;

    const modId = id || `mod-${Date.now()}`;
    const fileName = req.file ? req.file.originalname : (req.body.fileName || "");
    const safeFileName = req.file
      ? (req.file.filename || `${Date.now()}-${req.file.originalname.replace(/[^a-zA-Z0-9._-]/g, "_")}`)
      : "";
    const fileUrl = req.file
      ? `/uploads/${safeFileName}`
      : (req.body.fileUrl || "");
    const dateStr =
      createdAt ||
      new Date().toLocaleDateString("id-ID", {
        day: "2-digit",
        month: "short",
        year: "numeric",
      });

    await db.execute({
      sql: `INSERT INTO modules (id, title, subject, targetClass, description, fileName, fileUrl, link, authorId, authorName, createdAt)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      args: [
        modId,
        title,
        subject,
        targetClass || "Semua Kelas",
        description,
        fileName,
        fileUrl,
        link || "",
        authorId || "",
        authorName || "Guru TKJ",
        dateStr,
      ],
    });

    res.json({ success: true, id: modId, fileName, fileUrl });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

app.delete("/api/modules/:id", requireRole(["guru", "admin"], "Akses ditolak: kelola modul khusus Guru dan Admin."), async (req, res) => {
  try {
    const db = await getDb();
    await db.execute({
      sql: "DELETE FROM modules WHERE id = ?",
      args: [req.params.id],
    });
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

app.get("/api/attendance", async (req, res) => {
  try {
    const db = await getDb();
    const result = await db.execute("SELECT * FROM attendance ORDER BY id DESC");
    res.json({ success: true, attendance: result.rows || [] });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

app.post("/api/attendance", requireRole(["guru", "admin"], "Akses ditolak: fitur presensi khusus Guru dan Admin."), async (req, res) => {
  try {
    const db = await getDb();
    const defaultTimeStr =
      new Date().toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" }) + " WIB";

    const items = Array.isArray(req.body?.records)
      ? req.body.records
      : Array.isArray(req.body)
      ? req.body
      : [req.body];

    if (items.length === 0) {
      return res.status(400).json({ success: false, message: "Data presensi kosong." });
    }

    const insertedIds = [];

    for (let i = 0; i < items.length; i++) {
      const row = items[i] || {};
      const attId = row.id || `att-${Date.now()}-${i}`;
      const timeStr = row.recordedAt || defaultTimeStr;

      await db.execute({
        sql: `INSERT INTO attendance (id, date, subject, status, note, userId, userName, userClass, userRole, recordedAt)
              VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        args: [
          attId,
          row.date || "",
          row.subject || "",
          row.status || "Hadir",
          row.note || "",
          row.userId || "",
          row.userName || "",
          row.userClass || "",
          row.userRole || "siswa",
          timeStr,
        ],
      });

      insertedIds.push(attId);
    }

    res.json({
      success: true,
      id: insertedIds[0],
      ids: insertedIds,
      count: insertedIds.length,
    });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// Sertakan `modules` dan `attendance` di dalam respons `/api/bootstrap`:
// const modRows = await db.execute('SELECT * FROM modules');
// const attRows = await db.execute('SELECT * FROM attendance');
// res.json({ config, news, tasks, modules: modRows.rows, attendance: attRows.rows });






app.get("/api/health", (req, res) => res.status(200).json({ ok: true, service: "pirantireka-api", time: new Date().toISOString() }));
app.get("/", (req, res) => {
  if (EMBEDDED_INDEX_HTML) {
    return res.status(200).type("html").send(EMBEDDED_INDEX_HTML);
  }
  return res.status(404).send("index.html kosong");
});

app.get("/style.css", (req, res) => {
  return res.status(200).type("css").send(EMBEDDED_STYLE_CSS);
});

app.get("/script.js", (req, res) => {
  return res.status(200).type("application/javascript").send(EMBEDDED_SCRIPT_JS);
});

app.get("/logo.jpeg", (req, res) => {
  if (!EMBEDDED_LOGO_JPEG_BASE64) {
    return res.status(404).send("logo.jpeg tidak ada");
  }
  const buf = Buffer.from(EMBEDDED_LOGO_JPEG_BASE64, "base64");
  return res.status(200).type("image/jpeg").send(buf);
});

if (!isVercel) {
  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server PirantiReka berjalan di http://localhost:${PORT}`);
  });
}
export default async function handler(req, res) {
  try {
    return app(req, res);
  } catch (err) {
    console.error("VERCEL_CRASH:", err);
    res.status(500).send("<pre>CRASH:\n" + (err.stack || err.message || String(err)) + "</pre>");
  }
}
