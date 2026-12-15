// Online RSVP: the backup for guests who didn't mail their reply card.
// The page lives at /rsvp (src/rsvp.html) and mirrors the printed card:
// a party name ("M____"), accepts / regrets, one entrée per guest, and
// ticks for the welcome party and the breakfast. See RSVP-PIPELINE.md.

const ENTREES = ['beef', 'fish', 'vegetarian'];
const MAX_GUESTS = 10;

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, DELETE, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
};

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json', ...corsHeaders },
  });
}

function clean(value, max) {
  return typeof value === 'string' ? value.trim().slice(0, max) : '';
}

// Open unless an admin switched it off (site_settings.rsvp_open = 'false').
async function isRsvpOpen(env) {
  try {
    const row = await env.DB.prepare(
      "SELECT value FROM site_settings WHERE key = 'rsvp_open'"
    ).first();
    return !row || row.value !== 'false';
  } catch {
    return true;
  }
}

// POST /api/rsvp - submit a reply
async function handlePost(context) {
  const { request, env } = context;
  if (!(await isRsvpOpen(env))) {
    return json({ error: 'Online replies are closed. Please reach out to Stephanie or Corey directly.' }, 403);
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return json({ error: 'Invalid request.' }, 400);
  }

  // Honeypot: real guests never see or fill this field.
  if (clean(body.website, 200)) return json({ success: true, attending: 'accepted', guests: 0 });

  const names = clean(body.names, 200);
  const contact = clean(body.contact, 200);
  const notes = clean(body.notes, 1000);
  const attending = body.attending;

  if (!names) return json({ error: 'Please write your name on the line.' }, 400);
  if (!['accepted', 'declined'].includes(attending)) {
    return json({ error: 'Please mark accepts or regrets.' }, 400);
  }

  const guests = [];
  let welcome = 0;
  let breakfast = 0;
  if (attending === 'accepted') {
    if (!Array.isArray(body.guests) || body.guests.length === 0) {
      return json({ error: 'Please add at least one guest.' }, 400);
    }
    if (body.guests.length > MAX_GUESTS) {
      return json({ error: 'That is more guests than we can take online. Please reach out to us directly.' }, 400);
    }
    for (const g of body.guests) {
      const name = clean(g && g.name, 120);
      const entree = clean(g && g.entree, 20).toLowerCase();
      if (!name) return json({ error: 'Please write a name for each guest.' }, 400);
      if (!ENTREES.includes(entree)) {
        return json({ error: `Please initial an entrée for ${name}.` }, 400);
      }
      guests.push({ name, entree });
    }
    welcome = body.welcome_party ? 1 : 0;
    breakfast = body.breakfast ? 1 : 0;
  }

  try {
    await env.DB.prepare(
      `INSERT INTO rsvp_replies (names, attending, guest_count, guests, welcome_party, breakfast, contact, notes)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    )
      .bind(names, attending, guests.length, JSON.stringify(guests), welcome, breakfast, contact || null, notes || null)
      .run();
  } catch (err) {
    console.error('RSVP insert failed:', err.message);
    return json({ error: 'We could not save your reply. Please try again in a moment.' }, 500);
  }

  // Copy to the Google Sheet (best effort, after the response). Field names
  // match the sheet's existing Apps Script; the full guest list goes in guest_name.
  // The stored address is tidied first (stray quotes or spaces from when it was saved).
  const sheetHook = String(env.GOOGLE_SHEET_WEBHOOK || '').trim().replace(/^["']+|["']+$/g, '');
  if (sheetHook) {
    const count = (e) => guests.filter((g) => g.entree === e).length;
    const mealSummary = ENTREES.filter((e) => count(e)).map((e) => `${e} x${count(e)}`).join(', ');
    const sheetPost = fetch(sheetHook, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        full_name: names,
        email: contact,
        attending,
        event_welcome: !!welcome,
        event_wedding: attending === 'accepted',
        event_brunch: !!breakfast,
        guest_count: guests.length,
        meal_preference: mealSummary,
        dietary_notes: notes,
        guest_name: guests.map((g) => `${g.name} (${g.entree})`).join(', '),
        guest_meal_preference: '',
        guest_dietary_notes: '',
      }),
    })
      .then(async (res) => {
        const text = await res.text();
        if (!res.ok || !/"success"\s*:\s*true/.test(text)) {
          console.error('Sheet copy failed: status', res.status, text.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').slice(0, 160));
        }
      })
      .catch((err) => console.error('Sheet copy failed:', err.message));
    if (context.waitUntil) context.waitUntil(sheetPost);
    else await sheetPost;
  }

  return json({ success: true, attending, guests: guests.length });
}

// GET /api/rsvp?key=ADMIN_KEY - admin: every reply, newest first
async function handleGet({ request, env }) {
  const key = new URL(request.url).searchParams.get('key');
  if (!key || key !== env.ADMIN_KEY) return json({ error: 'Unauthorized' }, 401);

  try {
    const { results } = await env.DB.prepare(
      'SELECT * FROM rsvp_replies ORDER BY created_at DESC, id DESC'
    ).all();
    const replies = results.map((r) => {
      let guests = [];
      try { guests = JSON.parse(r.guests || '[]'); } catch {}
      return { ...r, guests };
    });
    return json({ replies, open: await isRsvpOpen(env) });
  } catch (err) {
    console.error('Admin fetch failed:', err.message);
    return json({ error: 'Database query failed' }, 500);
  }
}

// DELETE /api/rsvp?key=ADMIN_KEY&id=ID - admin: remove a reply
async function handleDelete({ request, env }) {
  const url = new URL(request.url);
  const key = url.searchParams.get('key');
  const id = url.searchParams.get('id');
  if (!key || key !== env.ADMIN_KEY) return json({ error: 'Unauthorized' }, 401);
  if (!id) return json({ error: 'id parameter is required' }, 400);

  try {
    const result = await env.DB.prepare('DELETE FROM rsvp_replies WHERE id = ?').bind(id).run();
    if (result.meta.changes === 0) return json({ error: 'Reply not found' }, 404);
    return json({ success: true, deleted_id: id });
  } catch (err) {
    console.error('Delete failed:', err.message);
    return json({ error: 'Failed to delete reply' }, 500);
  }
}

export async function onRequest(context) {
  const { method } = context.request;
  if (method === 'OPTIONS') return new Response(null, { status: 204, headers: corsHeaders });
  if (method === 'POST') return handlePost(context);
  if (method === 'GET') return handleGet(context);
  if (method === 'DELETE') return handleDelete(context);
  return json({ error: 'Method not allowed' }, 405);
}
