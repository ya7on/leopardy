SUPABASE := npx --yes supabase@3.6.0
DENO := npx --yes deno@2.7.11

.PHONY: check start deploy-supabase

check: start
	$(DENO) check --no-lock supabase/functions/*/index.ts
	$(SUPABASE) db lint --schema public --fail-on warning
	$(SUPABASE) test db
	SUPABASE_STATUS="$$($(SUPABASE) status -o json)" $(DENO) test --no-lock --allow-env --allow-net=127.0.0.1 supabase/tests/*.test.ts

start:
	$(SUPABASE) start --exclude storage-api,imgproxy,mailpit,postgres-meta,studio,logflare,vector,supavisor > /dev/null
	$(SUPABASE) db push --local --include-seed --yes

deploy-supabase:
	@test "$$SUPABASE_PROJECT_ID" = "cethcquprdncalknenlz" || { echo "Expected the Leopardy development project." >&2; exit 1; }
	$(SUPABASE) db reset --remote="$$SUPABASE_PROJECT_ID" --yes
	$(SUPABASE) functions deploy --remote="$$SUPABASE_PROJECT_ID" --prune --yes
