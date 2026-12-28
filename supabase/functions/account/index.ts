// Lets a signed-in person delete their own account, and only their own.
const SITE = "https://thandokazintshinga.github.io";
const cors = { "Access-Control-Allow-Origin": SITE, "Access-Control-Allow-Headers": "content-type, authorization, apikey", "Access-Control-Allow-Methods": "POST, OPTIONS" };
const send = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });
const URL_ = Deno.env.get("SUPABASE_URL")!, KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST" || req.headers.get("origin") !== SITE) return send({ error: "no" }, 403);
  const me = await fetch(`${URL_}/auth/v1/user`, { headers: { apikey: KEY, Authorization: req.headers.get("authorization") ?? "" } });
  if (!me.ok) return send({ error: "sign in first" }, 401);
  const { id } = await me.json();
  if (!id) return send({ error: "sign in first" }, 401);
  const r = await fetch(`${URL_}/auth/v1/admin/users/${id}`, { method: "DELETE", headers: { apikey: KEY, Authorization: `Bearer ${KEY}` } });
  return r.ok ? send({ ok: true }) : send({ error: "not deleted" }, 502);
});
