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

Deno.test("123: pedido com POD e metadata carrega os dois, e isPODEnabled=false tambem vai", () => {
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
    metadata: { pedido: "1234" },
  });
  assertEquals(comPod.data.isPODEnabled, false);
  assertEquals(comPod.data.metadata, { pedido: "1234" });
  assertEquals(comPod.data.recipients[0].remarks, "portaria");
  assertEquals(Object.keys(comPod.data).sort(), [
    "isPODEnabled",
    "metadata",
    "quotationId",
    "recipients",
    "sender",
  ]);
});
