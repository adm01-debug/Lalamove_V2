#!/usr/bin/env python3
"""Regenera n8n/workflows/f01..f04 sem Bitrix24 e n8n/workflows/bundle-import.json.

Substituto do Bitrix24 (SPA 1690) nos fluxos Lalamove:
  - cotacao -> edge `lalamove-api` action `quotation` (grava `lalamove_quotations`)
  - pedido  -> edge `lalamove-api` action `order`     (grava `lalamove_orders` + `lalamove_stops`)
  - eventos -> edge `lalamove-webhook` (status, historico, POP/POD)
  - POP/POD -> GET /v3/orders + edge `lalamove-api` action `get-order` (fallback do webhook)

Uso: python3 scripts/n8n/gerar-workflows.py
"""
import json
import os

RAIZ = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
SAIDA = os.path.join(RAIZ, "n8n", "workflows")

SUPABASE = "'{{ $env.SUPABASE_URL || 'https://iecgydonctmabiijadsf.supabase.co' }}'"
HEADERS = """{
    apikey: '{{ $env.SUPABASE_SERVICE_ROLE_KEY }}',
    Authorization: 'Bearer {{ $env.SUPABASE_SERVICE_ROLE_KEY }}',
    'Content-Type': 'application/json',
  }"""

SETTINGS = {
    "executionOrder": "v1",
    "callerPolicy": "workflowsFromSameOwner",
    "availableInMCP": True,
}


def no(id_, nome, tipo, versao, pos, params):
    return {"id": id_, "name": nome, "type": tipo, "typeVersion": versao,
            "position": pos, "parameters": params}


def sticky(id_, pos, content, cor=4, largura=760, altura=240):
    return no(id_, "\U0001F4CB", "n8n-nodes-base.stickyNote", 1, pos,
              {"width": largura, "height": altura, "content": content, "color": cor})


def code(id_, nome, pos, js):
    return no(id_, nome, "n8n-nodes-base.code", 2, pos, {"jsCode": js})


def webhook(id_, nome, pos, path):
    return no(id_, nome, "n8n-nodes-base.webhook", 2, pos,
              {"httpMethod": "POST", "path": path, "responseMode": "lastNode", "options": {}})


def respond(id_, nome, pos, corpo, codigo=200):
    return no(id_, nome, "n8n-nodes-base.respondToWebhook", 1.1, pos,
              {"respondWith": "json", "responseBody": corpo, "options": {"responseCode": codigo}})


def http_supabase(id_, nome, pos, caminho, corpo, timeout_ms=None):
    params = {
        "method": "POST",
        "url": "https://iecgydonctmabiijadsf.supabase.co/functions/v1/" + caminho,
        "sendHeaders": True,
        "headerParameters": {"parameters": [
            {"name": "Authorization", "value": "=Bearer {{ $env.SUPABASE_SERVICE_ROLE_KEY }}"},
            {"name": "Content-Type", "value": "application/json"},
        ]},
        "sendBody": True,
        "specifyBody": "json",
        "jsonBody": corpo,
        "options": {"timeout": timeout_ms} if timeout_ms else {},
    }
    return no(id_, nome, "n8n-nodes-base.httpRequest", 4.2, pos, params)


def http_get(id_, nome, pos, url, headers, timeout_ms=20000):
    return no(id_, nome, "n8n-nodes-base.httpRequest", 4.2, pos, {
        "method": "GET",
        "url": url,
        "sendHeaders": True,
        "headerParameters": {"parameters": headers},
        "options": {"timeout": timeout_ms},
    })


def conns(pares):
    """pares: lista de (origem, destinos) — cada origem tem um unico ramo de saida."""
    tabela = {}
    for origem, destinos in pares:
        tabela.setdefault(origem, []).append(
            [{"node": d, "type": "main", "index": 0} for d in destinos])
    return {o: {"main": r} for o, r in tabela.items()}


