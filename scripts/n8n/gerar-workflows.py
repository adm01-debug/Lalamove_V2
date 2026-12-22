#!/usr/bin/env python3
"""Regenera n8n/workflows/f00..f04 e bundle-import.json sem Bitrix24.

Substituto do Bitrix24 (SPA 1690) nos fluxos Lalamove:
  - cotacao -> edge `lalamove-api` action `quotation` (grava `lalamove_quotations`)
  - pedido  -> edge `lalamove-api` action `order`     (grava `lalamove_orders` + `lalamove_stops`)
  - eventos -> edge `lalamove-webhook` (status, historico, POP/POD)
  - POP/POD -> edge `lalamove-api` action `get-order` (fallback do webhook)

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
    return no(id_, "nota", "n8n-nodes-base.stickyNote", 1, pos,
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


def conns(pares):
    """pares: [(origem, [destinos])] -> cada origem com um unico ramo de saida."""
    tabela = {}
    for origem, destinos in pares:
        ramo = [{"node": d, "type": "main", "index": 0} for d in destinos]
        tabela.setdefault(origem, []).append(ramo)
    return {o: {"main": r} for o, r in tabela.items()}


def ramos(pares):
    """pares: [(origem, destino, indice_do_ramo)] -> para nos IF/Switch."""
    tabela = {}
    for origem, destino, indice in pares:
        lista = tabela.setdefault(origem, [])
        while len(lista) <= indice:
            lista.append([])
        lista[indice].append({"node": destino, "type": "main", "index": 0})
    return {o: {"main": r} for o, r in tabela.items()}


def fluxo(id_, nome, nos, ligacoes):
    return {"id": id_, "name": nome, "active": True, "nodes": nos,
            "connections": ligacoes, "settings": SETTINGS, "meta": {}}

# ===========================================================================
# F01 - Cotacao
# ===========================================================================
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
const r0 = $('GEO-COLETA').first().json;
const r1 = $('GEO-ENTREGA').first().json;
if (r0 && r0.error) throw new Error('Geocode coleta falhou: ' + (r0.error.message || JSON.stringify(r0).slice(0, 200)));
if (r1 && r1.error) throw new Error('Geocode entrega falhou: ' + (r1.error.message || JSON.stringify(r1).slice(0, 200)));
const c0 = Array.isArray(r0) ? r0[0] : null;
const c1 = Array.isArray(r1) ? r1[0] : null;
if (!c0 || !c0.location) throw new Error('Geocode coleta falhou: ' + JSON.stringify(r0).slice(0, 200));
if (!c1 || !c1.location) throw new Error('Geocode entrega falhou: ' + JSON.stringify(r1).slice(0, 200));

const p = $('PARSE').first().json;

// Telefones que a automacao antiga mandava crus viram E.164 (+55...).
function e164(bruto) {
  const digitos = String(bruto || '').replace(/[^0-9]/g, '');
  if (!digitos) return '';
  const nacional = digitos.startsWith('55') && digitos.length >= 12 ? digitos.slice(2) : digitos;
  if (nacional.length < 10 || nacional.length > 11) return '';
  return '+55' + nacional;
}

// vehicle_id (numerico) / serviceType (v3) -> serviceType da Lalamove.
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
  throw new Error('Lalamove recusou a cotacao: ' + msg);
}
const q = (r && r.data) || {};
if (!q.quotationId) throw new Error('Sem quotationId: ' + JSON.stringify(r).slice(0, 300));

const stops = Array.isArray(q.stops) ? q.stops : [];
const pb = q.priceBreakdown || {};
const dist = q.distance && q.distance.value ? (Number(q.distance.value) / 1000).toFixed(1) + ' km' : '';
const tempo = q.duration && q.duration.value ? Math.round(Number(q.duration.value) / 60) + ' min' : '';

return [{ json: {
  pedido_referencia: $('PARSE').first().json.pedido_referencia,
  service_type: $('BUILD').first().json.service_type,
  quotation_id: q.quotationId,
  stop_coleta: stops[0] ? stops[0].stopId || '' : '',
  stop_entrega: stops.length > 1 ? stops[stops.length - 1].stopId || '' : '',
  total: pb.total !== undefined ? String(pb.total) : '',
  currency: pb.currency || 'BRL',
  distancia: dist,
  tempo,
  expires_at: q.expiresAt || '',
  _tels: $('BUILD').first().json._tels,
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
  await this.helpers.httpRequest({
    method: 'POST',
    url: SUPABASE + '/rest/v1/rpc/lalamove_api_gravar_cotacao_ref',
    headers: HEADERS,
    body: {
      p_quotation_id: d.quotation_id,
      p_pedido_referencia: d.pedido_referencia || null,
      p_tel_coleta: tels.coleta || null,
      p_tel_entrega: tels.entrega || null,
      p_service_type: d.service_type || null,
    },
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
    notas = [
        ("F01 - Cotacao Lalamove\\n**POST** `/webhook/lalamove-cotacao`\\n\\n"
         "**Envia:** origem, destino, contatos, veiculo -> **Recebe:** quotationId, stopIds, preco\\n\\n"
         "> Grava em `lalamove_quotations` pela edge `lalamove-api` (action `quotation`).\\n"
         "> n8n -> Settings -> Variables: `SUPABASE_SERVICE_ROLE_KEY` (geocode via `geo-gateway`)."),
    ]
    nos = [
        sticky("s1", [-220, -200], notas[0]),
        webhook("wh", "WEBHOOK", [260, 320], "lalamove-cotacao"),
        code("p1", "PARSE", [480, 320], F01_PARSE),
        http_supabase("g0", "GEO-COLETA", [700, 180], "geo-gateway",
                      "={{ JSON.stringify({ action: 'geocode', address: $json.end_coleta, country: 'BR', language: 'pt-BR', limit: 1 }) }}"),
        http_supabase("g1", "GEO-ENTREGA", [700, 460], "geo-gateway",
                      "={{ JSON.stringify({ action: 'geocode', address: $json.end_entrega, country: 'BR', language: 'pt-BR', limit: 1 }) }}"),
        code("bp", "BUILD", [920, 320], F01_BUILD),
        http_supabase("rq", "COTAR", [1140, 320], "lalamove-api",
                      "={{ $json._body }}", timeout_ms=30000),
        code("pq", "PARSE-QUOTE", [1360, 320], F01_PARSE_QUOTE),
        code("tr", "GUARDAR-REF", [1580, 320], F01_TEL),
        respond("ok", "RESPOND", [1800, 320], F01_RESPOND),
    ]
    lig = conns([
        ("WEBHOOK", ["PARSE"]),
        ("PARSE", ["GEO-COLETA", "GEO-ENTREGA"]),
        ("GEO-COLETA", ["BUILD"]),
        ("GEO-ENTREGA", ["BUILD"]),
        ("BUILD", ["COTAR"]),
        ("COTAR", ["PARSE-QUOTE"]),
        ("PARSE-QUOTE", ["GUARDAR-REF"]),
        ("GUARDAR-REF", ["RESPOND"]),
    ])
    return fluxo("llm-f01", "LLM-F01 - Cotacao Lalamove", nos, lig)


# ===========================================================================
# F02 - Pedido
# ===========================================================================
F02_REF = """// Le a cotacao (lalamove_quotations, gravada pelo F01 via lalamove-api) e a
// referencia que o F01 guardou em lalamove_cotacao_ref. Substitui o `crm.item.get`.
const i = $input.first().json;
const b = i.body || i;
const txt = (v) => (typeof v === 'string' ? v.trim() : (v === undefined || v === null ? '' : String(v).trim()));

