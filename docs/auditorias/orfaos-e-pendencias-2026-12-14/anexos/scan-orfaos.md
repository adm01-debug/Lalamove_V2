# Anexo — script do scan de órfãos e configuração do knip

Usado na Fase 1 (medição). Nos registros de eventos ele aparece com o caminho temporário da sessão (`/tmp/.../scratchpad/orf/scan.mjs`); o conteúdo é este. Uso: `node scan.mjs <raiz-do-repo> <saida.json>`.

## scan.mjs

```js
// Grafo de imports de src/ a partir das entradas reais (index.html -> src/main.tsx, vite.config.ts).
import fs from 'node:fs'; import path from 'node:path';
const ROOT = process.argv[2]; const SRC = path.join(ROOT, 'src');
const EXT = ['.ts', '.tsx', '.js', '.jsx', '.mjs', '.json', '.css'];
const all = []; (function walk(d){ for (const e of fs.readdirSync(d,{withFileTypes:true})) { const p=path.join(d,e.name); if(e.isDirectory()) walk(p); else all.push(p);} })(SRC);
const code = all.filter(f => /\.(tsx?|jsx?|mjs)$/.test(f) && !f.endsWith('.d.ts'));
const isTest = f => /(\.test\.|\.spec\.|\.stories\.)/.test(f) || /\/__tests__\//.test(f) || /\/src\/test\//.test(f) || /\/__mocks__\//.test(f);
function resolve(from, spec) {
  let base;
  if (spec.startsWith('@/')) base = path.join(SRC, spec.slice(2));
  else if (spec.startsWith('.')) base = path.resolve(path.dirname(from), spec);
  else if (spec.startsWith('/src/')) base = path.join(ROOT, spec);
  else return null;
  base = base.replace(/\?.*$/, '');
  const cands = [base, ...EXT.map(e => base + e), ...EXT.map(e => path.join(base, 'index' + e))];
  for (const c of cands) if (fs.existsSync(c) && fs.statSync(c).isFile()) return c;
  return null;
}
const RE = [/\bimport\s+(?:type\s+)?([\s\S]*?)\s+from\s+['"]([^'"]+)['"]/g, /\bexport\s+(?:type\s+)?(\*(?:\s+as\s+\w+)?|\{[\s\S]*?\})\s+from\s+['"]([^'"]+)['"]/g, /\bimport\s*\(\s*['"]([^'"]+)['"]\s*\)/g, /\bimport\s+['"]([^'"]+)['"]/g, /\bvi\.mock\(\s*['"]([^'"]+)['"]/g];
const edges = new Map(); // file -> [{to, kind, names}]
const reexports = new Map(); // barrel -> [{to, names|'*'}]
for (const f of code) {
  const src = fs.readFileSync(f, 'utf8'); const list = [];
  let m;
  const r0 = new RegExp(RE[0]); while ((m = r0.exec(src))) { if (/^\s*type\s/.test(m[0].slice(6))) {} const to = resolve(f, m[2]); if (to) list.push({ to, kind: 'import', clause: m[1], typeOnly: /^import\s+type\b/.test(m[0]) }); }
  const r1 = new RegExp(RE[1]); while ((m = r1.exec(src))) { const to = resolve(f, m[2]); if (to) { const names = m[1].startsWith('*') ? '*' : m[1].replace(/[{}]/g,'').split(',').map(s=>s.trim().split(/\s+as\s+/).pop()).filter(Boolean); (reexports.get(f) || reexports.set(f, []).get(f)).push({ to, names }); } }
  const r2 = new RegExp(RE[2]); while ((m = r2.exec(src))) { const to = resolve(f, m[1]); if (to) list.push({ to, kind: 'dynamic' }); }
  const r3 = new RegExp(RE[3]); while ((m = r3.exec(src))) { const to = resolve(f, m[1]); if (to) list.push({ to, kind: 'side' }); }
  edges.set(f, list);
}
// barrel: quem importa de um index que re-exporta, usa só os módulos que fornecem os nomes importados
function namesOf(clause){ if(!clause) return '*'; const n=[]; const br=clause.match(/\{([\s\S]*)\}/); if(br) br[1].split(',').forEach(s=>{const t=s.trim().replace(/^type\s+/,'').split(/\s+as\s+/)[0]; if(t) n.push(t)}); const def=clause.replace(/\{[\s\S]*\}/,'').replace(/,/g,'').trim(); if(def.startsWith('*')) return '*'; if(def) n.push('default'); return n; }
function exportsOf(f){ const s=fs.readFileSync(f,'utf8'); const n=new Set(); for(const m of s.matchAll(/export\s+(?:default\s+)?(?:async\s+)?(?:const|let|var|function\*?|class|interface|type|enum)\s+(\w+)/g)) n.add(m[1]); if(/export\s+default/.test(s)) n.add('default'); for(const m of s.matchAll(/export\s*\{([^}]*)\}(?!\s*from)/g)) m[1].split(',').forEach(x=>{const t=x.trim().split(/\s+as\s+/).pop(); if(t) n.add(t)}); return n; }
function targetsVia(barrel, names, seen=new Set()){ if(seen.has(barrel)) return []; seen.add(barrel); const out=[barrel]; for(const r of reexports.get(barrel)||[]){ if(names==='*'){ out.push(...targetsVia(r.to,'*',seen)); continue;} const want = r.names==='*' ? names.filter(n=>exportsOf(r.to).has(n)) : names.filter(n=>r.names.includes(n)); if(want.length) out.push(...targetsVia(r.to, r.names==='*'?want:'*', seen)); } return out; }
function next(f){ const out=[]; for(const e of edges.get(f)||[]){ if(reexports.has(e.to)) out.push(...targetsVia(e.to, e.kind==='import'?namesOf(e.clause):'*')); else out.push(e.to);} return out; }
const entries = [path.join(SRC,'main.tsx')].filter(fs.existsSync);
// arquivos de src citados por configs da raiz (vite.config.ts etc.)
for (const cfg of ['vite.config.ts','vitest.config.ts','playwright.config.ts','tailwind.config.ts']) { const p=path.join(ROOT,cfg); if(!fs.existsSync(p)) continue; for (const m of fs.readFileSync(p,'utf8').matchAll(/['"](\.\/src\/[^'"]+)['"]/g)) { const r=resolve(p,m[1]); if(r && !cfg.startsWith('vitest')) entries.push(r);} }
function reach(starts){ const seen=new Set(starts); const q=[...starts]; while(q.length){ const f=q.pop(); for(const t of next(f)) if(!seen.has(t)){ seen.add(t); q.push(t);} } return seen; }
const prod = reach(entries);
const tests = code.filter(isTest); const viaTests = reach(tests);
const result = [];
for (const f of code) {
  if (isTest(f) || prod.has(f)) continue;
  const rel = path.relative(ROOT, f);
  const ex = [...exportsOf(f)];
  const importers = code.filter(g => (edges.get(g)||[]).some(e=>e.to===f) || (reexports.get(g)||[]).some(r=>r.to===f)).map(g=>path.relative(ROOT,g));
  const kind = viaTests.has(f) ? (importers.some(i=>!isTest(path.join(ROOT,i))) ? 'ilha+teste' : 'so_teste') : (importers.length ? 'ilha' : 'sem_import');
  result.push({ arquivo: rel, exports: ex, importadores: importers, tipo: kind });
}
const summary = { entradas: entries.map(e=>path.relative(ROOT,e)), arquivos_src: all.length, codigo_src: code.length, testes: tests.length, codigo_nao_teste: code.length-tests.length, alcancaveis: [...prod].filter(f=>f.startsWith(SRC)).length, orfaos: result.length };
fs.writeFileSync(process.argv[3], JSON.stringify({ summary, orfaos: result }, null, 1));
console.log(JSON.stringify(summary));
const byDir={}; for(const r of result){ const d=r.arquivo.split('/').slice(0,3).join('/'); byDir[d]=(byDir[d]||0)+1;} console.log(byDir);
```

