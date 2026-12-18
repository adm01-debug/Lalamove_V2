# Makefile - Lalamove Guardian
# O deploy de verdade e por merge na main: front pelo Vercel (ci.yml) e edges
# pelo deploy-edges.yml. Nenhum alvo aqui faz push direto na main.

.PHONY: help dev start stop status test typecheck build backup clean deploy db-reset db-migrate

help: ## Mostrar ajuda
	@echo "Comandos disponíveis:"
	@echo "  make dev        - Rodar em desenvolvimento (porta 8080)"
	@echo "  make start      - Iniciar Supabase local"
	@echo "  make stop       - Parar Supabase local"
	@echo "  make status     - Status do Supabase local"
	@echo "  make test       - Rodar os testes (vitest)"
	@echo "  make typecheck  - Checar tipos (tsc)"
	@echo "  make build      - Build de produção"
	@echo "  make backup     - Backup do banco"
	@echo "  make clean      - Limpar dados locais"
	@echo "  make deploy     - Republicar as edges a partir da main (workflow_dispatch)"
	@echo "  make db-reset   - Resetar o banco local"
	@echo "  make db-migrate - Criar migration"

dev: ## Desenvolvimento
	npm run dev

start: ## Iniciar Supabase
	supabase start

stop: ## Parar Supabase
	supabase stop

status: ## Status do Supabase
	supabase status

test: ## Rodar testes
	npm test

typecheck: ## Checar tipos
	npx tsc -b

build: ## Build de produção
	npm run build

backup: ## Backup
	./scripts/backup.sh

clean: ## Limpar
	supabase stop --no-backup
	rm -rf .supabase

deploy: ## Republicar edges a partir da main (front sobe pelo Vercel no merge)
	gh workflow run deploy-edges.yml --ref main
	@echo "Disparado. Acompanhe: gh run list --workflow deploy-edges.yml --limit 1"

db-reset: ## Reset database
	supabase db reset

db-migrate: ## Criar migration
	@read -p "Migration name: " name; \
	supabase migration new $$name
