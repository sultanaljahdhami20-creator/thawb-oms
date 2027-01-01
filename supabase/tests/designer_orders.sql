-- Run only against an isolated test database after the designer_orders migration.
begin;
set local role anon;
do $$
declare k text := repeat('k',24); a text := repeat('a',24); r jsonb; q text; code text := 'testgroup1';
begin
  perform public.designer_create(code,k,'group','Class','{"organizer":"Org","phone":"90000000","allow":{"name":true}}','{"body":"navy"}');
  r := public.designer_open(code);
  if r->>'title'<>'Class' or r::text like '%90000000%' or (r->>'count')::int<>0 then raise exception 'open %',r; end if;
  perform public.designer_join(code,'member001',a,'{"person":"One","size":"L","phone":"91111111"}');
  perform public.designer_join(code,'member001',a,'{"person":"One","size":"M","phone":"91111111"}');
  r := public.designer_open(code);
  if (r->>'count')::int<>1 or r::text like '%91111111%' then raise exception 'leak or duplicate %',r; end if;
  if public.designer_manage(code,a) is not null then raise exception 'wrong key accepted'; end if;
  r := public.designer_manage(code,k);
  if r->'members'->0->>'size'<>'M' or r->'info'->>'phone'<>'90000000' then raise exception 'manage %',r; end if;
  foreach q in array array[
    'select public.designer_join(''testgroup1'',''member001'',repeat(''b'',24),''{"person":"X","size":"L"}'')',
    'select public.designer_join(''testgroup1'',''member002'',repeat(''b'',24),''{"person":"","size":"L"}'')',
    'select public.designer_update(''testgroup1'',repeat(''b'',24),''{"closed":true}'')',
    'select public.designer_remove(''testgroup1'',repeat(''b'',24),''member001'')',
    'select * from public.designer_orders', 'select * from public.designer_members'
  ] loop
    begin execute q; raise exception 'unexpected acceptance %',q;
    exception when insufficient_privilege then null; when raise_exception then
      if sqlerrm not in ('denied','incomplete') then raise; end if; end;
  end loop;
  perform public.designer_update(code,k,'{"closed":true}');
  begin perform public.designer_join(code,'member003',a,'{"person":"Late","size":"L"}'); raise exception 'joined closed';
  exception when raise_exception then if sqlerrm<>'closed' then raise; end if; end;
  perform public.designer_update(code,k,'{"closed":false,"info":{"deadline":"2020-01-01"}}');
  begin perform public.designer_join(code,'member003',a,'{"person":"Late","size":"L"}'); raise exception 'joined late';
  exception when raise_exception then if sqlerrm<>'closed' then raise; end if; end;
  perform public.designer_remove(code,k,'member001');
  if (public.designer_open(code)->>'count')::int<>0 then raise exception 'not removed'; end if;
end $$;
rollback;
