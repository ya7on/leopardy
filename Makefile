SUPABASE := npx --yes supabase@3.6.0
DENO := npx --yes deno@2.7.11
PRIVATE_TYPES := supabase/functions/_shared/database.private.types.ts
PUBLIC_TYPES := supabase/functions/_shared/database.public.types.ts

.PHONY: check start types

check: start
	$(DENO) check --no-lock supabase/functions/*/index.ts
	$(SUPABASE) db lint --schema public --fail-on warning
	$(SUPABASE) test db
	SUPABASE_STATUS="$$($(SUPABASE) status -o json)" $(DENO) test --no-lock --allow-env --allow-net=127.0.0.1 supabase/tests/*.test.ts

start:
	$(SUPABASE) start --exclude realtime,storage-api,imgproxy,mailpit,postgres-meta,studio,logflare,vector,supavisor > /dev/null
	$(SUPABASE) db push --local --include-seed --yes

types:
	$(SUPABASE) gen types --schema private --agent=no > $(PRIVATE_TYPES)
	$(SUPABASE) gen types --schema public --agent=no > $(PUBLIC_TYPES)
	$(DENO) fmt --no-semicolons --single-quote --line-width 120 $(PRIVATE_TYPES) $(PUBLIC_TYPES)
