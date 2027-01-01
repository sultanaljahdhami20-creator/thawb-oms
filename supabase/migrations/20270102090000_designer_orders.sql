-- Orders made by customers in the 3D jacket designer (design.html), single or group.
-- Customers are anonymous, so the tables are closed to them and every access goes
-- through the functions below. A group has a public code (the share link) and a
-- secret key (the organiser's link); each member can change only their own entry.
create table public.designer_orders (
  code text primary key check (code ~ '^[a-z0-9]{8,20}$'),
  key_hash bytea not null,
  kind text not null check (kind in ('single','group')),
  title text not null check (length(title) between 1 and 120),
  info jsonb not null default '{}',
  design jsonb not null,
  closed boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (jsonb_typeof(info)='object' and jsonb_typeof(design)='object')
);
create table public.designer_members (
  order_code text not null references public.designer_orders(code) on delete cascade,
  id text not null check (id ~ '^[a-z0-9]{8,20}$'),
  key_hash bytea not null,
  member jsonb not null check (jsonb_typeof(member)='object'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (order_code,id)
);
alter table public.designer_orders enable row level security;
alter table public.designer_members enable row level security;
revoke all on public.designer_orders, public.designer_members from anon, authenticated;

create function public.designer_hash(p_key text) returns bytea
language sql immutable set search_path = '' as $$ select pg_catalog.sha256(pg_catalog.convert_to(p_key,'UTF8')) $$;

create function public.designer_create(p_code text,p_key text,p_kind text,p_title text,p_info jsonb,p_design jsonb)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if length(coalesce(p_key,''))<20 then raise exception 'weak_key'; end if;
  if octet_length(p_info::text)>6000000 or octet_length(p_design::text)>6000000 then raise exception 'too_large'; end if;
  insert into public.designer_orders(code,key_hash,kind,title,info,design)
  values (p_code,public.designer_hash(p_key),p_kind,btrim(p_title),p_info,p_design);
end $$;

-- What anyone with the share link sees: the design, never phone numbers or other members.
create function public.designer_open(p_code text) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('kind',o.kind,'title',o.title,'design',o.design,'closed',o.closed,
    'info',jsonb_build_object('organizer',o.info->'organizer','deadline',o.info->'deadline','allow',o.info->'allow'),
    'count',(select count(*) from public.designer_members m where m.order_code=o.code))
  from public.designer_orders o where o.code=p_code
$$;

create function public.designer_join(p_code text,p_id text,p_key text,p_member jsonb) returns void
language plpgsql security definer set search_path = '' as $$
declare o public.designer_orders%rowtype;
begin
  select * into o from public.designer_orders where code=p_code for update;
  if not found then raise exception 'not_found'; end if;
  if o.closed or (o.info->>'deadline' ~ '^\d{4}-\d{2}-\d{2}$'
      and (now() at time zone 'Asia/Muscat')::date > (o.info->>'deadline')::date) then raise exception 'closed'; end if;
  if length(coalesce(p_key,''))<20 then raise exception 'weak_key'; end if;
  if octet_length(p_member::text)>1500000 then raise exception 'too_large'; end if;
  if coalesce(btrim(p_member->>'person'),'')='' or coalesce(p_member->>'size','')='' then raise exception 'incomplete'; end if;
  if exists(select 1 from public.designer_members where order_code=p_code and id=p_id) then
    update public.designer_members set member=p_member,updated_at=now()
      where order_code=p_code and id=p_id and key_hash=public.designer_hash(p_key);
    if not found then raise exception 'denied'; end if;
  else
    if (select count(*) from public.designer_members where order_code=p_code)>=500 then raise exception 'full'; end if;
    insert into public.designer_members(order_code,id,key_hash,member) values (p_code,p_id,public.designer_hash(p_key),p_member);
  end if;
end $$;

create function public.designer_manage(p_code text,p_key text) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('kind',o.kind,'title',o.title,'design',o.design,'info',o.info,'closed',o.closed,'created',o.created_at,
    'members',coalesce((select jsonb_agg(m.member||jsonb_build_object('id',m.id,'at',m.created_at) order by m.created_at,m.id)
      from public.designer_members m where m.order_code=o.code),'[]'::jsonb))
  from public.designer_orders o where o.code=p_code and o.key_hash=public.designer_hash(p_key)
$$;

create function public.designer_update(p_code text,p_key text,p_patch jsonb) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if octet_length(p_patch::text)>12000000 then raise exception 'too_large'; end if;
  update public.designer_orders set
    title=coalesce(nullif(btrim(p_patch->>'title'),''),title), info=coalesce(p_patch->'info',info),
    design=coalesce(p_patch->'design',design), closed=coalesce((p_patch->>'closed')::boolean,closed), updated_at=now()
  where code=p_code and key_hash=public.designer_hash(p_key);
  if not found then raise exception 'denied'; end if;
end $$;

create function public.designer_remove(p_code text,p_key text,p_id text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not exists(select 1 from public.designer_orders where code=p_code and key_hash=public.designer_hash(p_key)) then raise exception 'denied'; end if;
  delete from public.designer_members where order_code=p_code and id=p_id;
end $$;

revoke all on function public.designer_hash(text), public.designer_create(text,text,text,text,jsonb,jsonb), public.designer_open(text),
  public.designer_join(text,text,text,jsonb), public.designer_manage(text,text), public.designer_update(text,text,jsonb), public.designer_remove(text,text,text) from public;
grant execute on function public.designer_create(text,text,text,text,jsonb,jsonb), public.designer_open(text),
  public.designer_join(text,text,text,jsonb), public.designer_manage(text,text), public.designer_update(text,text,jsonb), public.designer_remove(text,text,text) to anon, authenticated;
