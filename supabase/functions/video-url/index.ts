// Returns a short-lived signed path for one content item's uploaded video.
// The lookup runs as the caller, so row-level security decides who may play it.
// Clients cannot sign URLs themselves: that would let them choose the lifetime.
declare const Deno: { env: { get(name: string): string | undefined }; serve(handler: (req: Request) => Promise<Response>): void };

const URL_LIFETIME_SECONDS = 60 * 60;
const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, apikey, content-type, x-client-info',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const reply = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...cors, 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
  });

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return reply(405, { code: 'invalid' });

  const input = await req.json().catch(() => null);
  const contentId = input?.contentId;
  if (typeof contentId !== 'string' || !UUID.test(contentId)) return reply(404, { code: 'not_found' });

  const base = Deno.env.get('SUPABASE_URL')!;
  const anonKey = Deno.env.get('SUPABASE_ANON_KEY')!;
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;

  // Publishable keys (sb_...) also arrive as a bearer token but are not user tokens, so only JWTs are passed on.
  const headers: Record<string, string> = { apikey: req.headers.get('apikey') ?? anonKey };
  const authorization = req.headers.get('Authorization') ?? '';
  if (/^Bearer [^.]+\.[^.]+\.[^.]+$/i.test(authorization)) headers.Authorization = authorization;

  const lookup = await fetch(
    `${base}/rest/v1/content?select=video_path&source=eq.upload&id=eq.${contentId}`,
    { headers },
  );
  if (lookup.status === 401) return reply(401, { code: 'unauthorized' });
  if (!lookup.ok) return reply(502, { code: 'unknown' });
  const [row] = await lookup.json();
  if (!row?.video_path) return reply(404, { code: 'not_found' });

  const path = row.video_path.split('/').map(encodeURIComponent).join('/');
  const signed = await fetch(`${base}/storage/v1/object/sign/videos/${path}`, {
    method: 'POST',
    headers: { apikey: serviceKey, Authorization: `Bearer ${serviceKey}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ expiresIn: URL_LIFETIME_SECONDS }),
  });
  if (!signed.ok) return reply(404, { code: 'not_found' });
  const { signedURL } = await signed.json();
  return reply(200, { path: signedURL });
});