def ramos(pares):
    """pares: lista de (origem, destino, indice_do_ramo) — para nós IF/Switch."""
    tabela = {}
    for origem, destino, indice in pares:
        lista = tabela.setdefault(origem, [])
        while len(lista) <= indice:
            lista.append([])
        lista[indice].append({"node": destino, "type": "main", "index": 0})
    return {o: {"main": r} for o, r in tabela.items()}


def fluxo(id_, nome, nos, ligacoes):
    return {"id": id_, "name": nome, "active": True, "nodes": nos,
            "connections": ligacoes, "settings": SETTINGS, "meta": {}}# ─────────────────────────────────────────────────────────────────────────────
# F01 — Cotação
# ─────────────────────────────────────────────────────────────────────────────
F01_PARSE = """// Item Bitrix24->proprio: nao le mais campos do SPA (ufCrm276_*).
// Aceita o formato proprio e o formato antigo em que a automacao do Bitrix
// mandava o item do SPA inteiro (os mesmos dados sem o prefixo ufCrm276_).
const i = $input.first().json;
const b = i.body || i;

const txt = (v) => (typeof v === 'string' ? v.trim() : (v === undefined || v === null ? '' : String(v).trim()));
const primeiro = (v) => (Array.isArray(v) ? txt(v[0]) : txt(v));

const end_coleta = txt(b.end_coleta);
const end_entrega = txt(b.end_entrega);
if (!end_coleta) throw new Error('end_coleta obrigatorio');
if (!end_entrega) throw new Error('end_entrega obrigatorio');

const tel_coleta = primeiro(b.tel_coleta);
if (!tel_coleta) throw new Error('tel_coleta obrigatorio (DDD + numero, ex.: 11999998888)');

return [{ json: {
  pedido_referencia: txt(b.pedido_referencia),
  end_coleta,
  end_entrega,
  tel_coleta,
  tel_dest: primeiro(b.tel_dest),
  nome_dest: txt(b.nome_dest),
  referencia: txt(b.referencia),
  veiculo: primeiro(b.veiculo) || '120767',
  service_type: txt(b.service_type),
  schedule_at: txt(b.schedule_at),
} }];"""

F01_BUILD = """// Etapa 42: geocode vem do geo-gateway (action "geocode"); coordenada em `location`.
// A edge devolve a lista de enderecos direto no corpo; erro vem como { error: { message } }.
const r0 = $('🌍 Geo Coleta').first().json;
const r1 = $('🌍 Geo Entrega').first().json;
if (r0 && r0.error) throw new Error('Geocode coleta falhou: ' + (r0.error.message || JSON.stringify(r0).slice(0, 200)));
if (r1 && r1.error) throw new Error('Geocode entrega falhou: ' + (r1.error.message || JSON.stringify(r1).slice(0, 200)));
const c0 = Array.isArray(r0) ? r0[0] : null;
const c1 = Array.isArray(r1) ? r1[0] : null;
if (!c0 || !c0.location) throw new Error('Geocode coleta falhou: ' + JSON.stringify(r0).slice(0, 200));
if (!c1 || !c1.location) throw new Error('Geocode entrega falhou: ' + JSON.stringify(r1).slice(0, 200));

const p = $('📥 Parse').first().json;

// Telefones que a automacao antiga mandava crus viram E.164 (+55…).
function e164(bruto) {
  const digitos = String(bruto || '').replace(/\\D/g, '');
  if (!digitos) return '';
  const nacional = digitos.startsWith('55') && digitos.length >= 12 ? digitos.slice(2) : digitos;
  if (nacional.length < 10 || nacional.length > 11) return '';
  return '+55' + nacional;
}

// Mapeamento vehicle_id (numerico) / serviceType (v3) -> serviceType da Lalamove.
const POR_ID = { '120767': 'MOTORCYCLE', '121120': 'MPV', '666': 'VAN', '120768': 'TRUCK550' };
const POR_NOME = {
  MOTORCYCLE: 'MOTORCYCLE', CAR: 'CAR', MPV: 'MPV', VAN: 'VAN',
  FRAGILE: 'FRAGILE', TRUCK330: 'TRUCK330', TRUCK550: 'TRUCK550',
  TRUCK_LORRY_14FT: 'TRUCK_LORRY_14FT', TRUCK14FT: 'TRUCK_LORRY_14FT',
  TRUCK_LORRY_24FT: 'TRUCK_LORRY_24FT', TRUCK24FT: 'TRUCK_LORRY_24FT',
};
const serviceType = POR_NOME[(p.service_type || '').toUpperCase()] || POR_ID[p.veiculo] || 'MOTORCYCLE';

const stops = [{
  coordinates: { lat: String(c0.location.lat), lng: String(c0.location.lng) },
  address: p.end_coleta,
}];
stops.push({
  coordinates: { lat: String(c1.location.lat), lng: String(c1.location.lng) },
  address: p.end_entrega,
});

// A edge persiste a cotacao (persistirCotacao -> lalamove_quotations).
// sender/recipients com telefone so existem no pedido (F02).
const corpo = { action: 'quotation', serviceType, language: 'pt_BR', stops, isRouteOptimized: false };
if (p.schedule_at) corpo.scheduleAt = p.schedule_at;

const tels = { coleta: e164(p.tel_coleta), entrega: e164(p.tel_dest) };

return [{ json: {
  pedido_referencia: p.pedido_referencia,
  service_type: serviceType,
  _body: JSON.stringify(corpo),
  _tels: JSON.stringify(tels),
} }];"""