const quotation_id = txt(b.quotation_id);
const pedido_referencia = txt(b.pedido_referencia);
if (!quotation_id && !pedido_referencia) {
  throw new Error('Informe quotation_id (saida do F01) ou pedido_referencia');
}

const base = SUPABASE + '/rest/v1';
const pedir = async (caminho) => {
  const resp = await this.helpers.httpRequest({
    method: 'GET', url: base + caminho, headers: HEADERS, json: true,
    timeout: 10000, ignoreHttpStatusErrors: true,
  });
  return Array.isArray(resp) ? resp : [];
};

const filtro = quotation_id
  ? 'quotation_id=eq.' + encodeURIComponent(quotation_id)
  : 'pedido_referencia=eq.' + encodeURIComponent(pedido_referencia) + '&order=created_at.desc';
const cotacoes = await pedir('/lalamove_quotations?' + filtro + '&select=*&limit=1');
if (!cotacoes.length) {
  throw new Error('Cotacao nao encontrada em lalamove_quotations (' + (quotation_id || pedido_referencia) + '). Rode o F01 primeiro.');
}
const cot = cotacoes[0];

if (cot.expires_at && Date.parse(cot.expires_at) <= Date.now()) {
  throw new Error('Cotacao ' + cot.quotation_id + ' venceu em ' + cot.expires_at + '. Cote novamente (F01).');
}

