SUPABASE := npx --yes supabase@3.6.0
DENO := npx --yes deno@2.7.11

.PHONY: check

check:
	$(DENO) check --no-lock supabase/functions/*/index.ts
	$(SUPABASE) start --exclude realtime,storage-api,imgproxy,mailpit,postgres-meta,studio,logflare,vector,supavisor > /dev/null
	$(SUPABASE) db push --local --include-seed --yes
	$(SUPABASE) db lint --schema public --fail-on warning
	$(SUPABASE) test db
	$(DENO) test --no-lock --allow-env supabase/tests/*.test.ts
	$(SUPABASE) status -o json | node supabase/tests/get-me.mjs
	$(SUPABASE) status -o json | node supabase/tests/daily-roll.mjs
	npm --prefix frontend ci
	npm --prefix frontend test