F01_PARSE_QUOTE = """const r = $input.first().json;
if (r && r.error) {
  const msg = typeof r.error === 'string' ? r.error : (r.error.message || JSON.stringify(r.error));
  throw new Error('Lalamove recusou a cotacao: ' + msg + (r.code ? ' [' + r.code + ']' : ''));
}
const q = (r && r.data) || {};
if (!q.quotationId) throw new Error('Sem quotationId: ' + JSON.stringify(r).slice(0, 300));

const stops = Array.isArray(q.stops) ? q.stops : [];
const pb = q.priceBreakdown || {};
const dist = q.distance && q.distance.value ? (Number(q.distance.value) / 1000).toFixed(1) + ' km' : '';
const tempo = q.duration && q.duration.value ? Math.round(Number(q.duration.value) / 60) + ' min' : '';

return [{ json: {
  pedido_referencia: $('📥 Parse').first().json.pedido_referencia,
  service_type: $('📐 Build Payload').first().json.service_type,
  quotation_id: q.quotationId,
  stop_coleta: stops[0] ? stops[0].stopId || '' : '',
  stop_entrega: stops.length > 1 ? stops[stops.length - 1].stopId || '' : '',
  total: pb.total !== undefined ? String(pb.total) : '',
  currency: pb.currency || 'BRL',
  distancia: dist,
  tempo,
  expires_at: q.expiresAt || '',
  _tels: $('📐 Build Payload').first().json._tels,
} }];"""

F01_TEL = """// Guarda os telefones (E.164) da cotacao para o F02, que nao os recebe no webhook.
// `lalamove_quotations` nao tem coluna de telefone; a referencia vive em
// `lalamove_cotacao_ref`, gravada pela RPC `lalamove_api_gravar_cotacao_ref`
// (migration 20261222120000_lalamove_cotacao_ref.sql).
const d = $input.first().json;
if (!d.quotation_id) throw new Error('Cotacao sem quotationId: ' + JSON.stringify(d).slice(0, 200));
const tels = JSON.parse(d._tels || '{}');

let ref_ok = true;
let ref_erro = '';
try {
  const resp = await this.helpers.httpRequest({
    method: 'POST',
    url: SUPABASE + '/rest/v1/rpc/lalamove_api_gravar_cotacao_ref',
    headers: HEADERS,
    body: { p_quotation_id: d.quotation_id, p_pedido_referencia: d.pedido_referencia || null,
            p_tel_coleta: tels.coleta || null, p_tel_entrega: tels.entrega || null,
            p_service_type: d.service_type || null },
    json: true,
    timeout: 10000,
  });
} catch (e) {
  ref_ok = false;
  ref_erro = e.message || String(e);
}

return [{ json: { ...d, ref_ok, ref_erro } }];"""

