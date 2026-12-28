// Dawn's ears. Turns a short recording into words; the Groq key is a Supabase secret. Nothing is stored.
const SITE = "https://thandokazintshinga.github.io";
const cors = { "Access-Control-Allow-Origin": SITE, "Access-Control-Allow-Headers": "content-type, authorization, apikey", "Access-Control-Allow-Methods": "GET, POST, OPTIONS" };
const send = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });
const URL_ = Deno.env.get("SUPABASE_URL")!, KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

async function allowed(req: Request) {
  const ip = (req.headers.get("x-forwarded-for") ?? "").split(",")[0].trim();
  const hash = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(ip + new Date().toISOString().slice(0, 10)));
  const who = [...new Uint8Array(hash)].slice(0, 16).map((b) => b.toString(16).padStart(2, "0")).join("");
  const r = await fetch(`${URL_}/rest/v1/rpc/ear_take`, { method: "POST", headers: { apikey: KEY, Authorization: `Bearer ${KEY}`, "Content-Type": "application/json" }, body: JSON.stringify({ p_who: who, p_max: 350, p_all: 1800 }) });
  return r.ok && (await r.json()) === true;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  const groq = Deno.env.get("GROQ_API_KEY");
  if (req.method === "GET") return send({ ready: !!groq });
  if (req.method !== "POST" || req.headers.get("origin") !== SITE) return send({ error: "no" }, 403);
  if (!groq) return send({ error: "not set up" }, 503);
  // only people who have signed up and logged in can talk to Dawn
  const me = await fetch(`${Deno.env.get("SUPABASE_URL")}/auth/v1/user`, { headers: { apikey: Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, Authorization: req.headers.get("authorization") ?? "" } });
  if (!me.ok) return send({ error: "sign in first" }, 401);
  const type = req.headers.get("content-type") ?? "";
  if (!type.startsWith("audio/")) return send({ error: "bad request" }, 400);
  const audio = await req.arrayBuffer();
  if (!audio.byteLength || audio.byteLength > 3_000_000) return send({ error: "too long" }, 413);
  if (!(await allowed(req))) return send({ error: "limit" }, 429);
  const form = new FormData();
  form.append("file", new Blob([audio], { type }), type.includes("mp4") ? "speech.mp4" : type.includes("ogg") ? "speech.ogg" : "speech.webm");
  form.append("model", "whisper-large-v3-turbo");
  const t0 = Date.now();
  const r = await fetch("https://api.groq.com/openai/v1/audio/transcriptions", { method: "POST", headers: { Authorization: `Bearer ${groq}` }, body: form });
  if (!r.ok) {
    console.error("listen", r.status, (await r.text()).slice(0, 300));
    return send({ error: "listen" }, 502);
  }
  const text = String((await r.json()).text ?? "").trim();
  console.log(`time ears total=${Date.now() - t0} bytes=${audio.byteLength}`);
  return send({ text });
});