const refs = await pedir('/lalamove_cotacao_ref?quotation_id=eq.' + encodeURIComponent(cot.quotation_id) + '&select=*&limit=1');
const ref = refs[0] || {};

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

F02_BUILD = """const d = $('LER-COTACAO').first().json;

function e164(bruto) {
  const digitos = String(bruto || '').replace(/[^0-9]/g, '');
  if (!digitos) return '';
  const nacional = digitos.startsWith('55') && digitos.length >= 12 ? digitos.slice(2) : digitos;
  if (nacional.length < 10 || nacional.length > 11) return '';
  return '+55' + nacional;
}

const telColeta = e164(d.tel_coleta);
const telDest = e164(d.tel_dest);
if (!telColeta) throw new Error('tel_coleta obrigatorio para criar o pedido (ex.: +5511999998888)');
if (!telDest) throw new Error('tel_dest obrigatorio para criar o pedido (ex.: +5511999998888)');

// A edge revalida preco e, se a cotacao venceu, recota sozinha.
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

return [{ json: {
  pedido_referencia: d.pedido_referencia,
  quotation_id: d.quotation_id,
  _body: JSON.stringify(corpo),
} }];"""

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
  pedido_referencia: $('LER-COTACAO').first().json.pedido_referencia,
  quotation_id: $('LER-COTACAO').first().json.quotation_id,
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
    nota = ("F02 - Pedido Lalamove\\n**POST** `/webhook/lalamove-pedido`\\n\\n"
            "**Envia:** `quotation_id` (ou `pedido_referencia`) -> **Recebe:** orderId, link de acompanhamento\\n\\n"
            "> Le a cotacao em `lalamove_quotations` e cria o pedido pela edge `lalamove-api`\\n"
            "> (action `order`), que grava em `lalamove_orders` e `lalamove_stops`.")
    nos = [
        sticky("s2", [-220, -200], nota),
        webhook("wh", "WEBHOOK", [260, 320], "lalamove-pedido"),
        code("lr", "LER-COTACAO", [480, 320], F02_REF),
        code("bo", "BUILD", [700, 320], F02_BUILD),
        http_supabase("po", "CRIAR-PEDIDO", [920, 320], "lalamove-api",
                      "={{ $json._body }}", timeout_ms=30000),
        code("p2", "PARSE-ORDER", [1140, 320], F02_PARSE),
        respond("ok", "RESPOND", [1360, 320], F02_RESPOND),
    ]
    lig = conns([
        ("WEBHOOK", ["LER-COTACAO"]),
        ("LER-COTACAO", ["BUILD"]),
        ("BUILD", ["CRIAR-PEDIDO"]),
        ("CRIAR-PEDIDO", ["PARSE-ORDER"]),
        ("PARSE-ORDER", ["RESPOND"]),
    ])
    return fluxo("llm-f02", "LLM-F02 - Pedido Lalamove", nos, lig)