F01_RESPOND = """={{ JSON.stringify({
  ok: true,
  quotationId: $json.quotation_id,
  stopIds: [$json.stop_coleta, $json.stop_entrega],
  total: $json.total,
  totalCurrency: $json.currency,
  distancia: $json.distancia,
  tempo: $json.tempo,
  expiresAt: $json.expires_at,
  pedido_referencia: $json.pedido_referencia,
  referencia_guardada: $json.ref_ok,
}) }}"""


def fluxo_f01():
    nos = [
        sticky("s1", [-220, -200],
               "## \U0001F69A F01 — Cotação Lalamove\n"
               "**POST** `/webhook/lalamove-cotacao`\n\n"
               "**Envia:** origem, destino, contatos, veículo → **Recebe:** quotationId, stopIds, preço\n\n"
               "> Grava em `lalamove_quotations` pela edge `lalamove-api` (action `quotation`).\n"
               "> n8n → Settings → Variables: `SUPABASE_SERVICE_ROLE_KEY` (geocode via `geo-gateway`)."),
        webhook("wh", "\U0001F3AF Webhook", [260, 320], "lalamove-cotacao"),
        code("p1", "\U0001F4E5 Parse", [480, 320], F01_PARSE),
        http_supabase("g0", "\U0001F30D Geo Coleta", [700, 180], "geo-gateway",
                      "={{ JSON.stringify({ action: 'geocode', address: $json.end_coleta, country: 'BR', language: 'pt-BR', limit: 1 }) }}"),
        http_supabase("g1", "\U0001F30D Geo Entrega", [700, 460], "geo-gateway",
                      "={{ JSON.stringify({ action: 'geocode', address: $json.end_entrega, country: 'BR', language: 'pt-BR', limit: 1 }) }}"),
        code("bp", "\U0001F4D0 Build Payload", [920, 320], F01_BUILD),
        http_supabase("rq", "\U0001F680 Cotar (lalamove-api)", [1140, 320], "lalamove-api",
                      "={{ $json._body }}", timeout_ms=30000),
        code("pq", "\U0001F4CA Parse Quote", [1360, 320], F01_PARSE_QUOTE),
        code("tr", "\U0001F4BE Guardar referencia", [1580, 320], F01_TEL),
        respond("ok", "\u2705 Respond", [1800, 320], F01_RESPOND),
    ]
    lig = conns([
        ("\U0001F3AF Webhook", ["\U0001F4E5 Parse"]),
        ("\U0001F4E5 Parse", ["\U0001F30D Geo Coleta", "\U0001F30D Geo Entrega"]),
        ("\U0001F30D Geo Coleta", ["\U0001F4D0 Build Payload"]),
        ("\U0001F30D Geo Entrega", ["\U0001F4D0 Build Payload"]),
        ("\U0001F4D0 Build Payload", ["\U0001F680 Cotar (lalamove-api)"]),
        ("\U0001F680 Cotar (lalamove-api)", ["\U0001F4CA Parse Quote"]),
        ("\U0001F4CA Parse Quote", ["\U0001F4BE Guardar referencia"]),
        ("\U0001F4BE Guardar referencia", ["\u2705 Respond"]),
    ])
    return fluxo("llm-f01", "\U0001F69A LLM-F01 — Cotação Lalamove", nos, lig)# ─────────────────────────────────────────────────────────────────────────────
