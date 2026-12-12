import { NextResponse } from "next/server";
import { enforceRole } from "../../../lib/auth.js";

export async function POST(req) {
  const auth = enforceRole(req, ["guru", "admin"], "Akses ditolak: fitur presensi khusus Guru dan Admin.");
  if (!auth.ok) return NextResponse.json(auth.body, { status: auth.status });

  const body = await req.json().catch(() => null);
  const records = Array.isArray(body?.records) ? body.records : null;
  if (!records) {
    return NextResponse.json({ success: false, message: "Format records tidak valid." }, { status: 400 });
  }

  return NextResponse.json({
    success: true,
    actor: { id: auth.session.id, role: auth.session.role },
    count: records.length,
  });
}
