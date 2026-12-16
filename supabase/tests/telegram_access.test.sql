begin;
select plan(21);

insert into auth.users (id, raw_user_meta_data) values
  ('00000000-0000-4000-a000-000000000001', '{}'),
  ('00000000-0000-4000-a000-000000000002', '{"custom_claims":{"id":5000000001}}');

-- The OIDC subject differs from the peer ID, which may exceed 32 bits.
insert into auth.identities (user_id, provider_id, provider, identity_data) values
  ('00000000-0000-4000-a000-000000000001', 'subject-a', 'custom:telegram',
   '{"sub":"subject-a","custom_claims":{"id":5000000001}}'),
  ('00000000-0000-4000-a000-000000000002', '5000000001', 'custom:telegram',
   '{"sub":"5000000001","custom_claims":{"id":5000000002}}'),
  ('00000000-0000-4000-a000-000000000002', 'subject-b', 'custom:other',
   '{"sub":"subject-b","custom_claims":{"id":5000000001}}');

select throws_ok(
  $$insert into private.telegram_whitelist values (0)$$,
  '23514', null, 'Invalid peer IDs are rejected'
);

set local role anon;
select throws_ok($$select public.has_tournament_access()$$,
  '42501', null, 'Anonymous users cannot call the access check');
select throws_ok($$select * from private.telegram_whitelist$$,
  '42501', null, 'Anonymous users cannot read the list');
select throws_ok($$insert into private.telegram_whitelist values (5000000002)$$,
  '42501', null, 'Anonymous users cannot add entries');
select throws_ok($$update private.telegram_whitelist set role = 'admin'$$,
  '42501', null, 'Anonymous users cannot change roles');

set local role authenticated;
select ok(not public.has_tournament_access(), 'A missing user ID denies access');
set local request.jwt.claims = '{"sub":"00000000-0000-4000-a000-000000000001"}';
select ok(not public.has_tournament_access(), 'The list starts empty');
reset role;

insert into private.telegram_whitelist (telegram_id) values (5000000001);
select is((select role::text from private.telegram_whitelist where telegram_id = 5000000001),
  'player', 'New whitelist entries default to player');
select throws_ok($$update private.telegram_whitelist set role = 'unknown'$$,
  '22P02', null, 'Unknown roles are rejected');
select throws_ok($$update private.telegram_whitelist set role = null$$,
  '23502', null, 'Every whitelist entry requires a role');
select throws_ok($$insert into private.telegram_whitelist values (5000000001)$$,
  '23505', null, 'Duplicate entries are rejected');
set local role authenticated;
select ok(public.has_tournament_access(), 'The matching Telegram identity gets access');
select throws_ok($$select * from private.telegram_whitelist$$,
  '42501', null, 'Even participants cannot read the list');
select throws_ok($$delete from private.telegram_whitelist$$,
  '42501', null, 'Even participants cannot remove entries');
select throws_ok($$update private.telegram_whitelist set role = 'admin'$$,
  '42501', null, 'Players cannot promote themselves');
reset role;

update private.telegram_whitelist set role = 'admin' where telegram_id = 5000000001;
set local role authenticated;
select ok(public.has_tournament_access(), 'Admins retain access in the same session');
select throws_ok($$update private.telegram_whitelist set role = 'player'$$,
  '42501', null, 'Admins cannot edit whitelist roles through the API');

set local request.jwt.claims = '{"sub":"00000000-0000-4000-a000-000000000002","user_metadata":{"custom_claims":{"id":5000000001}}}';
select ok(not public.has_tournament_access(),
  'Subject, user metadata and other providers cannot grant access');
select throws_ok($$insert into private.telegram_whitelist values (5000000002)$$,
  '42501', null, 'Users cannot add themselves');
reset role;

set local request.jwt.claims = '{"sub":"00000000-0000-4000-a000-000000000001"}';
delete from private.telegram_whitelist;
set local role authenticated;
select ok(not public.has_tournament_access(), 'Removal revokes access in the same session');
reset role;

insert into private.telegram_whitelist values (5000000001);
update auth.identities set identity_data = '{"sub":"subject-a"}' where provider_id = 'subject-a';
set local role authenticated;
select ok(not public.has_tournament_access(), 'Missing Telegram claim denies access');

select * from finish();
rollback;
