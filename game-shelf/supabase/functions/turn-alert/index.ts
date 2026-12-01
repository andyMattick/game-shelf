// "Your turn" alerts for the Game Shelf. The database calls this when an online game starts waiting on someone
// (supabase/schema.sql, arcade_rooms_turn_alert). It waits 20 seconds, checks they still haven't moved, and sends a
// phone notification to every device they turned alerts on for.
// Deploy: Supabase dashboard → Edge Functions → Deploy a new function → Via editor → name it turn-alert → paste this
// file → Deploy. Then turn OFF "Enforce JWT verification" for it, and open .../functions/v1/turn-alert?init=1 once.
import webpush from 'npm:web-push@3.6.7';
import { createClient } from 'npm:@supabase/supabase-js@2';

const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } });
const WAIT_MS = 20_000;
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms));
declare const EdgeRuntime: { waitUntil(p: Promise<unknown>): void } | undefined;

async function config() {
  const { data, error } = await db.from('arcade_push_config').select('*').eq('id', 1).maybeSingle();
  if (error) throw new Error('Reading arcade_push_config: ' + error.message);
  return data;
}

Deno.serve(req => handle(req).catch(e => new Response('Turn alerts error: ' + (e && e.message || e), { status: 500, headers: { 'Content-Type': 'text/plain' } })));

async function handle(req: Request): Promise<Response> {
  const url = new URL(req.url);
  let cfg = await config();

  // one-time setup: make the notification keys (the public half goes to the shelf, the private half never leaves here)
  if (url.searchParams.get('init')) {
    if (!cfg) { const { error } = await db.from('arcade_push_config').insert({ id: 1 }); if (error) throw new Error('Making the settings row: ' + error.message); cfg = await config(); }
    if (!cfg.vapid_public) {
      const k = webpush.generateVAPIDKeys();
      const { error } = await db.from('arcade_push_config').update({ vapid_public: k.publicKey, vapid_private: k.privateKey }).eq('id', 1);
      if (error) throw new Error('Saving the keys: ' + error.message);
    }
    return new Response('Turn alerts are ready. ' + (cfg && cfg.fn_url ? '' : 'Now run the arcade_push_setup line in the SQL editor (SETUP-ONLINE.md).'), { headers: { 'Content-Type': 'text/plain' } });
  }

  if (!cfg || !cfg.vapid_private || req.method !== 'POST' || req.headers.get('x-arcade-secret') !== cfg.secret) return new Response('no', { status: 401 });
  const { key, waitOn } = await req.json();
  if (typeof key !== 'string' || !Array.isArray(waitOn)) return new Response('bad', { status: 400 });

  // answer the database straight away and do the waiting in the background
  const job = alert(cfg, key, waitOn).catch(e => console.error('turn-alert', e));
  if (typeof EdgeRuntime !== 'undefined' && EdgeRuntime) { EdgeRuntime.waitUntil(job); return new Response('queued', { status: 202 }); }
  return new Response(String(await job));
}

async function alert(cfg: Record<string, string>, key: string, waitOn: string[]): Promise<string> {
  await sleep(WAIT_MS);
  const { data: room } = await db.from('arcade_rooms').select('doc').eq('key', key).maybeSingle();
  const doc = room && room.doc;
  if (!doc || doc.status !== 'play' || doc.paused) return 'skip';
  const still: string[] = (doc.waitOn || []).filter((c: string) => waitOn.includes(c));
  if (!still.length) return 'moved';

  const { data: subs } = await db.from('arcade_push_subs').select('endpoint, sub, cid').in('cid', still);
  if (!subs || !subs.length) return 'nobody';
  webpush.setVapidDetails('mailto:alerts@game-shelf.invalid', cfg.vapid_public, cfg.vapid_private);
  const m = /^([a-z0-9]{1,12})-room-([A-Z0-9]{4,8})$/.exec(key);
  const others = (doc.seats || []).filter((s: { cid: string; bot?: boolean }) => !s.bot).map((s: { name: string }) => s.name).slice(0, 4);
  let sent = 0;
  for (const s of subs) {
    const payload = JSON.stringify({ prefix: m ? m[1] : '', code: m ? m[2] : '', key, players: others });
    try { await webpush.sendNotification(s.sub, payload, { TTL: 3600, urgency: 'normal', topic: key.replace(/[^A-Za-z0-9]/g, '').slice(0, 32) }); sent++; }
    catch (e) { const code = (e as { statusCode?: number }).statusCode; if (code === 404 || code === 410) await db.from('arcade_push_subs').delete().eq('endpoint', s.endpoint); }
  }
  return 'sent ' + sent;
}
