import { NextResponse } from "next/server";
import { getDb } from "../../../lib/db.js";
import { enforceRole } from "../../../lib/auth.js";

export async function GET() {
  try {
    const db = await getDb();
    const result = await db.execute(
      "SELECT id, name, role, info, session FROM users ORDER BY role ASC, session ASC, info ASC, name ASC"
    );
    return NextResponse.json({ success: true, users: result.rows });
  } catch (err) {
    return NextResponse.json({ success: false, message: err.message }, { status: 500 });
  }
}

export async function POST(req) {
  const auth = enforceRole(req, ["admin"], "Akses ditolak: kelola akun khusus Admin.");
  if (!auth.ok) return NextResponse.json(auth.body, { status: auth.status });

  try {
    const body = await req.json().catch(() => null);
    if (!body) {
      return NextResponse.json({ success: false, message: "Payload JSON tidak valid." }, { status: 400 });
    }

    const id = String(body.id || "").trim();
    const name = String(body.name || "").trim();
    const role = String(body.role || "").trim().toLowerCase();
    const info = String(body.info || "").trim();
    const session = String(body.session || "").trim();
    const pin = String(body.pin || "").trim();

    if (!id || !name || !role || !info || !pin) {
      return NextResponse.json({ success: false, message: "Data akun belum lengkap." }, { status: 400 });
    }

    const db = await getDb();
    await db.execute({
      sql: "INSERT INTO users (id, name, role, info, session, pin) VALUES (?, ?, ?, ?, ?, ?)",
      args: [id, name, role, info, session, pin],
    });

    return NextResponse.json({ success: true, message: "Akun berhasil disimpan." });
  } catch (err) {
    return NextResponse.json({ success: false, message: err.message }, { status: 500 });
  }
}
