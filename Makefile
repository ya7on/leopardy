SUPABASE_VERSION := 3.6.0
SUPABASE := npx --yes supabase@$(SUPABASE_VERSION)
DENO := npx --yes deno@2.7.11

.PHONY: check start supabase-version

check: start
	$(DENO) check --no-lock supabase/functions/*/index.ts
	$(SUPABASE) db lint --schema public --fail-on warning
	$(SUPABASE) test db
	SUPABASE_STATUS="$$($(SUPABASE) status -o json)" $(DENO) test --no-lock --allow-env --allow-net=127.0.0.1 supabase/tests/*.test.ts

start:
	$(SUPABASE) start --exclude storage-api,imgproxy,mailpit,postgres-meta,studio,logflare,vector,supavisor > /dev/null
	$(SUPABASE) db push --local --include-seed --yes

supabase-version:
	@echo $(SUPABASE_VERSION)
