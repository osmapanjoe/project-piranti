import { NextResponse } from "next/server";
import { getDb } from "../../../lib/db.js";
import { signToken } from "../../../lib/auth.js";

export async function POST(req) {
  try {
    const body = await req.json().catch(() => null);
    if (!body) {
      return NextResponse.json({ success: false, message: "Payload JSON tidak valid." }, { status: 400 });
    }

    const id = String(body.id || "").trim();
    const role = String(body.role || "").trim().toLowerCase();
    const pin = String(body.pin || "").trim();

    if (!id || !role || !pin) {
      return NextResponse.json({ success: false, message: "ID, role, dan PIN wajib diisi." }, { status: 400 });
    }

    const db = await getDb();
    const result = await db.execute({
      sql: "SELECT id, name, role, info, session FROM users WHERE id = ? AND role = ? AND pin = ?",
      args: [id, role, pin],
    });

    const user = result.rows[0];
    if (!user) {
      return NextResponse.json(
        { success: false, message: "NIS/NIP atau PIN salah, atau akun belum terdaftar." },
        { status: 401 }
      );
    }

    const token = signToken({ id: user.id, role: user.role, name: user.name });
    return NextResponse.json({ success: true, user, token });
  } catch (err) {
    return NextResponse.json({ success: false, message: err.message }, { status: 500 });
  }
}
