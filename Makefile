SUPABASE := npx --yes supabase@3.6.0

.PHONY: check

check:
	$(SUPABASE) start --exclude realtime,storage-api,imgproxy,mailpit,postgres-meta,studio,logflare,vector,supavisor > /dev/null
	$(SUPABASE) migration up --local
	$(SUPABASE) db lint --schema public --fail-on warning
	$(SUPABASE) test db
	npx --yes deno@2.7.11 test --no-lock --allow-env supabase/tests/handler.test.ts
	$(SUPABASE) status -o json | node supabase/tests/get-me.mjs
	npm --prefix frontend ci
	npm --prefix frontend test