# F02 — Pedido
# ─────────────────────────────────────────────────────────────────────────────
F02_REF = """// Le a cotacao (lalamove_quotations, gravada pelo F01 via lalamove-api) e a
// referencia que o F01 guardou. Substitui o `crm.item.get` do Bitrix.
const i = $input.first().json;
const b = i.body || i;
const txt = (v) => (typeof v === 'string' ? v.trim() : (v === undefined || v === null ? '' : String(v).trim()));

const quotation_id = txt(b.quotation_id);
const pedido_referencia = txt(b.pedido_referencia);
if (!quotation_id && !pedido_referencia) {
  throw new Error('Informe quotation_id (saida do F01) ou pedido_referencia');
}

const base = SUPABASE + '/rest/v1';
const pedir = async (filtro) => {
  const resp = await this.helpers.httpRequest({
    method: 'GET', url: base + '/lalamove_quotations?' + filtro + '&select=*&limit=1',
    headers: HEADERS, json: true, timeout: 10000, ignoreHttpStatusErrors: true,
  });
  return Array.isArray(resp) ? resp : [];
};

const filtro = quotation_id
  ? 'quotation_id=eq.' + encodeURIComponent(quotation_id)
  : 'pedido_referencia=eq.' + encodeURIComponent(pedido_referencia) + '&order=created_at.desc';
const cotacoes = await pedir(filtro);
if (!cotacoes.length) {
  throw new Error('Cotacao nao encontrada em lalamove_quotations (' + (quotation_id || pedido_referencia) + '). Rode o F01 primeiro.');
}
const cot = cotacoes[0];

if (cot.expires_at && Date.parse(cot.expires_at) <= Date.now()) {
  throw new Error('Cotacao ' + cot.quotation_id + ' venceu em ' + cot.expires_at + '. Cote novamente (F01).');
}

const refResp = await this.helpers.httpRequest({
  method: 'GET',
  url: base + '/lalamove_quotacao_ref?quotation_id=eq.' + encodeURIComponent(cot.quotation_id) + '&select=*&limit=1',
  headers: HEADERS, json: true, timeout: 10000, ignoreHttpStatusErrors: true,
});
const ref = (Array.isArray(refResp) && refResp[0]) || {};

const stops = Array.isArray(cot.stops) ? cot.stops : [];
const sc = stops[0] && stops[0].stopId ? stops[0].stopId : '';
const se = stops.length > 1 && stops[stops.length - 1].stopId ? stops[stops.length - 1].stopId : '';
if (!sc || !se) throw new Error('A cotacao ' + cot.quotation_id + ' nao veio com stopIds (paradas: ' + stops.length + ')');

return [{ json: {
  quotation_id: cot.quotation_id,
  pedido_referencia: pedido_referencia || ref.pedido_referencia || '',
  service_type: txt(b.service_type) || cot.service_type || '',
  nome_dest: txt(b.nome_dest) || txt(b.destinatario_nome),
  nome_remetente: txt(b.nome_remetente),
  tel_coleta: txt(b.tel_coleta) || ref.tel_coleta || '',
  tel_dest: txt(b.tel_dest) || ref.tel_entrega || '',
  referencia: txt(b.referencia) || txt(b.remarks),
  stop_coleta: sc,
  stop_entrega: se,
} }];"""

F02_BUILD = """const d = $('🔗 Ler cotacao').first().json;

function e164(bruto) {
  const digitos = String(bruto || '').replace(/\\D/g, '');
  if (!digitos) return '';
  const nacional = digitos.startsWith('55') && digitos.length >= 12 ? digitos.slice(2) : digitos;
  if (nacional.length < 10 || nacional.length > 11) return '';
  return '+55' + nacional;
}

const telColeta = e164(d.tel_coleta);
const telDest = e164(d.tel_dest);
if (!telColeta) throw new Error('tel_coleta obrigatorio para criar o pedido (ex.: +5511999998888)');
if (!telDest) throw new Error('tel_dest obrigatorio para criar o pedido (ex.: +5511999998888)');

// A edge revalida preco e, se a cotacao venceu, recota sozinha (409 tratado no Parse).
const corpo = {
  action: 'order',
  quotationId: d.quotation_id,
  isPODEnabled: true,
  sender: { stopId: d.stop_coleta, name: d.nome_remetente || 'Promo Brindes', phone: telColeta },
  recipients: [{
    stopId: d.stop_entrega,
    name: d.nome_dest || 'Destinatario',
    phone: telDest,
    ...(d.referencia ? { remarks: d.referencia } : {}),
  }],
  metadata: {
    requiresPod: true,
    quotationId: d.quotation_id,
    ...(d.pedido_referencia ? { internalOrderId: d.pedido_referencia } : {}),
  },
};
if (d.service_type) corpo.serviceType = d.service_type;

return [{ json: { pedido_referencia: d.pedido_referencia, quotation_id: d.quotation_id,
                  _body: JSON.stringify(corpo) } }];"""

