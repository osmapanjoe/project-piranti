import { NextResponse } from "next/server";
import { getDb } from "../../../lib/db.js";
import { enforceRole } from "../../../lib/auth.js";

export async function GET() {
  try {
    const db = await getDb();
    const res = await db.execute("SELECT * FROM news ORDER BY createdAt DESC");
    return NextResponse.json({ success: true, news: res.rows });
  } catch (err) {
    return NextResponse.json({ success: false, message: err.message }, { status: 500 });
  }
}

export async function POST(req) {
  const auth = enforceRole(req, ["guru", "admin"], "Akses ditolak: kelola berita khusus Guru dan Admin.");
  if (!auth.ok) return NextResponse.json(auth.body, { status: auth.status });

  try {
    const body = await req.json().catch(() => null);
    const title = String(body?.title || "").trim();
    const content = String(body?.content || "").trim();
    if (!title || !content) {
      return NextResponse.json({ success: false, message: "Judul dan isi berita wajib diisi." }, { status: 400 });
    }

    const id = `NEWS-${Date.now()}`;
    const category = String(body?.category || "Informasi").trim();
    const date = String(body?.date || new Date().toISOString().slice(0, 10)).trim();
    const author = String(auth.session.name || body?.author || auth.session.id).trim();
    const image = String(body?.image || "").trim();
    const createdAt = Date.now();

    const db = await getDb();
    await db.execute({
      sql: "INSERT INTO news (id, category, title, date, author, image, content, createdAt) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
      args: [id, category, title, date, author, image, content, createdAt],
    });

    return NextResponse.json({ success: true, id });
  } catch (err) {
    return NextResponse.json({ success: false, message: err.message }, { status: 500 });
  }
}
