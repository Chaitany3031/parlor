import { createClient } from '@supabase/supabase-js';

const DEFAULT_SUPABASE_URL = 'https://mfdndppbbuedpsegmhfb.supabase.co';
const ALLOWED_REDIRECT_HOSTS = new Set([
  'parlourdesk.vercel.app',
  'localhost',
  '127.0.0.1',
]);

function jsonResponse(body: Record<string, unknown>, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json',
      'Cache-Control': 'no-store',
    },
  });
}

function getSafeRedirectUrl(rawRedirect: unknown, requestUrl: string): string {
  const fallbackOrigin = new URL(requestUrl).origin;
  const fallback = `${fallbackOrigin}/reset-password`;
  if (typeof rawRedirect !== 'string' || !rawRedirect.trim()) return fallback;
  try {
    const parsed = new URL(rawRedirect.trim());
    const reqOrigin = new URL(requestUrl).origin;
    const isSameOrigin = parsed.origin === reqOrigin;
    const isAllowedHost =
      ALLOWED_REDIRECT_HOSTS.has(parsed.hostname) ||
      parsed.hostname.endsWith('-chaitany3031s-projects.vercel.app');
    if (isSameOrigin || (parsed.protocol === 'https:' && isAllowedHost)) {
      return `${parsed.origin}/reset-password`;
    }
    return fallback;
  } catch {
    return fallback;
  }
}

export async function POST(request: Request): Promise<Response> {
  const supabaseUrl =
    process.env.SUPABASE_URL ||
    process.env.VITE_SUPABASE_URL ||
    DEFAULT_SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!serviceRoleKey) {
    return jsonResponse(
      {
        code: 'MISSING_SERVICE_KEY',
        error:
          'SUPABASE_SERVICE_ROLE_KEY is not configured in Vercel Environment Variables yet. Add it in Vercel → Project Settings → Environment Variables and redeploy.',
      },
      503
    );
  }

  const authHeader = request.headers.get('authorization') || '';
  if (!authHeader.toLowerCase().startsWith('bearer ')) {
    return jsonResponse({ error: 'Missing Authorization Bearer token.' }, 401);
  }
  const token = authHeader.slice(7).trim();
  if (!token) {
    return jsonResponse({ error: 'Invalid Authorization token.' }, 401);
  }

  let payload: { email?: unknown; note?: unknown; redirectTo?: unknown };
  try {
    payload = (await request.json()) as {
      email?: unknown;
      note?: unknown;
      redirectTo?: unknown;
    };
  } catch {
    return jsonResponse({ error: 'Invalid JSON request body.' }, 400);
  }

  const targetEmail =
    typeof payload.email === 'string' ? payload.email.trim().toLowerCase() : '';
  const note =
    typeof payload.note === 'string' && payload.note.trim()
      ? payload.note.trim().slice(0, 80)
      : 'Admin';

  if (!targetEmail || targetEmail.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(targetEmail)) {
    return jsonResponse({ error: 'Please enter a valid email address.' }, 400);
  }

  const supabaseAdmin = createClient(supabaseUrl, serviceRoleKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });

  // 1. Verify caller JWT strictly server-side
  const {
    data: { user: caller },
    error: callerErr,
  } = await supabaseAdmin.auth.getUser(token);

  if (callerErr || !caller?.email) {
    return jsonResponse({ error: 'Unauthorized or expired session.' }, 401);
  }

  // 2. Verify caller is already an authorized Super Admin
  const { data: adminRow, error: checkErr } = await supabaseAdmin
    .from('salon_platform_admins')
    .select('email')
    .eq('email', caller.email.toLowerCase())
    .maybeSingle();

  if (checkErr) {
    return jsonResponse({ error: `Admin verification failed: ${checkErr.message}` }, 500);
  }
  if (!adminRow) {
    return jsonResponse({ error: 'Forbidden: Super Admin access required.' }, 403);
  }

  // 3. Add target email to allowlist (idempotent upsert)
  const { error: upsertErr } = await supabaseAdmin
    .from('salon_platform_admins')
    .upsert({ email: targetEmail, note }, { onConflict: 'email' });

  if (upsertErr) {
    return jsonResponse({ error: `Could not update admin allowlist: ${upsertErr.message}` }, 500);
  }

  // 4. Send official Supabase invite email so the new admin sets their own password securely
  const redirectTo = getSafeRedirectUrl(payload.redirectTo, request.url);
  const { data: inviteData, error: inviteErr } =
    await supabaseAdmin.auth.admin.inviteUserByEmail(targetEmail, {
      redirectTo,
      data: { invited_by: caller.email, role: 'super_admin' },
    });

  if (inviteErr) {
    const msg = inviteErr.message || '';
    const alreadyExists =
      /already.*registered|already.*exists|user already/i.test(msg);
    if (alreadyExists) {
      return jsonResponse({
        ok: true,
        invited: false,
        alreadyExists: true,
        email: targetEmail,
        message: `${targetEmail} was added to the Admin allowlist. This email already has an account — they can sign in directly (or use Forgot Password on /login).`,
      });
    }
    return jsonResponse(
      {
        error: `Added to allowlist, but failed to send invite email: ${msg}`,
        allowlisted: true,
      },
      502
    );
  }

  // Best-effort audit log (non-fatal if table not yet created)
  await supabaseAdmin
    .from('salon_admin_audit_logs')
    .insert({
      actor_email: caller.email.toLowerCase(),
      action: 'invite_admin',
      target_type: 'admin',
      target_id: targetEmail,
      target_label: targetEmail,
      details: { note, invited: true },
    })
    .then(() => {});

  return jsonResponse({
    ok: true,
    invited: true,
    alreadyExists: false,
    email: targetEmail,
    userId: inviteData?.user?.id ?? null,
    message: `Invite sent to ${targetEmail}! They will receive an email link to set their own password and open the Admin Panel.`,
  });
}