F02_PARSE = """const r = $input.first().json;
if (r && r.error) {
  const msg = typeof r.error === 'string' ? r.error : (r.error.message || JSON.stringify(r.error));
  throw new Error('Lalamove recusou o pedido: ' + msg);
}
const o = (r && r.data) || {};
if (!o.orderId) throw new Error('Sem orderId na resposta da edge: ' + JSON.stringify(r).slice(0, 300));

const stops = Array.isArray(o.stops) ? o.stops : [];
const pb = o.priceBreakdown || {};

return [{ json: {
  orderId: o.orderId,
  pedido_referencia: $('🔗 Ler cotacao').first().json.pedido_referencia,
  quotation_id: $('🔗 Ler cotacao').first().json.quotation_id,
  share_link: o.shareLink || '',
  status: o.status || '',
  total: pb.total !== undefined ? String(pb.total) : '',
  stop_coleta: stops[0] ? stops[0].stopId || '' : '',
  stop_entrega: stops.length > 1 ? stops[stops.length - 1].stopId || '' : '',
} }];"""

F02_RESPOND = """={{ JSON.stringify({
  ok: true,
  orderId: $json.orderId,
  shareLink: $json.share_link,
  status: $json.status,
  total: $json.total,
  stopIds: [$json.stop_coleta, $json.stop_entrega],
  pedido_referencia: $json.pedido_referencia,
}) }}"""


def fluxo_f02():
    nos = [
        sticky("s2", [-220, -200],
               "## \U0001F4E6 F02 — Pedido Lalamove\n"
               "**POST** `/webhook/lalamove-pedido`\n\n"
               "**Envia:** `quotation_id` (ou `pedido_referencia`) → **Recebe:** orderId, link de acompanhamento\n\n"
               "> Le a cotação em `lalamove_quotations` e cria o pedido pela edge `lalamove-api`\n"
               "> (action `order`), que grava em `lalamove_orders` e `lalamove_stops`."),
        webhook("wh", "\U0001F3AF Webhook", [260, 320], "lalamove-pedido"),
        code("lr", "\U0001F517 Ler cotacao", [480, 320], F02_REF),
        code("bo", "\U0001F4D0 Build Order", [700, 320], F02_BUILD),
        http_supabase("po", "\U0001F680 Criar pedido (lalamove-api)", [920, 320], "lalamove-api",
                      "={{ $json._body }}", timeout_ms=30000),
        code("p2", "\U0001F4CA Parse Order", [1140, 320], F02_PARSE),
        respond("ok", "\u2705 Respond", [1360, 320], F02_RESPOND),
    ]
    lig = conns([
        ("\U0001F3AF Webhook", ["\U0001F517 Ler cotacao"]),
        ("\U0001F517 Ler cotacao", ["\U0001F4D0 Build Order"]),
        ("\U0001F4D0 Build Order", ["\U0001F680 Criar pedido (lalamove-api)"]),
        ("\U0001F680 Criar pedido (lalamove-api)", ["\U0001F4CA Parse Order"]),
        ("\U0001F4CA Parse Order", ["\u2705 Respond"]),
    ])
    return fluxo("llm-f02", "\U0001F4E6 LLM-F02 — Pedido Lalamove", nos, lig)


