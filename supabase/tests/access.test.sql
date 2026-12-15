begin;
select plan(2);

select ok(
  not has_schema_privilege('anon', 'public', 'CREATE')
  and not has_schema_privilege('authenticated', 'public', 'CREATE'),
  'API clients cannot create objects in the public schema'
);

select is_empty(
  $$select tablename from pg_tables where schemaname = 'public' and not rowsecurity$$,
  'All tables in the public schema have row level security enabled'
);

select * from finish();
rollback;
