import { NextResponse } from "next/server";
import { getDb } from "../../../lib/db.js";
import { enforceRole } from "../../../lib/auth.js";

export async function GET() {
  try {
    const db = await getDb();
    const res = await db.execute("SELECT * FROM tasks ORDER BY createdAt DESC");
    return NextResponse.json({ success: true, tasks: res.rows });
  } catch (err) {
    return NextResponse.json({ success: false, message: err.message }, { status: 500 });
  }
}

export async function POST(req) {
  const auth = enforceRole(req, ["guru", "admin"], "Akses ditolak: kelola tugas khusus Guru dan Admin.");
  if (!auth.ok) return NextResponse.json(auth.body, { status: auth.status });

  try {
    const body = await req.json().catch(() => null);
    const subject = String(body?.subject || "").trim();
    const title = String(body?.title || "").trim();
    const targetClass = String(body?.targetClass || "").trim();
    const deadline = String(body?.deadline || "").trim();
    const description = String(body?.description || "").trim();

    if (!subject || !title || !targetClass || !deadline) {
      return NextResponse.json({ success: false, message: "Field tugas wajib diisi." }, { status: 400 });
    }

    const id = `TASK-${Date.now()}`;
    const createdAt = Date.now();
    const db = await getDb();
    await db.execute({
      sql: "INSERT INTO tasks (id, subject, title, targetClass, deadline, description, createdAt) VALUES (?, ?, ?, ?, ?, ?, ?)",
      args: [id, subject, title, targetClass, deadline, description, createdAt],
    });

    return NextResponse.json({ success: true, id });
  } catch (err) {
    return NextResponse.json({ success: false, message: err.message }, { status: 500 });
  }
}
