-- ============================================================
-- DEVICE BRIDGE PLATFORM - 0008 Student Activity & 18+ AI Bot Auto-Block RPC
-- Allows server route handlers to log moderation events, block users on
-- 18+/critical violations, and alert admins even without service_role key.
-- Strictly scoped to (select auth.uid()).
-- ============================================================

create or replace function public.record_moderation_event(
  p_content_type text,
  p_content_ref text,
  p_content_preview text,
  p_flagged boolean,
  p_category text,
  p_confidence numeric,
  p_severity public.violation_severity,
  p_model_output jsonb,
  p_reason text,
  p_restriction_status public.restriction_status default null,
  p_expires_at timestamptz default null
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := (select auth.uid());
  v_full_name text;
  v_admin record;
begin
  if v_uid is null then
    raise exception 'Authentication required';
  end if;

  insert into public.moderation_logs (
    user_id,
    content_type,
    content_ref,
    content_preview,
    flagged,
    category,
    confidence,
    severity,
    model_output
  )
  values (
    v_uid,
    p_content_type,
    p_content_ref,
    left(coalesce(p_content_preview, ''), 400),
    coalesce(p_flagged, false),
    coalesce(p_category, 'safe'),
    least(1, greatest(0, coalesce(p_confidence, 0))),
    coalesce(p_severity, 'low'),
    coalesce(p_model_output, '{}'::jsonb)
  );

  if p_flagged and p_restriction_status is not null then
    insert into public.restrictions (
      user_id,
      issued_by,
      severity,
      status_applied,
      reason,
      expires_at,
      is_active
    )
    values (
      v_uid,
      null,
      p_severity,
      p_restriction_status,
      left(coalesce(p_reason, 'Blocked by AI Safety Bot.'), 500),
      p_expires_at,
      true
    );

    insert into public.notifications (user_id, title, message, type, link)
    values (
      v_uid,
      case
        when p_restriction_status = 'warned' then 'Account Safety Warning'
        else 'Account Blocked by AI Safety Bot'
      end,
      left(coalesce(p_reason, 'Violation detected.') || ' Status: ' || replace(p_restriction_status::text, '_', ' ') || '.', 500),
      case when p_restriction_status = 'warned' then 'warning' else 'restriction' end,
      '/restrictions'
    );

    select full_name into v_full_name from public.profiles where id = v_uid;

    for v_admin in select id from public.profiles where role = 'admin'
    loop
      insert into public.notifications (user_id, title, message, type, link)
      values (
        v_admin.id,
        'AI Safety Bot Flag (' || upper(p_severity::text) || ')',
        coalesce(v_full_name, 'User') || ' flagged for ' || p_category || ' (' || round(least(1, greatest(0, p_confidence)) * 100)::text || '% confidence).',
        'admin_alert',
        '/admin'
      );
    end loop;
  end if;
end;
$$;

revoke execute on function public.record_moderation_event(text, text, text, boolean, text, numeric, public.violation_severity, jsonb, text, public.restriction_status, timestamptz) from public, anon;
grant execute on function public.record_moderation_event(text, text, text, boolean, text, numeric, public.violation_severity, jsonb, text, public.restriction_status, timestamptz) to authenticated;