## knip.json (passado com `npx -y knip@5 -c knip.json`)

```json
{"entry":["src/main.tsx","src/lib/previewHosts.ts"],"project":["src/**/*.{ts,tsx}","!src/**/*.test.{ts,tsx}","!src/**/__tests__/**","!src/test/**"],"eslint":false,"vitest":false,"playwright":false,"vite":false,"ignoreDependencies":[".*"]}
```

## Saída do re-scan na main 1cd7cbe

```json
{
 "summary": {
  "entradas": [
   "src/main.tsx",
   "src/lib/previewHosts.ts"
  ],
  "arquivos_src": 805,
  "codigo_src": 798,
  "testes": 225,
  "codigo_nao_teste": 573,
  "alcancaveis": 567,
  "orfaos": 11
 },
 "orfaos": [
  {
   "arquivo": "src/components/ui/chart.tsx",
   "exports": [
    "ChartConfig",
    "ChartContainer",
    "ChartTooltip",
    "ChartTooltipContent",
    "ChartLegend",
    "ChartLegendContent",
    "ChartStyle"
   ],
   "importadores": [],
   "tipo": "sem_import"
  },
  {
   "arquivo": "src/components/ui/dataRefreshIndicator/LiveIndicator.tsx",
   "exports": [
    "LiveIndicator"
   ],
   "importadores": [
    "src/components/ui/data-refresh-indicator.tsx"
   ],
   "tipo": "ilha+teste"
  },
  {
   "arquivo": "src/components/ui/dataRefreshIndicator/SyncStatusBadge.tsx",
   "exports": [
    "SyncStatusBadge"
   ],
   "importadores": [
    "src/components/ui/data-refresh-indicator.tsx"
   ],
   "tipo": "ilha+teste"
  },
  {
   "arquivo": "src/components/ui/fab-variants.tsx",
   "exports": [
    "ExtendedFAB",
    "MiniFAB",
    "SpeedDialFAB"
   ],
   "importadores": [
    "src/components/ui/floating-action-button.tsx"
   ],
   "tipo": "ilha"
  },
  {
   "arquivo": "src/contracts/schemas.generated.ts",
   "exports": [
    "ContractName",
    "CONTRACT_REGISTRY",
    "OPTIONAL_BODY_CONTRACTS",
    "getSchema"
   ],
   "importadores": [
    "src/contracts/fixtures.test.ts",
    "src/contracts/formularios.test.ts"
   ],
   "tipo": "so_teste"
  },
  {
   "arquivo": "src/hooks/useDataRefresh.ts",
   "exports": [
    "DataRefreshOptions",
    "DataRefreshResult",
    "useDataRefresh"
   ],
   "importadores": [
    "src/components/ui/data-refresh-indicator.tsx"
   ],
   "tipo": "ilha"
  },
  {
   "arquivo": "src/hooks/useGeo.ts",
   "exports": [
    "UseGeoAutocompleteOptions",
    "UseGeoAutocompleteResult",
    "useGeoAutocomplete",
    "useGeoPlaceDetails",
    "GeoPlaceDetailsVars",
    "useGeocode",
    "useRoute",
    "useMatrix",
    "useStaticMap"
   ],
   "importadores": [
    "src/hooks/__tests__/useGeo.contract.test.ts",
    "src/hooks/__tests__/useGeo.test.ts"
   ],
   "tipo": "so_teste"
  },
  {
   "arquivo": "src/hooks/useSystemHealth.ts",
   "exports": [
    "useSystemHealth"
   ],
   "importadores": [],
   "tipo": "sem_import"
  },
  {
   "arquivo": "src/lib/lalamoveGuards.ts",
   "exports": [
    "normalizeDriverId",
    "hasAssignedDriver",
    "extractCityServices",
    "parseMoney",
    "isTerminalStatus",
    "shouldApplyStatusTransition",
    "isCancellationSuccess"
   ],
   "importadores": [
    "src/lib/__tests__/lalamoveCanonical.test.ts"
   ],
   "tipo": "so_teste"
  },
  {
   "arquivo": "src/lib/wcag.ts",
   "exports": [
    "Hsl",
    "hslParaRgb",
    "contraste",
    "parseTokens",
    "bloco"
   ],
   "importadores": [
    "src/__tests__/contraste-alto.test.ts"
   ],
   "tipo": "so_teste"
  },
  {
   "arquivo": "src/types/geo.ts",
   "exports": [
    "ProviderName",
    "GeoFunction",
    "GeoPrecision",
    "GeoPoint",
    "GeoBias",
    "GeoSuggestion",
    "GeoAddressComponents",
    "GeoAddress",
    "GeoRouteLeg",
    "GeoRoute",
    "GeoMatrix",
    "GeoStaticImage",
    "GeoMode",
    "GeoProfile",
    "GeoAutocompleteRequest",
    "GeoPlaceDetailsRequest",
    "GeoGeocodeRequest",
    "GeoRouteRequest",
    "GeoMatrixRequest",
    "GeoStaticRequest"
   ],
   "importadores": [
    "src/hooks/useGeo.ts"
   ],
   "tipo": "ilha+teste"
  }
 ]
}```
