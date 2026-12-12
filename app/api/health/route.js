import { NextResponse } from "next/server";

export async function GET() {
  return NextResponse.json({
    ok: true,
    service: "pirantireka-next",
    hasTursoUrl: Boolean(process.env.TURSO_DATABASE_URL?.trim()),
    hasTursoToken: Boolean(process.env.TURSO_AUTH_TOKEN?.trim()),
    hasAuthSecret: Boolean(process.env.AUTH_SECRET?.trim()),
  });
}