# ─────────────────────────────────────────────────────────────────────────────
# F03 — Eventos / rastreamento
# ─────────────────────────────────────────────────────────────────────────────
F03_MAP = """// Normaliza o evento da Lalamove para o formato que o F04 (POP/POD) consome.
// Substitui o mapeamento para os estagios do Bitrix (PREPARATION/IN_PROCESS/WON/LOSE):
// o status agora vive em `lalamove_orders.status` + `lalamove_status_history`,
// gravados pela edge `lalamove-webhook`, que passa a ser a URL oficial do webhook.
const i = $input.first().json;
const b = i.body || i;
const dados = (b && b.data) && typeof b.data === 'object' ? b.data : b;

const txt = (v) => (typeof v === 'string' ? v.trim() : (v === undefined || v === null ? '' : String(v).trim()));

const orderId = txt(dados.orderId) || txt(dados.order_id);
if (!orderId) throw new Error('Evento sem orderId: ' + JSON.stringify(b).slice(0, 200));

const status = (txt(dados.status) || txt(dados.event) || '').toUpperCase();
const eventId = txt(dados.eventId) || txt(dados.event_id);

// POP/POD chegam no fim da entrega; o F04 confirma pela API para nao depender do payload.
const precisaProva = ['COMPLETED', 'DELIVERED'].includes(status);

return [{ json: {
  orderId,
  event: status,
  eventId,
  precisa_prova: precisaProva,
  recebido_em: new Date().toISOString(),
  raw: JSON.stringify(b).slice(0, 2000),
} }];"""

F03_FALSE = """return [{ json: { ok: true, orderId: $json.orderId, event: $json.event, acao: 'sem prova a confirmar' } }];"""

F03_RESPOND = """={{ JSON.stringify({ ok: true, orderId: $json.orderId, event: $json.event }) }}"""


def fluxo_f03():
    nos = [
        sticky("s3", [-220, -200],
               "## \U0001F5FA\uFE0F F03 — Eventos / rastreamento Lalamove\n"
               "**POST** `/webhook/lalamove-eventos` → **Responde 200 na hora**\n\n"
               "> Desde o desligamento do Bitrix24 o webhook oficial da Lalamove é a edge\n"
               "> `lalamove-webhook`, que grava status, histórico, POP e POD. Este fluxo\n"
               "> fica como **ponte opcional**: recebe o evento, normaliza e, quando o\n"
               "> pedido é concluído, aciona o F04 para conferir as provas."),
        webhook("wh", "\U0001F3AF Webhook", [260, 320], "lalamove-eventos"),
        code("me", "\U0001F5FA\uFE0F Map Event", [480, 320], F03_MAP),
        respond("ack", "\u2705 Respond 200", [700, 180], F03_RESPOND),
        no("ifp", "\U0001F9EA Precisa prova?", "n8n-nodes-base.if", 2, [700, 480], {
            "conditions": {"conditions": [{
                "id": "pp",
                "leftValue": "={{ $json.precisa_prova }}",
                "rightValue": True,
                "operator": {"type": "boolean", "operation": "equals"},
            }], "options": {}},
        }),
        no("wp", "\U0001F517 Acionar F04", "n8n-nodes-base.executeWorkflow", 1.2, [920, 380], {
            "source": "database",
            "workflowId": {"__rl": True, "mode": "list", "value": "llm-f04", "cachedResultName": "\U0001F4F8 LLM-F04 — POP/POD Lalamove"},
            "workflowInputs": {"mappingMode": "defineBelow", "value": {}},
            "options": {},
        }),
        code("fin", "\U0001F4CA Fim (sem prova)", [920, 600], F03_FALSE),
    ]
    lig = conns([
        ("\U0001F3AF Webhook", ["\U0001F5FA\uFE0F Map Event"]),
        ("\U0001F5FA\uFE0F Map Event", ["\U0001F9EA Precisa prova?"]),
    ])
    lig.update(ramos([
        ("\U0001F9EA Precisa prova?", "\U0001F517 Acionar F04", 0),
        ("\U0001F9EA Precisa prova?", "\U0001F4CA Fim (sem prova)", 1),
    ]))
    lig["\U0001F5FA\uFE0F Map Event"]["main"].append([])  # ramo sem uso: mantém índices estáveis
    lig["\U0001F3AF Webhook"]["main"].insert(0, [{"node": "\u2705 Respond 200", "type": "main", "index": 0}])
    return fluxo("llm-f03", "\U0001F5FA\uFE0F LLM-F03 — Eventos Lalamove", nos, lig)


