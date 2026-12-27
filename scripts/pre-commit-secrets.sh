#!/bin/bash
# =============================================================================
# PRE-COMMIT HOOK: Secret Detection
# Lalamove Guardian - Security Layer
# =============================================================================

set -e

RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

echo -e "${YELLOW}🔍 Scanning for secrets in staged files...${NC}"

# Palavra longa sem formato conhecido. So para este padrao, a palavra que o mesmo
# arquivo ja tem em origin/main e ignorada: e nome de funcao, nao chave nova.
GENERIC_PATTERN='[a-zA-Z0-9]{32,45}'

# Patterns to detect
PATTERNS=(
    # API Keys
    'pk_prod_[A-Za-z0-9]{16,}'               # Lalamove API key de producao
    'sk_prod_[A-Za-z0-9]{16,}'               # Lalamove HMAC secret de producao
    'sb_publishable_[A-Za-z0-9_-]{20,}'      # Supabase chave publicavel
    'sb_secret_[A-Za-z0-9_-]{20,}'           # Supabase chave secreta
    'sbp_[a-f0-9]{40}'                       # Supabase Management API token
    'sk-[a-zA-Z0-9]{20,}'                    # OpenAI
    'sk_live_[a-zA-Z0-9]{24,}'               # Stripe Live
    'sk_test_[a-zA-Z0-9]{24,}'               # Stripe Test
    'pk_live_[a-zA-Z0-9]{24,}'               # Stripe Publishable Live
    'AKIA[0-9A-Z]{16}'                       # AWS Access Key
    "$GENERIC_PATTERN"                       # Generic long key (careful)
    
    # Tokens
    'ghp_[a-zA-Z0-9]{36}'                    # GitHub Personal Token
    'gho_[a-zA-Z0-9]{36}'                    # GitHub OAuth Token
    'github_pat_[a-zA-Z0-9]{22}_[a-zA-Z0-9]{59}'  # GitHub Fine-grained PAT
    'xox[baprs]-[0-9]{10,13}-[a-zA-Z0-9-]+'  # Slack Token
    
    # Supabase
    'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9\.[a-zA-Z0-9_-]+\.[a-zA-Z0-9_-]+'  # JWT (Supabase anon/service keys)
    
    # Generic patterns
    'password\s*[:=]\s*["'"'"'][^"'"'"']{8,}["'"'"']'   # Password assignments
    'secret\s*[:=]\s*["'"'"'][^"'"'"']{8,}["'"'"']'     # Secret assignments
    'api[_-]?key\s*[:=]\s*["'"'"'][^"'"'"']{16,}["'"'"']'  # API key assignments
    'private[_-]?key'                         # Private key mentions
    'BEGIN RSA PRIVATE KEY'                   # RSA Private Key
    'BEGIN OPENSSH PRIVATE KEY'               # OpenSSH Private Key
)

# Files to exclude from scanning
EXCLUDE_PATTERNS=(
    '\.lock$'
    '\.min\.js$'
    '\.min\.css$'
    'node_modules'
    '\.git'
    'dist/'
    'build/'
    '\.env\.example'
    'types\.ts$'           # Supabase generated types
    'schemas\.generated\.ts$'  # Contrato gerado: carrega sha256 da fonte, nao segredo
    'scripts/pre-commit-secrets\.sh$'  # O proprio detector lista os padroes
)

# Linhas que so citam variavel de ambiente ou valor de exemplo. Valem linha a linha:
# uma delas nao pode esconder a vizinha.
ENV_REFERENCE='process\.env|Deno\.env|import\.meta\.env|VITE_'
EXAMPLE_VALUE='example|placeholder|your[-_]?key|xxx|test123'

# Linhas do conteudo ($1) com palavra de 32+ letras/numeros que nao existe, inteira,
# no mesmo arquivo em origin/main ($2, o nome antigo se ele foi renomeado). Sem essa
# versao, toda palavra longa conta como nova.
linhas_com_palavra_nova() {
    local conteudo="$1" arquivo="$2" na_main novas
    na_main=$(git show "origin/main:$arquivo" 2>/dev/null | grep -aoE '[a-zA-Z0-9]{32,}' | sort -u) || true
    novas=$(grep -aoE '[a-zA-Z0-9]{32,}' "$conteudo" 2>/dev/null | sort -u | grep -vxF -f <(printf '%s\n' "$na_main")) || true
    if [ -n "$novas" ]; then
        grep -nF -f <(printf '%s\n' "$novas") "$conteudo" 2>/dev/null || true
    fi
}

