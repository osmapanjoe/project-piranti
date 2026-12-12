import { createClient } from "@libsql/client";

let _db = null;
let _initDone = false;

export async function getDb() {
  if (!_db) {
    const rawUrl = process.env.TURSO_DATABASE_URL?.trim();
    const dbToken = process.env.TURSO_AUTH_TOKEN?.trim();

    if (!rawUrl && process.env.NODE_ENV === "production") {
      throw new Error("TURSO_DATABASE_URL belum diatur di environment production.");
    }

    const dbUrl = rawUrl || "file:pirantireka.db";
    _db = createClient({
      url: dbUrl,
      ...(dbToken ? { authToken: dbToken } : {}),
    });
  }

  if (!_initDone) {
    await _db.batch(
      [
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
        )`,
      ],
      "write"
    );

    const userRes = await _db.execute("SELECT COUNT(*) as count FROM users");
    if (Number(userRes.rows[0]?.count || 0) === 0) {
      await _db.batch(
        [
          {
            sql: "INSERT INTO users (id, name, role, info, session, pin) VALUES (?, ?, ?, ?, ?, ?)",
            args: ["ADM-TKJ", "Admin Lab TKJ", "admin", "Administrator", "", "hilally11"],
          },
          {
            sql: "INSERT INTO users (id, name, role, info, session, pin) VALUES (?, ?, ?, ?, ?, ?)",
            args: ["1988041201", "Guru Produktif TKJ", "guru", "Guru Administrasi Sistem Jaringan", "", "1234"],
          },
        ],
        "write"
      );
    }

    _initDone = true;
  }

  return _db;
}
