require('dotenv').config();
const express = require('express');
const cors = require('cors');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
let _createClient = null;

const app = express();
const PORT = process.env.PORT || 3000;
const isVercel = !!process.env.VERCEL;

// Gunakan /tmp/uploads di Vercel (karena filesystem utama read-only)
const uploadDir = isVercel
  ? path.join('/tmp', 'uploads')
  : path.join(__dirname, 'public', 'uploads');

if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

// Middleware
app.use(cors());
app.use(express.json({ limit: '15mb' }));
app.use(express.static(path.join(__dirname, 'public')));
if (isVercel) {
  app.use('/uploads', express.static(uploadDir));
}

// Konfigurasi Multer (MemoryStorage di Vercel agar file tetap aman tanpa disk permanen)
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

// ==================== KONEKSI DATABASE TURSO ====================
let db = null;
async function getDb() {
  if (db) return db;
  if (!_createClient) {
    const mod = await import("@libsql/client");
    _createClient = mod.createClient;
  }
  db = _createClient({
    url: process.env.TURSO_DATABASE_URL || "file:pirantireka.db",
    authToken: process.env.TURSO_AUTH_TOKEN,
  });
  return db;
}

let initPromise = null;

async function ensureInit() {
  const db = await getDb();
  const db = await getDb();
  if (initPromise) return initPromise;
  initPromise = (async () => {
    await db.batch([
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
    ], 'write');

    // Seed Akun Bawaan
    const userRes = await db.execute('SELECT COUNT(*) as count FROM users');
    if (Number(userRes.rows[0].count) === 0) {
      await db.batch([
        {
          sql: 'INSERT INTO users (id, name, role, info, session, pin) VALUES (?, ?, ?, ?, ?, ?)',
          args: ['ADM-TKJ', 'Admin Lab TKJ', 'admin', 'Administrator', '', 'hilally11'],
        },
        {
          sql: 'INSERT INTO users (id, name, role, info, session, pin) VALUES (?, ?, ?, ?, ?, ?)',
          args: ['1988041201', 'Guru Produktif TKJ', 'guru', 'Guru Administrasi Sistem Jaringan', '', '1234'],
        },
        {
          sql: 'INSERT INTO users (id, name, role, info, session, pin) VALUES (?, ?, ?, ?, ?, ?)',
          args: ['20261210', 'Faiz Ied Al Hilally', 'siswa', 'XII-1', 'Kelas 12 Sesi 1', '1234'],
        },
      ], 'write');
    }

    // Seed Konfigurasi Bawaan
    const cfgRes = await db.execute('SELECT COUNT(*) as count FROM config');
    if (Number(cfgRes.rows[0].count) === 0) {
      await db.execute({
        sql: `INSERT INTO config (id, portalName, schoolName, contactEmail, announcement)
              VALUES (1, ?, ?, ?, ?)`,
        args: [
          'PirantiReka',
          'Teknik Komputer & Jaringan — MAN 8 Jombang',
          'faizhilal86@gmail.com',
          'Portal Praktikum & Pengumpulan Tugas Teknik Komputer dan Jaringan MAN 8 Jombang.',
        ],
      });
    }

    // Seed Berita Bawaan
    const newsRes = await db.execute('SELECT COUNT(*) as count FROM news');
    if (Number(newsRes.rows[0].count) === 0) {
      await db.batch([
        {
          sql: `INSERT INTO news (id, category, title, date, author, image, content, createdAt)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
          args: [
            'n1',
            'Info Server',
            'Migrasi Server Praktikum TKJ ke Lingkungan Cloud & Ubuntu Server',
            '29 Nov 2026',
            'Admin Lab TKJ',
            'https://images.unsplash.com/photo-1558494949-ef010cbdcc31?auto=format&fit=crop&w=800&q=80',
            'Seluruh praktikum administrasi sistem jaringan dan pengumpulan tugas berbasis web kini berjalan terpusat dan terintegrasi cloud untuk Lab TKJ MAN 8 Jombang.',
            Date.now(),
          ],
        },
        {
          sql: `INSERT INTO news (id, category, title, date, author, image, content, createdAt)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
          args: [
            'n2',
            'Praktikum Lab',
            'Jadwal Pemakaian Lab Jaringan & Pemeliharaan Perangkat Router',
            '27 Nov 2026',
            'Admin Lab TKJ',
            'https://images.unsplash.com/photo-1544197150-b99a580bb7a8?auto=format&fit=crop&w=800&q=80',
            'Diberitahukan kepada seluruh siswa kelas X, XI, dan XII bahwa pemeliharaan perangkat MikroTik dan switch manageable dilaksanakan pada hari Sabtu pukul 08.00 WIB.',
            Date.now() - 1000,
          ],
        },
      ], 'write');
    }

    // Seed Tugas Bawaan
    const taskRes = await db.execute('SELECT COUNT(*) as count FROM tasks');
    if (Number(taskRes.rows[0].count) === 0) {
      await db.batch([
        {
          sql: `INSERT INTO tasks (id, subject, title, targetClass, deadline, description, createdAt)
                VALUES (?, ?, ?, ?, ?, ?, ?)`,
          args: [
            't1',
            'Administrasi Infrastruktur Jaringan',
            'Konfigurasi VLAN & Inter-VLAN Routing',
            'Semua Kelas',
            'Besok, 23:59 WIB',
            'Kumpulkan file topologi Packet Tracer (.pkt) beserta laporan langkah konfigurasi VLAN dalam format PDF.',
            Date.now(),
          ],
        },
        {
          sql: `INSERT INTO tasks (id, subject, title, targetClass, deadline, description, createdAt)
                VALUES (?, ?, ?, ?, ?, ?, ?)`,
          args: [
            't2',
            'Administrasi Sistem Jaringan',
            'Instalasi Web Server & MySQL di Ubuntu Server',
            'XII-1',
            'Jumat, 17:00 WIB',
            'Unggah dokumentasi pengujian layanan Nginx/Apache dan database MySQL pada server lokal.',
            Date.now() - 1000,
          ],
        },
      ], 'write');
    }
  })().catch((err) => {
    initPromise = null;
    throw err;
  });
  return initPromise;
}