# ===========================================================================
# F03 - Eventos / rastreamento
# ===========================================================================
F03_MAP = """// Normaliza o evento da Lalamove. Substitui o mapeamento para os estagios do
// Bitrix (PREPARATION/IN_PROCESS/WON/LOSE): o status agora vive em
// `lalamove_orders.status` + `lalamove_status_history`, gravados pela edge
// `lalamove-webhook`, que e a URL oficial registrada na Lalamove.
const i = $input.first().json;
const b = i.body || i;
const dados = (b && b.data && typeof b.data === 'object') ? b.data : b;

const txt = (v) => (typeof v === 'string' ? v.trim() : (v === undefined || v === null ? '' : String(v).trim()));

const orderId = txt(dados.orderId) || txt(dados.order_id);
if (!orderId) throw new Error('Evento sem orderId: ' + JSON.stringify(b).slice(0, 200));

const event = (txt(dados.status) || txt(dados.event) || '').toUpperCase();
const eventId = txt(dados.eventId) || txt(dados.event_id);

// POP/POD chegam no fim da entrega; o F04 confirma pela API.
const precisaProva = ['COMPLETED', 'DELIVERED'].indexOf(event) >= 0;

return [{ json: {
  orderId,
  event,
  eventId,
  precisa_prova: precisaProva,
  recebido_em: new Date().toISOString(),
} }];"""

F03_FALSE = """return [{ json: { ok: true, orderId: $json.orderId, event: $json.event, acao: 'sem prova a confirmar' } }];"""

F03_RESPOND = """={{ JSON.stringify({ ok: true, orderId: $json.orderId, event: $json.event }) }}"""


def fluxo_f03():
    nota = ("F03 - Eventos / rastreamento Lalamove\\n"
            "**POST** `/webhook/lalamove-eventos` -> **Responde 200 na hora**\\n\\n"
            "> Desde o desligamento do Bitrix24 o webhook oficial da Lalamove e a edge\\n"
            "> `lalamove-webhook`, que grava status, historico, POP e POD. Este fluxo\\n"
            "> fica como ponte opcional: recebe o evento, normaliza e, quando o pedido\\n"
            "> e concluido, aciona o F04 para conferir as provas.")
    nos = [
        sticky("s3", [-220, -200], nota),
        webhook("wh", "WEBHOOK", [260, 320], "lalamove-eventos"),
        code("me", "MAP-EVENT", [480, 320], F03_MAP),
        no("ifp", "PRECISA-PROVA", "n8n-nodes-base.if", 2, [700, 320], {
            "conditions": {"conditions": [{
                "id": "pp",
                "leftValue": "={{ $json.precisa_prova }}",
                "rightValue": True,
                "operator": {"type": "boolean", "operation": "equals"},
            }], "options": {}},
        }),
        respond("ack", "RESPOND-200", [920, 200], F03_RESPOND),
        no("wp", "ACIONAR-F04", "n8n-nodes-base.executeWorkflow", 1.2, [920, 440], {
            "source": "database",
            "workflowId": {"__rl": True, "mode": "list", "value": "llm-f04",
                           "cachedResultName": "LLM-F04 - POP/POD Lalamove"},
            "workflowInputs": {"mappingMode": "defineBelow", "value": {}},
            "options": {},
        }),
        code("fin", "FIM", [1140, 440], F03_FALSE),
    ]
    lig = conns([
        ("WEBHOOK", ["MAP-EVENT"]),
        ("MAP-EVENT", ["PRECISA-PROVA"]),
        ("ACIONAR-F04", ["FIM"]),
    ])
    lig.update(ramos([
        ("PRECISA-PROVA", "RESPOND-200", 0),
        ("PRECISA-PROVA", "ACIONAR-F04", 1),
    ]))
    return fluxo("llm-f03", "LLM-F03 - Eventos Lalamove", nos, lig)


# ===========================================================================
# F04 - POP / POD
# ===========================================================================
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
  return !!(p.signature || p.photo || p.recipientName || p.time || (Array.isArray(p.proofs) && p.proofs.length));
};
const pop = stops.length > 0 ? prova(stops[0]) : false;
const pod = stops.length > 1 ? prova(stops[stops.length - 1]) : false;

