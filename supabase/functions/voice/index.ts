// Dawn's voice. Turns only Dawn's own words into sound; the Fish Audio key is a Supabase secret.
const SITE = "https://thandokazintshinga.github.io";
const cors = { "Access-Control-Allow-Origin": SITE, "Access-Control-Allow-Headers": "content-type, authorization, apikey", "Access-Control-Allow-Methods": "GET, POST, OPTIONS" };
const send = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });
// the hellos the app plays when someone picks a personality
const HELLOS = ["Hey you, well done for showing up. You've got this!", "I'm with you. One step at a time.", "Yay, you're here! Let's sort this money out.", "Ayt, let's make this money behave.", "Haibo, sis, come. Let's sort it out together.", "Okay bestie, let's clock it. 👀", "Here it is, no sugar.", "Mm, okay.", "Got you.", "Right, let me see."];

const URL_ = Deno.env.get("SUPABASE_URL")!, KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const db = { apikey: KEY, Authorization: `Bearer ${KEY}`, "Content-Type": "application/json" };
const hex = (b: ArrayBuffer) => [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, "0")).join("");

async function sign(text: string) {
  const k = await crypto.subtle.importKey("raw", new TextEncoder().encode(KEY), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return hex(await crypto.subtle.sign("HMAC", k, new TextEncoder().encode(text)));
}
async function voiceId() {
  const r = await fetch(`${URL_}/rest/v1/app_config?key=eq.fish_voice_id&select=value`, { headers: db });
  return r.ok ? (await r.json())[0]?.value as string | undefined : undefined;
}
async function allowed(req: Request) {
  const ip = (req.headers.get("x-forwarded-for") ?? "").split(",")[0].trim();
  const who = hex(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(ip + new Date().toISOString().slice(0, 10)))).slice(0, 32);
  const r = await fetch(`${URL_}/rest/v1/rpc/voice_take`, { method: "POST", headers: db, body: JSON.stringify({ p_who: who, p_max: 250, p_all: 900 }) });
  return r.ok && (await r.json()) === true;
}
const forSpeech = (t: string) => t.replace(/\bR\s?(\d[\d ,]*\d|\d)/g, (_, n) => `${n.replace(/[ ,]/g, "")} rand`).replace(/[\u{1F000}-\u{1FAFF}\u2600-\u27BF\uFE0F]/gu, "");

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  const fish = Deno.env.get("FISH_API_KEY");
  if (req.method === "GET") return send({ ready: !!fish && !!(await voiceId()) });
  if (req.method !== "POST" || req.headers.get("origin") !== SITE) return send({ error: "no" }, 403);
  let body: any;
  try { body = JSON.parse((await req.text()).slice(0, 4000)); } catch { return send({ error: "bad request" }, 400); }
  const say = String(body.say ?? "");
  if (!say || say.length > 1500) return send({ error: "bad request" }, 400);
  if (!HELLOS.includes(say) && String(body.sig ?? "") !== await sign(say)) return send({ error: "not Dawn's words" }, 403);
  const id = await voiceId();
  if (!fish || !id) return send({ error: "not set up" }, 503);
  if (!(await allowed(req))) return send({ error: "limit" }, 429);
  const t0 = Date.now();
  const r = await fetch("https://api.fish.audio/v1/tts", {
    method: "POST",
    headers: { Authorization: `Bearer ${fish}`, "Content-Type": "application/json", model: "s3-pro-free" },
    body: JSON.stringify({ text: forSpeech(say), reference_id: id, format: "mp3", latency: "balanced", mp3_bitrate: 64 }),
  });
  if (!r.ok) {
    console.error("voice", r.status, (await r.text()).slice(0, 300));
    return send({ error: "voice", status: r.status }, 502);
  }
  console.log(`time voice first_sound=${Date.now() - t0} letters=${say.length}`);
  return new Response(r.body, { headers: { ...cors, "Content-Type": "audio/mpeg", "Cache-Control": "no-store" } });
});