FOUND_SECRETS=0
WARNINGS=()
# O que vai no commit, nao o que esta no disco: os dois podem ser diferentes.
CONTEUDO=$(mktemp)
trap 'rm -f "$CONTEUDO"' EXIT

verificar_arquivo() {
    local FILE="$1" NA_MAIN="$2" EXCLUDE PATTERN MATCHES

    # Skip excluded patterns
    for EXCLUDE in "${EXCLUDE_PATTERNS[@]}"; do
        if [[ "$FILE" =~ $EXCLUDE ]]; then
            return 0
        fi
    done

    # Submodulo nao tem conteudo para ler; qualquer outra falha de leitura barra.
    if [ "$(git ls-files -s -- ":(literal)$FILE" | cut -c1-6)" = "160000" ]; then
        return 0
    fi
    if ! git cat-file blob ":$FILE" > "$CONTEUDO"; then
        WARNINGS+=("${RED}⚠️  Could not read staged content of $FILE${NC}")
        FOUND_SECRETS=$((FOUND_SECRETS + 1))
        return 0
    fi

    # Scan file for each pattern
    for PATTERN in "${PATTERNS[@]}"; do
        if [ "$PATTERN" = "$GENERIC_PATTERN" ]; then
            MATCHES=$(linhas_com_palavra_nova "$CONTEUDO" "$NA_MAIN")
        else
            MATCHES=$(grep -nE "$PATTERN" "$CONTEUDO" 2>/dev/null || true)
        fi
        MATCHES=$(printf '%s' "$MATCHES" | grep -vE "$ENV_REFERENCE" | grep -viE "$EXAMPLE_VALUE" || true)
        if [ -n "$MATCHES" ]; then
            WARNINGS+=("${RED}⚠️  Potential secret in $FILE:${NC}")
            WARNINGS+=("   Pattern: $PATTERN")
            WARNINGS+=("   $MATCHES")
            FOUND_SECRETS=$((FOUND_SECRETS + 1))
        fi
    done
}

# Staged files, separados por \0: nome com espaco ou acento chega inteiro. Renomeado
# (R) traz o nome antigo e o novo.
VISTOS=0
while IFS= read -r -d '' STATUS && IFS= read -r -d '' FILE; do
    ANTIGO="$FILE"
    if [[ "$STATUS" == [RC]* ]]; then
        IFS= read -r -d '' FILE
    fi
    VISTOS=$((VISTOS + 1))
    verificar_arquivo "$FILE" "$ANTIGO"
done < <(git diff --cached --name-status -z -M --diff-filter=ACMR 2>/dev/null)

if [ $VISTOS -eq 0 ]; then
    echo -e "${GREEN}✅ No staged files to scan${NC}"
    exit 0
fi

# Report findings
if [ $FOUND_SECRETS -gt 0 ]; then
    echo ""
    echo -e "${RED}═══════════════════════════════════════════════════════════════${NC}"
    echo -e "${RED}🚨 POTENTIAL SECRETS DETECTED! Commit blocked.${NC}"
    echo -e "${RED}═══════════════════════════════════════════════════════════════${NC}"
    echo ""
    
    for WARNING in "${WARNINGS[@]}"; do
        echo -e "$WARNING"
    done
    
    echo ""
    echo -e "${YELLOW}To fix this:${NC}"
    echo "  1. Remove the secret from the file"
    echo "  2. Use environment variables instead"
    echo "  3. Add the secret to Supabase Edge Function Secrets"
    echo ""
    echo -e "${YELLOW}If this is a false positive, you can bypass with:${NC}"
    echo "  git commit --no-verify"
    echo ""
    exit 1
else
    echo -e "${GREEN}✅ No secrets detected in staged files${NC}"
    exit 0
fi
