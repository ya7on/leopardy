begin;
select plan(34);

insert into auth.users (id) values
  ('00000000-0000-4000-a000-000000000001'),
  ('00000000-0000-4000-a000-000000000002');
insert into auth.identities (user_id, provider_id, provider, identity_data) values
  ('00000000-0000-4000-a000-000000000001', 'a', 'custom:telegram',
   '{"sub":"a","custom_claims":{"id":5000000001}}');
insert into private.telegram_whitelist (telegram_id) values (5000000001);

select enum_has_labels('private', 'tournament_role', array['player'],
  'Player is the only tournament role');
select col_is_pk('private', 'user_roles', array['user_id', 'role']::name[],
  'Each assignment is identified by both the account and the role');
select results_eq($$select role::text, permission::text from private.role_permissions$$,
  $$values ('player', 'game.play')$$, 'Only the player permission is seeded');
select is_empty($$select * from private.user_roles$$,
  'Creating an account and adding its Telegram ID grants no role');
select throws_ok($$insert into private.user_roles values (gen_random_uuid(), 'player')$$,
  '23503', null, 'A role must belong to an Auth user');
select throws_ok($$insert into private.role_permissions values ('player', 'game.play')$$,
  '23505', null, 'A role cannot receive a permission twice');

set local role anon;
select throws_ok($$select public.authorize('game.play')$$,
  '42501', null, 'Anonymous users cannot call authorize');
select throws_ok($$select public.custom_access_token_hook('{}')$$,
  '42501', null, 'Anonymous users cannot run the hook');
select throws_ok($$select * from private.user_roles$$,
  '42501', null, 'Anonymous users cannot read assignments');
select throws_ok($$insert into private.role_permissions values ('player', 'game.play')$$,
  '42501', null, 'Anonymous users cannot grant permissions');

set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-4000-a000-000000000001","user_metadata":{"user_roles":["player"]}}';
select ok(public.has_tournament_access() and not public.authorize('game.play'),
  'Site access and editable metadata do not authorize play');
select throws_ok($$select public.custom_access_token_hook('{}')$$,
  '42501', null, 'Signed-in users cannot run the hook');
select throws_ok($$insert into private.user_roles values ('00000000-0000-4000-a000-000000000001', 'player')$$,
  '42501', null, 'Signed-in users cannot grant themselves a role');
select throws_ok($$select * from private.role_permissions$$,
  '42501', null, 'Signed-in users cannot read permission mappings directly');
select throws_ok($$delete from private.role_permissions$$,
  '42501', null, 'Signed-in users cannot change permission mappings');
reset role;

insert into private.user_roles values ('00000000-0000-4000-a000-000000000001', 'player');
select throws_ok($$insert into private.user_roles values ('00000000-0000-4000-a000-000000000001', 'player')$$,
  '23505', null, 'An account cannot receive the same role twice');

-- The local test runner cannot assume the managed supabase_auth_admin role.
select ok(has_schema_privilege('supabase_auth_admin', 'private', 'usage')
  and has_function_privilege('supabase_auth_admin', 'public.custom_access_token_hook(jsonb)', 'execute'),
  'Auth can reach the role table and execute the hook');
select ok(has_table_privilege('supabase_auth_admin', 'private.user_roles', 'select')
  and not has_table_privilege('supabase_auth_admin', 'private.user_roles', 'insert,update,delete'),
  'Auth can read assignments but cannot edit them');
select results_eq(
  $$select cmd, roles from pg_policies where schemaname = 'private' and tablename = 'user_roles'$$,
  $$values ('SELECT'::text, array['supabase_auth_admin']::name[])$$,
  'Only Auth has a read policy for role assignments'
);
select is(public.custom_access_token_hook(
  '{"user_id":"00000000-0000-4000-a000-000000000002","claims":{"role":"authenticated","user_role":"player","user_roles":["player"]}}'
) -> 'claims', '{"role":"authenticated","user_roles":[]}'::jsonb,
  'The hook clears old role claims for an unassigned account');

-- Feed the hook output directly into the API caller's session.
do $$
begin
  perform set_config('request.jwt.claims', (public.custom_access_token_hook(
    '{"user_id":"00000000-0000-4000-a000-000000000001","claims":{"sub":"00000000-0000-4000-a000-000000000001","role":"authenticated","aud":"authenticated"}}'
  ) -> 'claims')::text, true);
end;
$$;
set local role authenticated;
select is(auth.jwt(),
  '{"sub":"00000000-0000-4000-a000-000000000001","role":"authenticated","aud":"authenticated","user_roles":["player"]}'::jsonb,
  'Auth emits an array even for one role and preserves the original claims');
select ok(public.authorize('game.play'), 'A whitelisted player can play');
select ok(not public.authorize(null), 'A missing permission is denied');
select throws_ok($$select * from private.user_roles$$,
  '42501', null, 'Even players cannot enumerate user roles');
select throws_ok($$update private.user_roles set role = 'player'$$,
  '42501', null, 'Players cannot edit role assignments');

-- Simulate additional role names in tokens without seeding more tournament roles.
set local request.jwt.claims = '{"sub":"00000000-0000-4000-a000-000000000001","user_roles":[]}';
select ok(not public.authorize('game.play'), 'An empty role list grants no permission');
set local request.jwt.claims = '{"sub":"00000000-0000-4000-a000-000000000001","user_roles":"player"}';
select ok(not public.authorize('game.play'), 'A scalar role claim is not a role list');
set local request.jwt.claims = '{"sub":"00000000-0000-4000-a000-000000000001","user_roles":["other","unknown"]}';
select ok(not public.authorize('game.play'), 'No role in the list grants play');
set local request.jwt.claims = '{"sub":"00000000-0000-4000-a000-000000000001","user_roles":["other","player"]}';
select ok(public.authorize('game.play'), 'A later role can grant play');
set local request.jwt.claims = '{"sub":"00000000-0000-4000-a000-000000000001","user_roles":["player","other"]}';
select ok(public.authorize('game.play'), 'Role order does not affect authorization');
reset role;

delete from private.role_permissions where permission = 'game.play';
set local role authenticated;
select ok(not public.authorize('game.play'), 'Permission removal applies to the same token');
reset role;
insert into private.role_permissions values ('player', 'game.play');
delete from private.telegram_whitelist;
set local role authenticated;
select ok(not public.authorize('game.play'), 'Removing site access also blocks a valid player token');
reset role;

delete from private.user_roles where user_id = '00000000-0000-4000-a000-000000000001';
select is(public.custom_access_token_hook(
  '{"user_id":"00000000-0000-4000-a000-000000000001","claims":{"user_roles":["player"]}}'
) #> '{claims,user_roles}', '[]'::jsonb, 'The next token drops a revoked role');
insert into private.user_roles values ('00000000-0000-4000-a000-000000000002', 'player');
delete from auth.users where id = '00000000-0000-4000-a000-000000000002';
select is_empty($$select * from private.user_roles$$, 'Deleting an Auth user clears their role');

select * from finish();
rollback;
