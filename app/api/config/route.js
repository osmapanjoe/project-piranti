import { NextResponse } from "next/server";
import { getDb } from "../../../lib/db.js";
import { enforceRole } from "../../../lib/auth.js";

export async function GET() {
  try {
    const db = await getDb();
    const res = await db.execute("SELECT * FROM config WHERE id = 1");
    return NextResponse.json({ success: true, config: res.rows[0] || null });
  } catch (err) {
    return NextResponse.json({ success: false, message: err.message }, { status: 500 });
  }
}

export async function PUT(req) {
  const auth = enforceRole(req, ["admin"], "Akses ditolak: ubah konfigurasi khusus Admin.");
  if (!auth.ok) return NextResponse.json(auth.body, { status: auth.status });

  try {
    const body = await req.json().catch(() => null);
    if (!body) {
      return NextResponse.json({ success: false, message: "Payload JSON tidak valid." }, { status: 400 });
    }

    const portalName = String(body.portalName || "Portal TKJ MAN 8 Jombang").trim();
    const schoolName = String(body.schoolName || "MAN 8 Jombang").trim();
    const contactEmail = String(body.contactEmail || "").trim();
    const announcement = String(body.announcement || "").trim();

    const db = await getDb();
    await db.execute({
      sql: `INSERT INTO config (id, portalName, schoolName, contactEmail, announcement)
            VALUES (1, ?, ?, ?, ?)
            ON CONFLICT(id) DO UPDATE SET
              portalName = excluded.portalName,
              schoolName = excluded.schoolName,
              contactEmail = excluded.contactEmail,
              announcement = excluded.announcement`,
      args: [portalName, schoolName, contactEmail, announcement],
    });

    return NextResponse.json({ success: true, message: "Konfigurasi diperbarui." });
  } catch (err) {
    return NextResponse.json({ success: false, message: err.message }, { status: 500 });
  }
}
