import { supabase } from './supabase';

export interface AuditLogInput {
  action: string;
  targetType: 'salon' | 'payment_request' | 'admin' | 'settings' | 'cms' | 'system';
  targetId?: string | null;
  targetLabel?: string | null;
  details?: Record<string, unknown>;
}

/**
 * Best-effort append-only admin audit logging.
 * Never throws or blocks the primary admin action if the SQL migration hasn't been run yet.
 */
export async function logAdminAction(input: AuditLogInput): Promise<void> {
  try {
    const { error } = await supabase.rpc('log_admin_action', {
      p_action: input.action,
      p_target_type: input.targetType,
      p_target_id: input.targetId ?? null,
      p_target_label: input.targetLabel ?? null,
      p_details: input.details ?? {},
    });
    if (error) {
      // Non-fatal: table/RPC may not be deployed yet
      console.debug('[auditLog] skipped:', error.message);
    }
  } catch {
    // Non-fatal
  }
}

export const AUDIT_LOG_SQL = `create table if not exists public.salon_admin_audit_logs (
  id uuid primary key default gen_random_uuid(),
  actor_email text not null,
  action text not null,
  target_type text not null default 'system',
  target_id text,
  target_label text,
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists idx_salon_admin_audit_created_at
  on public.salon_admin_audit_logs (created_at desc);

alter table public.salon_admin_audit_logs enable row level security;

drop policy if exists "audit_logs_admin_select" on public.salon_admin_audit_logs;
create policy "audit_logs_admin_select" on public.salon_admin_audit_logs
  for select using (public.is_salon_super_admin());

drop policy if exists "audit_logs_admin_insert" on public.salon_admin_audit_logs;
create policy "audit_logs_admin_insert" on public.salon_admin_audit_logs
  for insert with check (public.is_salon_super_admin());

create or replace function public.log_admin_action(
  p_action text,
  p_target_type text default 'system',
  p_target_id text default null,
  p_target_label text default null,
  p_details jsonb default '{}'::jsonb
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_email text;
begin
  if not public.is_salon_super_admin() then
    raise exception 'Unauthorized: Super Admin access required.';
  end if;
  v_email := lower(coalesce(auth.jwt() ->> 'email', 'unknown'));
  insert into public.salon_admin_audit_logs (
    actor_email, action, target_type, target_id, target_label, details
  )
  values (
    v_email,
    coalesce(nullif(trim(p_action), ''), 'unknown'),
    coalesce(nullif(trim(p_target_type), ''), 'system'),
    p_target_id,
    p_target_label,
    coalesce(p_details, '{}'::jsonb)
  );
end;
$$;

grant execute on function public.log_admin_action(text, text, text, text, jsonb) to authenticated;
notify pgrst, 'reload schema';`;
