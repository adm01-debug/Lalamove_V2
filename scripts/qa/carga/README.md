# Cenarios de carga (item 706 / AT-28)

Dois cenarios [k6](https://k6.io) para medir quanto o `lalamove-gateway` e o `geo-gateway`
aguentam antes de abrir a temporada de pico:

| Arquivo | Edge | Acao padrao | Custo externo |
|---|---|---|---|
| `lalamove-gateway.js` | `lalamove-gateway` | `cities` (somente leitura) | consome cota da Lalamove |
| `geo-gateway.js` | `geo-gateway` | `geocode` com `persist:false` | consome orcamento do provedor de mapa |

## Regras de seguranca

- **Nunca aponte para producao.** `BASE_URL` nao tem padrao e o script exige
  `CONFIRMO_DESCARTIVEL=1`. Use projeto Supabase descartavel/preview.
- `TEST_JWT` e um token de usuario do projeto descartavel (nao usar conta real).
- Os cenarios sao somente leitura e nao gravam coordenadas (`persist:false`).

## Como rodar

```bash
k6 run scripts/qa/carga/lalamove-gateway.js \
  -e BASE_URL=https://<ref-descartavel>.supabase.co \
  -e SUPABASE_ANON_KEY=<anon-key-do-projeto-descartavel> \
  -e TEST_JWT=<jwt-de-teste> \
  -e CONFIRMO_DESCARTIVEL=1 \
  -e PERFIL=fumaca
```

Perfis (`-e PERFIL=`): `fumaca` (1 VU, 15s), `pico` (rampa ate 20 VUs, 3 min de pico),
`carga` (10 VUs por 5 min). Thresholds por perfil em `comum.js`:
`http_req_failed` abaixo de 1-2% e `http_req_duration` p95 dentro de 2-3s (p99 dentro de 5-6s).
O contador `cota_esgotada_429` separa 429 de cota do provedor de erro do gateway.

`-e ACAO=` troca a acao; no geo-gateway tambem aceita `provider-status`.

## O que o teste unitario cobre

`scripts/qa/carga-cenarios.unit.mjs` (roda no CI junto das suites de `scripts/qa`): validacao de
env obrigatorio, confirmacao de ambiente descartavel, perfis, montagem de URL e corpos, e a
garantia de que os dois cenarios nao tem URL padrao embutida.
