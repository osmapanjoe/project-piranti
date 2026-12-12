import { NextResponse } from "next/server";
import { getDb } from "../../../../lib/db.js";
import { enforceRole } from "../../../../lib/auth.js";

export async function DELETE(req, context) {
  const auth = enforceRole(req, ["admin"], "Akses ditolak: hapus akun khusus Admin.");
  if (!auth.ok) return NextResponse.json(auth.body, { status: auth.status });

  try {
    const { id } = await context.params;
    const cleanId = String(id || "").trim();
    if (!cleanId) {
      return NextResponse.json({ success: false, message: "ID pengguna tidak valid." }, { status: 400 });
    }
    if (cleanId === "ADM-TKJ") {
      return NextResponse.json({ success: false, message: "Akun Admin utama tidak boleh dihapus." }, { status: 400 });
    }

    const db = await getDb();
    await db.execute({ sql: "DELETE FROM users WHERE id = ?", args: [cleanId] });
    return NextResponse.json({ success: true, message: "Akun dihapus." });
  } catch (err) {
    return NextResponse.json({ success: false, message: err.message }, { status: 500 });
  }
}
