const express = require('express');
const cors = require('cors');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const Database = require('better-sqlite3');

const app = express();
const PORT = process.env.PORT || 3000;

// Pastikan folder uploads tersedia
const uploadDir = path.join(__dirname, 'public', 'uploads');
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

// Middleware
app.use(cors());
app.use(express.json({ limit: '15mb' }));
app.use(express.static(path.join(__dirname, 'public')));

// Konfigurasi Multer untuk upload file tugas & foto berita
const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, uploadDir),
  filename: (req, file, cb) => {
    const safeName = file.originalname.replace(/[^a-zA-Z0-9._-]/g, '_');
    cb(null, `${Date.now()}-${safeName}`);
  },
});
const upload = multer({ storage, limits: { fileSize: 25 * 1024 * 1024 } });

// ==================== INISIALISASI DATABASE SQLITE ====================
const db = new Database(path.join(__dirname, 'pirantireka.db'));
db.pragma('journal_mode = WAL');

db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    role TEXT NOT NULL,
    info TEXT NOT NULL,
    session TEXT DEFAULT "",
    pin TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS config (
    id INTEGER PRIMARY KEY CHECK (id = 1),
    portalName TEXT NOT NULL,
    schoolName TEXT NOT NULL,
    contactEmail TEXT NOT NULL,
    announcement TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS news (
    id TEXT PRIMARY KEY,
    category TEXT NOT NULL,
    title TEXT NOT NULL,
    date TEXT NOT NULL,
    author TEXT NOT NULL,
    image TEXT,
    content TEXT NOT NULL,
    createdAt INTEGER NOT NULL
  );

  CREATE TABLE IF NOT EXISTS tasks (
    id TEXT PRIMARY KEY,
    subject TEXT NOT NULL,
    title TEXT NOT NULL,
    targetClass TEXT NOT NULL,
    deadline TEXT NOT NULL,
    description TEXT NOT NULL,
    createdAt INTEGER NOT NULL
  );

  CREATE TABLE IF NOT EXISTS submissions (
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
  );
`);

// Seed Data Awal jika database masih kosong
const seedDefaultData = () => {
  // === PENGATURAN AKUN ADMIN & BAWAAN ===
  const userCount = db.prepare('SELECT COUNT(*) as count FROM users').get().count;
  if (userCount === 0) {
    const insertUser = db.prepare(`
      INSERT INTO users (id, name, role, info, pin) VALUES (?, ?, ?, ?, ?)
    `);
    insertUser.run('ADM-TKJ', 'Admin Lab TKJ', 'admin', 'Administrator', 'hilally11');
    insertUser.run('1988041201', 'Guru Produktif TKJ', 'guru', 'Guru Administrasi Sistem Jaringan', '1234');
    db.prepare(`INSERT INTO users (id, name, role, info, session, pin) VALUES (?, ?, ?, ?, ?, ?)`).run('20261210', 'Faiz Ied Al Hilally', 'siswa', 'XII-1', 'Kelas 12 Sesi 1', '1234');
  }

  const cfgCount = db.prepare('SELECT COUNT(*) as count FROM config').get().count;
  if (cfgCount === 0) {
    db.prepare(`
      INSERT INTO config (id, portalName, schoolName, contactEmail, announcement)
      VALUES (1, ?, ?, ?, ?)
    `).run(
      'PirantiReka',
      'Teknik Komputer & Jaringan — MAN 8 Jombang',
      'faizhilal86@gmail.com',
      'Portal Praktikum & Pengumpulan Tugas Teknik Komputer dan Jaringan MAN 8 Jombang.'
    );
  }

  const newsCount = db.prepare('SELECT COUNT(*) as count FROM news').get().count;
  if (newsCount === 0) {
    const insertNews = db.prepare(`
      INSERT INTO news (id, category, title, date, author, image, content, createdAt)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `);
    insertNews.run(
      'n1',
      'Info Server',
      'Migrasi Server Praktikum TKJ ke Lingkungan Ubuntu Server Lokal',
      '29 Nov 2026',
      'Admin Lab TKJ',
      'https://images.unsplash.com/photo-1558494949-ef010cbdcc31?auto=format&fit=crop&w=800&q=80',
      'Seluruh praktikum administrasi sistem jaringan dan pengumpulan tugas berbasis web kini berjalan terpusat di server Lab TKJ MAN 8 Jombang.',
      Date.now()
    );
    insertNews.run(
      'n2',
      'Praktikum Lab',
      'Jadwal Pemakaian Lab Jaringan & Pemeliharaan Perangkat Router',
      '27 Nov 2026',
      'Admin Lab TKJ',
      'https://images.unsplash.com/photo-1544197150-b99a580bb7a8?auto=format&fit=crop&w=800&q=80',
      'Diberitahukan kepada seluruh siswa kelas X, XI, dan XII bahwa pemeliharaan perangkat MikroTik dan switch manageable dilaksanakan pada hari Sabtu pukul 08.00 WIB.',
      Date.now() - 1000
    );
  }

  const taskCount = db.prepare('SELECT COUNT(*) as count FROM tasks').get().count;
  if (taskCount === 0) {
    const insertTask = db.prepare(`
      INSERT INTO tasks (id, subject, title, targetClass, deadline, description, createdAt)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `);
    insertTask.run(
      't1',
      'Administrasi Infrastruktur Jaringan',
      'Konfigurasi VLAN & Inter-VLAN Routing',
      'Semua Kelas',
      'Besok, 23:59 WIB',
      'Kumpulkan file topologi Packet Tracer (.pkt) beserta laporan langkah konfigurasi VLAN dalam format PDF.',
      Date.now()
    );
    insertTask.run(
      't2',
      'Administrasi Sistem Jaringan',
      'Instalasi Web Server & MySQL di Ubuntu Server',
      'XII-1',
      'Jumat, 17:00 WIB',
      'Unggah dokumentasi pengujian layanan Nginx/Apache dan database MySQL pada server lokal.',
      Date.now() - 1000
    );
  }
};
seedDefaultData();

// ==================== ENDPOINT API ====================

// Validasi Login
app.post('/api/login', (req, res) => {
  const { id, role, pin } = req.body;
  const user = db.prepare('SELECT id, name, role, info, session FROM users WHERE id = ? AND role = ? AND pin = ?').get(id, role, pin);
  if (!user) {
    return res.status(401).json({ success: false, message: 'NIS/NIP atau PIN salah, atau akun belum terdaftar!' });
  }
  res.json({ success: true, user });
});

// Ambil Daftar Semua User (Admin)
app.get('/api/users', (req, res) => {
  const users = db.prepare('SELECT id, name, role, info, session, pin FROM users ORDER BY role ASC, session ASC, info ASC, name ASC').all();
  res.json({ users });
});

// Tambah Satu User Baru (Admin)
app.post('/api/users', (req, res) => {
  const { id, name, role, info, session, pin } = req.body;
  if (!id || !name || !role || !info || !pin) {
    return res.status(400).json({ success: false, message: 'Semua kolom wajib diisi!' });
  }
  db.prepare(`
    INSERT INTO users (id, name, role, info, session, pin)
    VALUES (?, ?, ?, ?, ?, ?)
    ON CONFLICT(id) DO UPDATE SET
      name = excluded.name,
      role = excluded.role,
      info = excluded.info,
      session = excluded.session,
      pin = excluded.pin
  `).run(id.trim(), name.trim(), role, info.trim(), (session || '').trim(), pin.trim());

  res.json({ success: true });
});

// Import Massal User dari Copy-Paste Excel/CSV (Admin)
app.post('/api/users/bulk', (req, res) => {
  const { users } = req.body;
  if (!Array.isArray(users) || users.length === 0) {
    return res.status(400).json({ success: false, message: 'Data kosong.' });
  }

  const insertStmt = db.prepare(`
    INSERT INTO users (id, name, role, info, session, pin)
    VALUES (?, ?, ?, ?, ?, ?)
    ON CONFLICT(id) DO UPDATE SET
      name = excluded.name,
      role = excluded.role,
      info = excluded.info,
      session = excluded.session,
      pin = excluded.pin
  `);

  const insertMany = db.transaction((list) => {
    for (const u of list) {
      insertStmt.run(u.id, u.name, u.role, u.info, u.session || '', u.pin);
    }
  });

  insertMany(users);
  res.json({ success: true, count: users.length });
});

// Hapus User (Admin)
app.delete('/api/users/:id', (req, res) => {
  if (req.params.id === 'ADM-TKJ') {
    return res.status(400).json({ success: false, message: 'Akun Admin utama tidak boleh dihapus.' });
  }
  db.prepare('DELETE FROM users WHERE id = ?').run(req.params.id);
  res.json({ success: true });
});

// Ambil seluruh state awal (config, berita, tugas + pengumpulan)
app.get('/api/bootstrap', (req, res) => {
  const config = db.prepare('SELECT * FROM config WHERE id = 1').get();
  const news = db.prepare('SELECT * FROM news ORDER BY createdAt DESC').all();
  const rawTasks = db.prepare('SELECT * FROM tasks ORDER BY createdAt DESC').all();
  const allSubs = db.prepare('SELECT * FROM submissions ORDER BY id DESC').all();

  const tasks = rawTasks.map((t) => ({
    ...t,
    submissions: allSubs.filter((s) => s.taskId === t.id),
  }));

  res.json({ config, news, tasks });
});

// Update Konfigurasi Web (Admin)
app.put('/api/config', (req, res) => {
  const { portalName, schoolName, contactEmail, announcement } = req.body;
  db.prepare(`
    UPDATE config SET portalName = ?, schoolName = ?, contactEmail = ?, announcement = ? WHERE id = 1
  `).run(portalName, schoolName, contactEmail, announcement);
  res.json({ success: true });
});

// Tambah Berita Baru + Upload Foto (Admin)
app.post('/api/news', upload.single('photo'), (req, res) => {
  const { category, title, author, photoUrl, content } = req.body;
  const image = req.file ? `/uploads/${req.file.filename}` : (photoUrl || '');
  const id = 'n' + Date.now();
  const date = new Date().toLocaleDateString('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });

  db.prepare(`
    INSERT INTO news (id, category, title, date, author, image, content, createdAt)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `).run(id, category, title, date, author || 'Admin Lab TKJ', image, content, Date.now());

  res.json({ success: true, id });
});

// Edit Berita (Admin)
app.put('/api/news/:id', upload.single('photo'), (req, res) => {
  const { id } = req.params;
  const { category, title, photoUrl, content, existingImage } = req.body;
  let image = existingImage || '';
  if (req.file) {
    image = `/uploads/${req.file.filename}`;
  } else if (photoUrl !== undefined) {
    image = photoUrl;
  }

  db.prepare(`
    UPDATE news SET category = ?, title = ?, image = ?, content = ? WHERE id = ?
  `).run(category, title, image, content, id);

  res.json({ success: true });
});

// Hapus Berita (Admin)
app.delete('/api/news/:id', (req, res) => {
  db.prepare('DELETE FROM news WHERE id = ?').run(req.params.id);
  res.json({ success: true });
});

// Buat Tugas Baru (Guru)
app.post('/api/tasks', (req, res) => {
  const { subject, title, targetClass, deadline, description } = req.body;
  const id = 't' + Date.now();
  db.prepare(`
    INSERT INTO tasks (id, subject, title, targetClass, deadline, description, createdAt)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `).run(id, subject, title, targetClass, deadline, description, Date.now());

  res.json({ success: true, id });
});

// Import Massal Tugas dari Copy-Paste Excel/CSV (Guru)
app.post('/api/tasks/bulk', (req, res) => {
  const { tasks: taskList } = req.body;
  if (!Array.isArray(taskList) || taskList.length === 0) {
    return res.status(400).json({ success: false, message: 'Data tugas kosong.' });
  }

  const insertStmt = db.prepare(`
    INSERT INTO tasks (id, subject, title, targetClass, deadline, description, createdAt)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `);

  const baseTime = Date.now();
  const insertMany = db.transaction((list) => {
    list.forEach((t, idx) => {
      insertStmt.run(
        `t${baseTime}_${idx}`,
        t.subject,
        t.title,
        t.targetClass || 'Semua Kelas',
        t.deadline,
        t.description || '-',
        baseTime - idx
      );
    });
  });

  insertMany(taskList);
  res.json({ success: true, count: taskList.length });
});

// Hapus Tugas & Pengumpulannya (Guru)
app.delete('/api/tasks/:id', (req, res) => {
  const { id } = req.params;
  db.prepare('DELETE FROM submissions WHERE taskId = ?').run(id);
  db.prepare('DELETE FROM tasks WHERE id = ?').run(id);
  res.json({ success: true });
});

// Siswa Mengumpulkan Tugas + Upload File
app.post('/api/tasks/:taskId/submit', upload.single('taskFile'), (req, res) => {
  const { taskId } = req.params;
  const { studentId, studentName, studentClass, link, note } = req.body;

  const fileName = req.file ? req.file.originalname : 'Tautan_Online';
  const fileUrl = req.file ? `/uploads/${req.file.filename}` : '';
  const submittedAt =
    new Date().toLocaleString('id-ID', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }) + ' WIB';

  db.prepare(`
    INSERT INTO submissions (taskId, studentId, studentName, studentClass, fileName, fileUrl, link, note, submittedAt, grade)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, NULL)
    ON CONFLICT(taskId, studentId) DO UPDATE SET
      studentName = excluded.studentName,
      studentClass = excluded.studentClass,
      fileName = excluded.fileName,
      fileUrl = excluded.fileUrl,
      link = excluded.link,
      note = excluded.note,
      submittedAt = excluded.submittedAt,
      grade = NULL
  `).run(taskId, studentId, studentName, studentClass, fileName, fileUrl, link || '', note || '', submittedAt);

  res.json({ success: true });
});

// Siswa Membatalkan Pengumpulan
app.delete('/api/tasks/:taskId/submit/:studentId', (req, res) => {
  const { taskId, studentId } = req.params;
  db.prepare('DELETE FROM submissions WHERE taskId = ? AND studentId = ?').run(taskId, studentId);
  res.json({ success: true });
});

// Guru Memberikan Nilai
app.put('/api/tasks/:taskId/grade/:studentId', (req, res) => {
  const { taskId, studentId } = req.params;
  const { grade } = req.body;
  db.prepare('UPDATE submissions SET grade = ? WHERE taskId = ? AND studentId = ?').run(grade, taskId, studentId);
  res.json({ success: true });
});

app.listen(PORT, '0.0.0.0', () => {
  console.log(`Server PirantiReka berjalan di http://localhost:${PORT}`);
});
