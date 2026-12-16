SUPABASE := npx --yes supabase@3.6.0
SYNC := bash supabase/sync-schema.sh $(SUPABASE) db schema declarative sync --strict-coverage
FUNCTIONS := $(wildcard supabase/schemas/functions/*.sql)
APPLY_FUNCTIONS := psql -X --no-password --single-transaction --set ON_ERROR_STOP=1 $(addprefix -f ,$(FUNCTIONS))

.PHONY: check migration functions deploy

check:
	$(SUPABASE) db start
	$(SUPABASE) migration up --local
	$(MAKE) functions
	# A second deployment must work even without a new migration.
	$(MAKE) functions
	$(SYNC) --exit-code
	$(SUPABASE) db lint --schema public --fail-on warning
	$(SUPABASE) test db
	npm --prefix frontend ci
	npm --prefix frontend test

migration:
	$(SYNC) --no-apply $(if $(name),-f "$(name)")

functions:
	@url=$$($(SUPABASE) status -o json | node -p 'JSON.parse(require("fs").readFileSync(0)).DB_URL') && \
		$(APPLY_FUNCTIONS) --dbname="$$url"

deploy:
	@test -n "$$SUPABASE_DB_URL" || { echo "SUPABASE_DB_URL is required" >&2; exit 1; }
	@$(SUPABASE) db push --remote="$$SUPABASE_DB_URL" --yes
	@$(APPLY_FUNCTIONS) --dbname="$$SUPABASE_DB_URL"