# ─────────────────────────────────────────────────────────────────────────────
# F04 — POP / POD
# ─────────────────────────────────────────────────────────────────────────────
F04_REQ = """// POP/POD nao vao mais para o Bitrix (SPA 1690) nem geram comentario de timeline.
// A prova e buscada na Lalamove e gravada pela edge `lalamove-api` action
// `get-order`, que sincroniza `lalamove_stop_proofs` + `lalamove_orders.pod_received`.
const i = $input.first().json;
const b = i.body || i;
const txt = (v) => (typeof v === 'string' ? v.trim() : (v === undefined || v === null ? '' : String(v).trim()));

const orderId = txt(b.orderId) || txt(b.order_id);
if (!orderId) throw new Error('orderId obrigatorio (saida do F02 ou do evento)');

return [{ json: { orderId, _body: JSON.stringify({ action: 'get-order', orderId }) } }];"""

F04_PARSE = """const r = $input.first().json;
if (r && r.error) {
  const msg = typeof r.error === 'string' ? r.error : (r.error.message || JSON.stringify(r.error));
  throw new Error('Falha ao buscar o pedido na Lalamove: ' + msg);
}
const pacote = (r && r.data) || {};
const o = pacote.lalamove || pacote;

const stops = Array.isArray(o.stops) ? o.stops : [];
const prova = (s) => {
  const p = (s && (s.proofOfDelivery || s.proofOfPickup)) || {};
  const feito = !!(p.signature || p.photo || p.recipientName || p.time || (Array.isArray(p.proofs) && p.proofs.length));
  return feito;
};
const pop = stops.length ? prova(stops[0]) : false;
const pod = stops && stops.length > 1 ? prova(stops[stops.length - 1]) : false;

return [{ json: {
  ok: true,
  orderId: o.orderId || $('📥 Parse Input').first().json.orderId,
  status: o.status || '',
  pop_realizado: pop,
  pod_realizado: pod,
  gravado_no_banco: true,
  pedido_referencia: (o.metadata && o.metadata.internalOrderId) || '',
} }];"""

F04_RESPOND = """={{ JSON.stringify({ ok: true, orderId: $json.orderId, status: $json.status,
                        popRealizado: $json.pop_realizado, podRealizado: $json.pod_realizado }) }}"""


def fluxo_f04():
    nos = [
        sticky("s4", [-220, -200],
               "## \U0001F4F8 F04 — POP/POD Lalamove\n"
               "**POST** `/webhook/lalamove-pod` — `{ \"orderId\": \"...\" }`\n\n"
               "> Busca o pedido na Lalamove e confirma POP e POD. A grava\u00e7\u00e3o \u00e9 feita pela\n"
               "> edge `lalamove-api` (action `get-order` → `lalamove_stop_proofs`),\n"
               "> a mesma que o webhook da Lalamove usa. N\u00e3o h\u00e1 mais Bitrix no caminho."),
        webhook("wh", "\U0001F3AF Webhook", [260, 320], "lalamove-pod"),
        code("pi", "\U0001F4E5 Parse Input", [480, 320], F04_REQ),
        http_supabase("go", "\U0001F4E6 Buscar pedido (lalamove-api)", [700, 320], "lalamove-api",
                      "={{ $json._body }}", timeout_ms=30000),
        code("pp", "\U0001F4CA Parse POP+POD", [920, 320], F04_PARSE),
        respond("ok", "\u2705 Respond", [1140, 320], F04_RESPOND),
    ]
    lig = conns([
        ("\U0001F3AF Webhook", ["\U0001F4E5 Parse Input"]),
        ("\U0001F4E5 Parse Input", ["\U0001F4E6 Buscar pedido (lalamove-api)"]),
        ("\U0001F4E6 Buscar pedido (lalamove-api)", ["\U0001F4CA Parse POP+POD"]),
        ("\U0001F4CA Parse POP+POD", ["\u2705 Respond"]),
    ])
    return fluxo("llm-f04", "\U0001F4F8 LLM-F04 — POP/POD Lalamove", nos, lig)