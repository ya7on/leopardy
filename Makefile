SUPABASE := npx --yes supabase@3.6.0
DENO := npx --yes deno@2.7.11

.PHONY: check

check:
	$(DENO) check --no-lock supabase/functions/get-me/index.ts
	$(SUPABASE) start --exclude realtime,storage-api,imgproxy,mailpit,postgres-meta,studio,logflare,vector,supavisor > /dev/null
	$(SUPABASE) migration up --local
	$(SUPABASE) db lint --schema public --fail-on warning
	$(SUPABASE) test db
	$(SUPABASE) status -o json | $(DENO) test --no-lock --allow-env --allow-net=127.0.0.1 supabase/tests/*.test.ts
	$(SUPABASE) status -o json | node supabase/tests/get-me.mjs
	npm --prefix frontend ci
	npm --prefix frontend test