// Middleware pastikan tabel Turso siap sebelum endpoint /api dijalankan
app.use('/api', async (req, res, next) => {
  try {
    await ensureInit();
    next();
  } catch (err) {
    console.error('Database Init Error:', err);
    res.status(500).json({ success: false, message: 'Gagal terhubung ke database Turso: ' + err.message });
  }
});

// Helper konversi upload file agar aman di Vercel
function resolveUploadedUrl(file, fallbackUrl = '') {
  if (!file) return fallbackUrl;
  if (isVercel && file.buffer) {
    return `data:${file.mimetype};base64,${file.buffer.toString('base64')}`;
  }
  return `/uploads/${file.filename}`;
}

// ==================== ENDPOINT API ====================

// Validasi Login
app.post('/api/login', async (req, res) => {
  try {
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

// Ambil Daftar Semua User (Admin)
app.get('/api/users', async (req, res) => {
  try {
    const result = await db.execute(
      'SELECT id, name, role, info, session, pin FROM users ORDER BY role ASC, session ASC, info ASC, name ASC'
    );
    res.json({ users: result.rows });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// Tambah Satu User Baru (Admin)
app.post('/api/users', async (req, res) => {
  try {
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

// Import Massal User dari Copy-Paste Excel/CSV (Admin)
app.post('/api/users/bulk', async (req, res) => {
  try {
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

// Hapus User (Admin)
app.delete('/api/users/:id', async (req, res) => {
  try {
    if (req.params.id === 'ADM-TKJ') {
      return res.status(400).json({ success: false, message: 'Akun Admin utama tidak boleh dihapus.' });
    }
    await db.execute({ sql: 'DELETE FROM users WHERE id = ?', args: [req.params.id] });
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// Ambil seluruh state awal (config, berita, tugas + pengumpulan)
app.get('/api/bootstrap', async (req, res) => {
  try {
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

// Update Konfigurasi Web (Admin)
app.put('/api/config', async (req, res) => {
  try {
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

// Tambah Berita Baru + Upload Foto (Admin)
app.post('/api/news', upload.single('photo'), async (req, res) => {
  try {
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

// Edit Berita (Admin)
app.put('/api/news/:id', upload.single('photo'), async (req, res) => {
  try {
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

// Hapus Berita (Admin)
app.delete('/api/news/:id', async (req, res) => {
  try {
    await db.execute({ sql: 'DELETE FROM news WHERE id = ?', args: [req.params.id] });
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// Buat Tugas Baru (Guru)
app.post('/api/tasks', async (req, res) => {
  try {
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

// Import Massal Tugas dari Copy-Paste Excel/CSV (Guru)
app.post('/api/tasks/bulk', async (req, res) => {
  try {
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

// Hapus Tugas & Pengumpulannya (Guru)
app.delete('/api/tasks/:id', async (req, res) => {
  try {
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

// Siswa Mengumpulkan Tugas + Upload File
app.post('/api/tasks/:taskId/submit', upload.single('taskFile'), async (req, res) => {
  try {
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

// Siswa Membatalkan Pengumpulan
app.delete('/api/tasks/:taskId/submit/:studentId', async (req, res) => {
  try {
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

// Guru Memberikan Nilai
app.put('/api/tasks/:taskId/grade/:studentId', async (req, res) => {
  try {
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

if (!isVercel) {
  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server PirantiReka berjalan di http://localhost:${PORT}`);
  });
}

module.exports = app;