return [{ json: {
  ok: true,
  orderId: o.orderId || $('PARSE-INPUT').first().json.orderId,
  status: o.status || '',
  pop_realizado: pop,
  pod_realizado: pod,
  gravado_no_banco: true,
  pedido_referencia: (o.metadata && o.metadata.internalOrderId) || '',
} }];"""

F04_RESPOND = """={{ JSON.stringify({
  ok: true,
  orderId: $json.orderId,
  status: $json.status,
  popRealizado: $json.pop_realizado,
  podRealizado: $json.pod_realizado,
}) }}"""


def fluxo_f04():
    nota = ("F04 - POP/POD Lalamove\\n"
            "**POST** `/webhook/lalamove-pod` - orderId no corpo\\n\\n"
            "> Busca o pedido na Lalamove e confirma POP e POD. A gravacao e feita pela\\n"
            "> edge `lalamove-api` (action `get-order` -> `lalamove_stop_proofs`), a mesma\\n"
            "> que o webhook da Lalamove usa. Nao ha mais Bitrix no caminho.")
    nos = [
        sticky("s4", [-220, -200], nota),
        webhook("wh", "WEBHOOK", [260, 320], "lalamove-pod"),
        code("pi", "PARSE-INPUT", [480, 320], F04_REQ),
        http_supabase("go", "BUSCAR-PEDIDO", [700, 320], "lalamove-api",
                      "={{ $json._body }}", timeout_ms=30000),
        code("pp", "PARSE-POP-POD", [920, 320], F04_PARSE),
        respond("ok", "RESPOND", [1140, 320], F04_RESPOND),
    ]
    lig = conns([
        ("WEBHOOK", ["PARSE-INPUT"]),
        ("PARSE-INPUT", ["BUSCAR-PEDIDO"]),
        ("BUSCAR-PEDIDO", ["PARSE-POP-POD"]),
        ("PARSE-POP-POD", ["RESPOND"]),
    ])
    return fluxo("llm-f04", "LLM-F04 - POP/POD Lalamove", nos, lig)


# ===========================================================================
# F00 - Bootstrap
# ===========================================================================
BOOTSTRAP = """// Bootstrap dos fluxos LLM-F00..F04 dentro do proprio n8n.
// Antes: exigia N8N_API_KEY + B24_TOKEN (os fluxos falavam direto com o Bitrix24).
// Agora: as edges `lalamove-api`, `lalamove-webhook` e `geo-gateway` substituem o
// Bitrix, entao basta criar/atualizar os workflows.
const vars = (typeof $vars !== 'undefined' && $vars) || (typeof $env !== 'undefined' ? $env : {});
const API_KEY = vars.N8N_API_KEY || '';
const SUPA_KEY = vars.SUPABASE_SERVICE_ROLE_KEY || '';
const API_URL = (vars.N8N_API_URL || 'https://n8n.atomicabr.com.br/api/v1').replace(/\\/+$/, '');

if (!API_KEY) throw new Error('Variavel N8N_API_KEY nao configurada em Settings > Variables');
if (!SUPA_KEY) throw new Error('Variavel SUPABASE_SERVICE_ROLE_KEY nao configurada em Settings > Variables');

const FLOWS = __FLOWS__;

const H = { 'X-N8N-API-KEY': API_KEY, 'Content-Type': 'application/json' };
const api = async (metodo, caminho, corpo) => await this.helpers.httpRequest({
  method: metodo,
  url: API_URL + caminho,
  headers: H,
  body: corpo,
  json: true,
  timeout: 60000,
  ignoreHttpStatusErrors: true,
});

const existentes = await api('GET', '/workflows?limit=250');
const lista = (existentes && (existentes.data || existentes)) || [];
const porNome = {};
for (const w of (Array.isArray(lista) ? lista : [])) porNome[w.name] = w;

