import crypto from "crypto";

const RUNTIME_SECRET = crypto.randomBytes(32).toString("hex");

function getSecret() {
  return process.env.AUTH_SECRET || RUNTIME_SECRET;
}

export function signToken(payload, ttlSeconds = 60 * 60 * 12) {
  const exp = Math.floor(Date.now() / 1000) + ttlSeconds;
  const body = Buffer.from(JSON.stringify({ ...payload, exp })).toString("base64url");
  const sig = crypto
    .createHmac("sha256", getSecret())
    .update(body)
    .digest("base64url");
  return `${body}.${sig}`;
}

export function verifyToken(token) {
  if (!token || typeof token !== "string") return null;
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [body, sig] = parts;

  const expected = crypto
    .createHmac("sha256", getSecret())
    .update(body)
    .digest("base64url");

  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;

  try {
    const data = JSON.parse(Buffer.from(body, "base64url").toString("utf8"));
    if (!data || typeof data.exp !== "number") return null;
    if (data.exp < Math.floor(Date.now() / 1000)) return null;
    return data;
  } catch {
    return null;
  }
}

export function getSessionUser(req) {
  const auth = req.headers.get("authorization") || "";
  if (!auth.toLowerCase().startsWith("bearer ")) return null;
  const rawToken = auth.slice(7).trim();
  return verifyToken(rawToken);
}

export function enforceRole(req, allowedRoles, message = "Akses ditolak.") {
  const session = getSessionUser(req);
  if (!session) {
    return {
      ok: false,
      status: 401,
      body: { success: false, message: "Autentikasi diperlukan (token tidak ada atau tidak valid)." },
    };
  }
  const role = String(session.role || "").toLowerCase();
  const allowed = new Set(allowedRoles.map((r) => String(r).toLowerCase()));
  if (!allowed.has(role)) {
    return {
      ok: false,
      status: 403,
      body: { success: false, message },
    };
  }
  return { ok: true, session };
}
