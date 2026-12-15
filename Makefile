SUPABASE := npx --yes supabase@3.6.0

.PHONY: check

check:
	$(SUPABASE) db start
	$(SUPABASE) migration up --local
	$(SUPABASE) db lint --schema public --fail-on warning
	$(SUPABASE) test db
	npm --prefix frontend ci
	npm --prefix frontend test
