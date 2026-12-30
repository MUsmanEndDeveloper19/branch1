import { createClient } from 'npm:@supabase/supabase-js@2';

// Owner-only user management. Uses the service key SERVER-SIDE only; it is never sent to the browser.
const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type' };
const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { ...cors, 'Content-Type': 'application/json' } });
const DOMAIN = '@ranaflexhouse.app';

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  try {
    const url = Deno.env.get('SUPABASE_URL')!;
    const caller = createClient(url, Deno.env.get('SUPABASE_ANON_KEY')!, { global: { headers: { Authorization: req.headers.get('Authorization') ?? '' } } });
    const { data: { user } } = await caller.auth.getUser();
    if (!user) return json({ error: 'Not signed in' }, 401);
    const admin = createClient(url, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
    const { data: me } = await admin.from('profiles').select('role,active').eq('id', user.id).maybeSingle();
    if (!me || !me.active || me.role !== 'owner') return json({ error: 'Only the owner can manage users' }, 403);

    const b = await req.json();
    const log = (action: string, details: Record<string, unknown>) =>
      admin.from('activity_logs').insert({ user_id: user.id, user_email: user.email, action, entity: 'profiles', details });

    if (b.action === 'create_user') {
      const username = String(b.username ?? '').trim().toLowerCase();
      const name = String(b.name ?? '').trim();
      const password = String(b.password ?? '');
      const role = String(b.role ?? '');
      if (!name) return json({ error: 'Name is required' }, 400);
      if (!/^[a-z0-9._-]{3,30}$/.test(username)) return json({ error: 'Username: 3-30 letters, numbers, . _ -' }, 400);
      if (password.length < 6) return json({ error: 'Password must be at least 6 characters' }, 400);
      if (!['staff', 'viewer'].includes(role)) return json({ error: 'Invalid role' }, 400);
      const { data: dup } = await admin.from('profiles').select('id').eq('username', username).maybeSingle();
      if (dup) return json({ error: 'Username already exists' }, 409);
      const { data: created, error: ce } = await admin.auth.admin.createUser({ email: username + DOMAIN, password, email_confirm: true, user_metadata: { name } });
      if (ce || !created.user) return json({ error: ce?.message ?? 'Could not create user' }, 400);
      const { error: pe } = await admin.from('profiles').update({ username, name, role, active: true }).eq('id', created.user.id);
      if (pe) { await admin.auth.admin.deleteUser(created.user.id); return json({ error: 'Could not set up the profile' }, 500); }
      await log('create_user', { username, role });
      return json({ ok: true });
    }

    if (b.action === 'reset_password') {
      const password = String(b.password ?? '');
      if (password.length < 6) return json({ error: 'Password must be at least 6 characters' }, 400);
      const { error } = await admin.auth.admin.updateUserById(String(b.user_id), { password });
      if (error) return json({ error: error.message }, 400);
      await log('reset_password', { user_id: b.user_id });
      return json({ ok: true });
    }

    if (b.action === 'delete_user') {
      const id = String(b.user_id ?? '');
      if (id === user.id) return json({ error: 'You cannot delete your own account' }, 400);
      const { data: t } = await admin.from('profiles').select('role,username').eq('id', id).maybeSingle();
      if (!t) return json({ error: 'User not found' }, 404);
      if (t.role === 'owner') return json({ error: 'The owner account cannot be deleted' }, 400);
      await admin.from('profiles').delete().eq('id', id);
      const { error } = await admin.auth.admin.deleteUser(id);
      if (error) return json({ error: error.message }, 400);
      await log('delete_user', { username: t.username });
      return json({ ok: true });
    }
    return json({ error: 'Unknown action' }, 400);
  } catch (e) {
    return json({ error: 'Server error' }, 500);
  }
});
