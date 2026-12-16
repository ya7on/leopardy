SUPABASE := npx --yes supabase@3.6.0

.PHONY: check migration

check:
	$(SUPABASE) db start
	$(SUPABASE) migration up --local
	$(SUPABASE) db schema declarative sync --exit-code --strict-coverage
	$(SUPABASE) db lint --schema public --fail-on warning
	$(SUPABASE) test db
	npm --prefix frontend ci
	npm --prefix frontend test

migration:
	$(SUPABASE) db schema declarative sync --no-apply --strict-coverage $(if $(name),-f "$(name)")
