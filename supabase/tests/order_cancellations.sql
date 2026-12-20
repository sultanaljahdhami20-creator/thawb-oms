-- Run only against an isolated test database after both migrations.
begin;
insert into public.settings(id,require_pin_for_delete,security_pin) values ('main',true,'4512')
  on conflict(id) do update set require_pin_for_delete=true,security_pin='4512';
insert into public.users(id,name,role,perms) values ('test-admin','Tester','admin','{}'),('test-staff','Staff','cs','{"orders":true}');
insert into public.orders(id,paid,total,status) values ('test-a',0,20,2),('test-b',0,10,5),('test-c',1,20,4);
insert into public.payments(order_id,amount) values ('test-a',1.125),('test-a',3.25);
do $$
declare
  request jsonb := '{"paid":4.375,"total":20,"reason":"Customer requested","actor_id":"test-admin","method":"transfer","reference":"TEST","confirmed":true,"pin":"4512"}';
  receipt jsonb;
  q text;
begin
  foreach q in array array[
    'delete from public.orders where id=''test-a''',
    'update public.orders set cancellation=$1 - ''pin'' where id=''test-a''',
    'update public.orders set cancellation=$1 - ''reference'' where id=''test-a''',
    'update public.orders set cancellation=$1 || ''{"actor_id":"test-staff"}'' where id=''test-a''',
    'update public.orders set cancellation=$1 || ''{"paid":5}'' where id=''test-a''',
    'update public.orders set cancellation=$1 || ''{"confirmed":false}'' where id=''test-a''',
    'update public.orders set cancellation=$1, total=0 where id=''test-a''',
    'update public.orders set cancellation=$1 || ''{"paid":1}'' where id=''test-c'''
  ] loop
    begin
      execute q using request;
      raise exception 'unexpected acceptance %',q;
    exception when raise_exception then
      if sqlerrm not in ('cancel_paid_order_instead','cancellation_pin','invalid_cancellation','cancellation_denied','check_payments') then raise; end if;
    end;
  end loop;
  update public.orders set cancellation=request where id='test-a' returning cancellation into receipt;
  if receipt->>'by' is distinct from 'Tester' or receipt ? 'pin' or (receipt->>'refunded')::numeric is distinct from 4.375 or receipt->>'at' is null then
    raise exception 'incorrect receipt %',receipt;
  end if;
  foreach q in array array[
    'update public.orders set cancellation=$1 where id=''test-a''',
    'update public.orders set cancellation=null where id=''test-a''',
    'update public.orders set status=3 where id=''test-a''',
    'delete from public.orders where id=''test-a''',
    'insert into public.payments(order_id,amount) values (''test-a'',1)',
    'update public.payments set ref=''changed'' where order_id=''test-a''',
    'update public.payments set order_id=''test-b'' where order_id=''test-a''',
    'delete from public.payments where order_id=''test-a''',
    'insert into public.compensation_requests(order_id,status) values (''test-a'',''approved'')',
    'insert into public.jacket_errors(order_id) values (''test-a'')'
  ] loop
    begin
      execute q using request;
      raise exception 'unexpected acceptance %',q;
    exception when raise_exception then
      if sqlerrm <> 'order_already_cancelled' then raise; end if;
    end;
  end loop;
  update public.orders set cancellation=request || '{"total":10,"paid":0}' where id='test-b' returning cancellation into receipt;
  if (receipt->>'refunded')::numeric is distinct from 0 or receipt->>'method' is not null then raise exception 'bad zero refund'; end if;
end;
$$;
rollback;