const summary = [];
const webhooks = [];
for (const f of FLOWS) {
  const corpo = { name: f.name, nodes: f.nodes, connections: f.connections, settings: f.settings };
  const atual = porNome[f.name];
  let id = atual && atual.id;
  if (id) {
    await api('PUT', '/workflows/' + id, corpo);
    summary.push({ fluxo: f.name, acao: 'ATUALIZADO', id });
  } else {
    const novo = await api('POST', '/workflows', corpo);
    const criado = (novo && (novo.data || novo)) || {};
    id = criado.id;
    if (!id) throw new Error('n8n nao devolveu id para ' + f.name + ': ' + JSON.stringify(novo).slice(0, 300));
    summary.push({ fluxo: f.name, acao: 'CRIADO', id });
  }
  await api('PATCH', '/workflows/' + id, { active: true });
  for (const n of f.nodes) {
    if (n.type === 'n8n-nodes-base.webhook') {
      webhooks.push({ fluxo: f.name, metodo: 'POST',
                      url: 'https://webhook.atomicabr.com.br/webhook/' + n.parameters.path });
    }
  }
}

const next_steps = [
  'Registrar o webhook oficial na Lalamove: POST /functions/v1/lalamove-api com {"action":"set-webhook","url":"https://iecgydonctmabiijadsf.supabase.co/functions/v1/lalamove-webhook"}',
  'Conferir em Settings > Variables que SUPABASE_SERVICE_ROLE_KEY existe e que a RPC lalamove_api_gravar_cotacao_ref foi aplicada (migration 20261222120000)',
  'Disparar uma cotacao e um pedido reais e acompanhar em lalamove_quotations / lalamove_orders',
];

return [{ json: { summary, webhooks, next_steps } }];"""


def fluxo_f00(js):
    nota = ("F00 - Bootstrap\\n"
            "Cria/atualiza e ativa **F01..F04** no n8n.\\n\\n"
            "> Precisa de `N8N_API_KEY` e `SUPABASE_SERVICE_ROLE_KEY` em Settings -> Variables.\\n"
            "> Nao usa mais `B24_TOKEN` (Bitrix24 descomissionado).")
    nos = [
        sticky("s0", [-220, -200], nota),
        webhook("wh", "WEBHOOK", [260, 320], "lalamove-bootstrap"),
        code("bs", "BOOTSTRAP", [480, 320], js),
        respond("ok", "RESPOND", [700, 320], "={{ JSON.stringify($json) }}"),
    ]
    lig = conns([("WEBHOOK", ["BOOTSTRAP"]), ("BOOTSTRAP", ["RESPOND"])])
    return fluxo("llm-f00", "LLM-F00 - Bootstrap Lalamove", nos, lig)


# ===========================================================================
# Saida
# ===========================================================================
def salvar(nome, dados):
    caminho = os.path.join(SAIDA, nome)
    with open(caminho, "w", encoding="utf-8") as fh:
        json.dump(dados, fh, ensure_ascii=False, indent=2)
        fh.write("\n")
    print("escrito", nome, os.path.getsize(caminho), "bytes")


def main():
    f01, f02, f03, f04 = fluxo_f01(), fluxo_f02(), fluxo_f03(), fluxo_f04()
    js = BOOTSTRAP.replace("__FLOWS__", json.dumps([f01, f02, f03, f04], ensure_ascii=False))
    f00 = fluxo_f00(js)
    for nome, dados in [("f00-bootstrap", f00), ("f01-cotacao", f01), ("f02-pedido", f02),
                        ("f03-rastreamento", f03), ("f04-pop-pod", f04)]:
        salvar(nome + ".json", dados)
    salvar("bundle-import.json", {
        "versao": "2026-12-sem-bitrix",
        "descricao": ("Importa F00..F04 no n8n. Sem Bitrix24: cotacao e pedido usam a edge "
                      "lalamove-api; eventos e POP/POD usam lalamove-webhook e get-order."),
        "workflows": [f00, f01, f02, f03, f04],
    })


if __name__ == "__main__":
    main()
