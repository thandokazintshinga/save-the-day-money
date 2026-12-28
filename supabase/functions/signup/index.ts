// Creates an account from a name, an email or phone number, and a password.
// Emails and numbers are NOT verified yet; add verification before a public launch.
const SITE = "https://thandokazintshinga.github.io";
const cors = { "Access-Control-Allow-Origin": SITE, "Access-Control-Allow-Headers": "content-type, authorization, apikey", "Access-Control-Allow-Methods": "POST, OPTIONS" };
const send = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });
const URL_ = Deno.env.get("SUPABASE_URL")!, KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const admin = { apikey: KEY, Authorization: `Bearer ${KEY}`, "Content-Type": "application/json" };

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST" || req.headers.get("origin") !== SITE) return send({ error: "no" }, 403);
  let body: any;
  try { body = JSON.parse((await req.text()).slice(0, 2000)); } catch { return send({ error: "bad request" }, 400); }
  const name = String(body.name ?? "").trim().slice(0, 30), password = String(body.password ?? "");
  let id = String(body.id ?? "").trim().toLowerCase(), phone = "";
  if (!id.includes("@")) {
    let n = id.replace(/[\s()+-]/g, "");
    if (!/^\d{9,15}$/.test(n)) return send({ error: "bad id" }, 400);
    if (n[0] === "0") n = "27" + n.slice(1);
    phone = n; id = `${n}@phone.moneysorted.app`;
  } else if (!/^[^@\s]+@[^@\s]+\.[a-z]{2,}$/.test(id) || id.endsWith("@phone.moneysorted.app")) return send({ error: "bad id" }, 400);
  if (!name || password.length < 8 || password.length > 72) return send({ error: "bad request" }, 400);
  const ip = (req.headers.get("x-forwarded-for") ?? "").split(",")[0].trim();
  const hash = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(ip + new Date().toISOString().slice(0, 10)));
  const who = [...new Uint8Array(hash)].slice(0, 16).map((b) => b.toString(16).padStart(2, "0")).join("");
  const ok = await fetch(`${URL_}/rest/v1/rpc/sign_take`, { method: "POST", headers: admin, body: JSON.stringify({ p_who: who, p_max: 15, p_all: 300 }) });
  if (!(ok.ok && (await ok.json()) === true)) return send({ error: "limit" }, 429);
  const r = await fetch(`${URL_}/auth/v1/admin/users`, {
    method: "POST", headers: admin,
    body: JSON.stringify({ email: id, password, email_confirm: true, user_metadata: { full_name: name, phone: phone || undefined, updates: body.news === true, signed_up_with: phone ? "phone" : "email" } }),
  });
  if (r.ok) return send({ ok: true });
  const why = await r.text();
  if (r.status === 422 && /exist|registered/i.test(why)) return send({ error: "exists" }, 409);
  console.error("signup", r.status, why.slice(0, 200));
  return send({ error: "not created" }, 502);
});
