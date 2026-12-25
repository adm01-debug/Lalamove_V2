import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { resolverEscrita, vaiParaFila } from "./escritaUapi.ts";

Deno.test("favoritar motorista vira fleet_add_favorite_web", () => {
  assertEquals(resolverEscrita("favorite-driver", { driver_fid: "ABC", driver_action: "add" }), {
    action: "favorite-driver",
    uapi_method: "fleet_add_favorite_web",
    uapi_args: { driver_fid: "ABC" },
  });
});

Deno.test("remover favorito vira fleet_del_favorite_web", () => {
  assertEquals(
    resolverEscrita("favorite-driver", { driver_fid: "ABC", driver_action: "remove" })?.uapi_method,
    "fleet_del_favorite_web",
  );
});

Deno.test("bloquear e desbloquear motorista", () => {
  assertEquals(
    resolverEscrita("block-driver", { driver_fid: "ABC", driver_action: "block" })?.uapi_method,
    "fleet_add_ban",
  );
  assertEquals(
    resolverEscrita("block-driver", { driver_fid: "ABC", driver_action: "unblock" })?.uapi_method,
    "fleet_del_ban",
  );
});

Deno.test("resgatar cupom manda so o codigo", () => {
  assertEquals(resolverEscrita("exchange-coupon", { code: "  PROMO10  " }), {
    action: "exchange-coupon",
    uapi_method: "coupon_exchange_web",
    uapi_args: { exchange_code: "PROMO10" },
  });
});

Deno.test("avaliar motorista preenche os campos que o gateway espera", () => {
  const pedido = resolverEscrita("rate-driver", {
    order_uuid: "o-1",
    driver_fid: "d-1",
    rating: 5,
  });
  assertEquals(pedido?.uapi_method, "user_rating");
  assertEquals(pedido?.uapi_args, {
    order_uuid: "o-1",
    driver_fid: "d-1",
    rating: 5,
    comment_ids: [],
    custom_comment: "",
    op_to_driver: 0,
    msg: "",
  });
});

Deno.test("payload incompleto nao vira pedido na fila", () => {
  assertEquals(resolverEscrita("favorite-driver", { driver_fid: "ABC" }), null);
  assertEquals(resolverEscrita("favorite-driver", { driver_fid: "ABC", driver_action: "x" }), null);
  assertEquals(resolverEscrita("block-driver", { driver_action: "block" }), null);
  assertEquals(resolverEscrita("exchange-coupon", { code: "   " }), null);
  assertEquals(resolverEscrita("rate-driver", { order_uuid: "o", driver_fid: "d" }), null);
});

Deno.test("so as acoes de escrita passam pela fila", () => {
  for (const a of ["favorite-driver", "block-driver", "rate-driver", "exchange-coupon"]) {
    assertEquals(vaiParaFila(a), true, a);
  }
<<<<<<< HEAD
  for (const a of ["list-orders","coupons","wallet-transactions","fleet-favorites"]) {
=======
  for (const a of ["list-orders", "wallet-balance", "coupons", "user-info", "cancel-order"]) {
>>>>>>> origin/claude/fix-lote-edge-front-261217-2145
    assertEquals(vaiParaFila(a), false, a);
  }
});