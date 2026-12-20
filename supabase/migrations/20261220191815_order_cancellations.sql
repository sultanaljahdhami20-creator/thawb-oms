-- Keep the order number and the original payment ledger. Only the transition
-- from an active order to a confirmed, fully refunded cancellation is allowed.
alter table public.orders add column cancellation jsonb;

create function public.guard_order_cancellation() returns trigger
language plpgsql security invoker set search_path = '' as $$
declare
  request jsonb;
  actor public.users%rowtype;
  cfg public.settings%rowtype;
  method text;
  reference text;
  reason text;
  received numeric;
  stamp timestamptz := statement_timestamp();
begin
  if tg_op = 'INSERT' then
    if new.cancellation is not null then raise exception 'invalid_cancellation'; end if;
    return new;
  end if;
  if old.cancellation is not null then raise exception 'order_already_cancelled'; end if;
  if tg_op = 'DELETE' then
    if coalesce(old.paid,0) <> 0 or exists(select 1 from public.payments where order_id=old.id) then
      raise exception 'cancel_paid_order_instead';
    end if;
    return old;
  end if;
  if new.cancellation is null then return new; end if;

  request := new.cancellation;
  if (to_jsonb(new) - 'cancellation') is distinct from (to_jsonb(old) - 'cancellation')
    or request->'confirmed' is distinct from 'true'::jsonb then
    raise exception 'invalid_cancellation';
  end if;
  -- Existing portal staff IDs and optional PIN are workflow checks. The
  -- legacy anonymous client does not provide a verified Auth identity.
  select * into actor from public.users where id=request->>'actor_id';
  if not found or not coalesce(actor.role='admin' or
    actor.perms @> '{"orders":true,"cancelOrders":true}'::jsonb,false) then
    raise exception 'cancellation_denied';
  end if;
  select * into cfg from public.settings where id='main';
  if not found or ((cfg.require_pin_for_delete or (old.paid>0 and cfg.require_pin_for_payment))
    and (nullif(cfg.security_pin,'') is null or cfg.security_pin is distinct from request->>'pin')) then
    raise exception 'cancellation_pin';
  end if;
  select coalesce(sum(amount),0) into received from public.payments where order_id=old.id;
  if old.paid is distinct from received or received<0 or received<>round(received,3)
    or old.total is null or old.total<0 or old.total<>round(old.total,3)
    or request->'paid' is distinct from to_jsonb(received)
    or request->'total' is distinct from to_jsonb(old.total) then
    raise exception 'check_payments';
  end if;
  if exists(select 1 from public.compensation_requests where order_id=old.id
            and status in ('pending_review','approved','paid')) then
    raise exception 'check_compensation';
  end if;
  reason := btrim(request->>'reason');
  method := request->>'method';
  reference := btrim(coalesce(request->>'reference',''));
  if coalesce(length(reason),0) not between 1 and 400 or length(reference)>100
    or (received>0 and (coalesce(method,'') not in ('cash','transfer','card','other')
                        or (method<>'cash' and reference=''))) then
    raise exception 'invalid_cancellation';
  end if;
  new.updated := (stamp at time zone 'Asia/Muscat')::date;
  -- Discard all input except the validated fields, in particular the PIN.
  new.cancellation := jsonb_build_object(
    'at',stamp,'actor_id',actor.id,'by',actor.name,'reason',reason,
    'total',old.total,'paid',received,'refunded',received,'status',old.status,
    'method',case when received>0 then method end,
    'reference',case when received>0 then reference else '' end);
  return new;
end;
$$;

create trigger guard_order_cancellation before insert or update or delete on public.orders
for each row execute function public.guard_order_cancellation();

-- Serialize related writes against cancellation, including metadata-only
-- payment edits and relinking either side of an existing record.
create function public.guard_cancelled_order_link() returns trigger
language plpgsql security invoker set search_path = '' as $$
declare
  previous_id text;
  next_id text;
  linked record;
begin
  if tg_op <> 'INSERT' then previous_id := old.order_id; end if;
  if tg_op <> 'DELETE' then next_id := new.order_id; end if;
  for linked in select cancellation from public.orders
    where id in (previous_id,next_id) order by id for update
  loop
    if linked.cancellation is not null then raise exception 'order_already_cancelled'; end if;
  end loop;
  if tg_op='DELETE' then return old; end if;
  return new;
end;
$$;

create trigger protect_cancelled_payments before insert or update or delete on public.payments
for each row execute function public.guard_cancelled_order_link();
create trigger protect_cancelled_compensation before insert or update or delete on public.compensation_requests
for each row execute function public.guard_cancelled_order_link();
create trigger protect_cancelled_jacket_reports before insert or update or delete on public.jacket_errors
for each row execute function public.guard_cancelled_order_link();
