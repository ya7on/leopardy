SUPABASE := npx --yes supabase@3.6.0
DENO := npx --yes deno@2.7.11
TYPES := supabase/functions/_shared/database.types.ts
GENERATED_TYPES := supabase/.temp/database.types.ts

.PHONY: check start types generate-types

check: start
	$(MAKE) generate-types
	diff -u $(TYPES) $(GENERATED_TYPES) || { echo 'Run make types to update database types.'; exit 1; }
	$(DENO) check --no-lock supabase/functions/*/index.ts
	$(SUPABASE) db lint --schema public --fail-on warning
	$(SUPABASE) test db
	SUPABASE_STATUS="$$($(SUPABASE) status -o json)" $(DENO) test --no-lock --allow-env --allow-net=127.0.0.1 supabase/tests/*.test.ts

start:
	$(SUPABASE) start --exclude realtime,storage-api,imgproxy,mailpit,postgres-meta,studio,logflare,vector,supavisor > /dev/null
	$(SUPABASE) db push --local --include-seed --yes

types: generate-types
	cp $(GENERATED_TYPES) $(TYPES)

generate-types:
	mkdir -p supabase/.temp
	$(SUPABASE) gen types --schema private --agent=no > $(GENERATED_TYPES)
	$(DENO) fmt --no-semicolons --single-quote --line-width 120 $(GENERATED_TYPES)
