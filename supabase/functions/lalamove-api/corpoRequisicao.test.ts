// Item 123 (AT-05): o corpo enviado a Lalamove passa a ter teste proprio.
// Antes a montagem morava dentro do `index.ts` e um campo errado so aparecia
// em producao. Asserts byte a byte contra a forma que a API v3 documenta.
import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import {
  montarCorpoDeCotacao,
  montarCorpoDePedido,
} from "./corpoRequisicao.ts";

const stops = [
  {
    coordinates: { lat: "-15.7942", lng: "-47.8825" },
    address: "SBN Quadra 1, Brasilia",
  },
  {
    coordinates: { lat: "-15.8100", lng: "-47.9000" },
    address: "SCS Quadra 2, Brasilia",
  },
];

Deno.test("123: cotacao minima leva serviceType, idioma padrao e stops", () => {
  const body = montarCorpoDeCotacao({ serviceType: "LALAGO", stops }, []);
  assertEquals(body, {
    data: { serviceType: "LALAGO", language: "pt_BR", stops },
  });
});

Deno.test("123: cotacao com agendamento, rota otimizada, extras e item", () => {
  const body = montarCorpoDeCotacao({
    serviceType: "VAN",
    language: "en_US",
    scheduleAt: "2026-12-20T09:00:00.000Z",
    isRouteOptimized: false,
    stops,
    item: {
      quantity: "3",
      weight: "5",
      categories: ["DOCUMENTS"],
      handlingInstructions: ["KEEP_UPRIGHT"],
    },
  }, ["PURCHASE_SERVICE"]);
  assertEquals(body, {
    data: {
      serviceType: "VAN",
      language: "en_US",
      stops,
      scheduleAt: "2026-12-20T09:00:00.000Z",
      isRouteOptimized: false,
      specialRequests: ["PURCHASE_SERVICE"],
      item: {
        quantity: "3",
        weight: "5",
        categories: ["DOCUMENTS"],
        handlingInstructions: ["KEEP_UPRIGHT"],
      },
    },
  });
});

Deno.test("123: sem extra limpo, specialRequests nao vai no corpo (nem como lista vazia)", () => {
  const body = montarCorpoDeCotacao({ serviceType: "CAR", stops }, []);
  assertEquals("specialRequests" in body.data, false);
  assertEquals(Object.keys(body.data).sort(), [
    "language",
    "serviceType",
    "stops",
  ]);
});

Deno.test("123: pedido minimo manda so quotationId, sender e recipients", () => {
  const body = montarCorpoDePedido({
    quotationId: "q-1",
    sender: { stopId: "s-1", name: "Promo", phone: "+5561999990000" },
    recipients: [{ stopId: "s-2", name: "Cliente", phone: "+5561988880000" }],
  });
  assertEquals(body, {
    data: {
      quotationId: "q-1",
      sender: { stopId: "s-1", name: "Promo", phone: "+5561999990000" },
      recipients: [{ stopId: "s-2", name: "Cliente", phone: "+5561988880000" }],
    },
  });
});

Deno.test("123: pedido com POD carrega isPODEnabled=false e so o internalOrderId em metadata", () => {
  const comPod = montarCorpoDePedido({
    quotationId: "q-2",
    sender: { stopId: "s-1", name: "Promo", phone: "+5561999990000" },
    recipients: [{
      stopId: "s-2",
      name: "Cliente",
      phone: "+5561988880000",
      remarks: "portaria",
    }],
    isPODEnabled: false,
    metadata: { internalOrderId: "ped-9" },
  });
  assertEquals(comPod.data.isPODEnabled, false);
  assertEquals(comPod.data.metadata, { internalOrderId: "ped-9" });
  assertEquals(comPod.data.recipients[0].remarks, "portaria");
  assertEquals(Object.keys(comPod.data).sort(), [
    "isPODEnabled",
    "metadata",
    "quotationId",
    "recipients",
    "sender",
  ]);
});

Deno.test("E021: metadata com dado interno sai so com internalOrderId", () => {
  // O formulario mandava tudo isto para a Lalamove (contato do fornecedor,
  // quem entrega na coleta, regras de alerta). Nada disso e usado por ela.
  const corpo = montarCorpoDePedido({
    quotationId: "q-3",
    sender: { stopId: "s-1", name: "Promo", phone: "+5561999990000" },
    recipients: [{ stopId: "s-2", name: "Cliente", phone: "+5561988880000" }],
    metadata: {
      internalOrderId: "ped-1",
      supplierContact: "+5561977776666",
      pickupContactName: "Fulano",
      pickupContactPhone: "+5561966665555",
      pickupAddressComponents: "{}",
      deliveryAddressComponents: "{}",
      stalledThresholdMinutes: "15",
      requiresPod: "true",
      autoNotifySupplier: "true",
    },
  });
  assertEquals(corpo.data.metadata, { internalOrderId: "ped-1" });
});

Deno.test("E021: sem campo permitido, metadata nao vai no corpo", () => {
  const corpo = montarCorpoDePedido({
    quotationId: "q-4",
    sender: { stopId: "s-1", name: "Promo", phone: "+5561999990000" },
    recipients: [{ stopId: "s-2", name: "Cliente", phone: "+5561988880000" }],
    metadata: { supplierContact: "+5561977776666" },
  });
  assertEquals("metadata" in corpo.data, false);
});
