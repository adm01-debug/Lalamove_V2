import { describe, it, expect } from "vitest";
import { computeOnTimeRate, isOnTime, isOnTimeMeasurable, onTimeRate } from "./onTimeRate";

const order = (status: string, est: string | null, act: string | null) => ({
  status,
  estimated_delivery: est,
  actual_delivery: act,
});

describe("computeOnTimeRate", () => {
  it("devolve null sem entrega concluida ou sem hora real", () => {
    expect(computeOnTimeRate([])).toBeNull();
    expect(computeOnTimeRate([order("ON_GOING", "2026-01-01T10:00:00Z", null)])).toBeNull();
    expect(computeOnTimeRate([order("COMPLETED", null, "2026-01-01T10:00:00Z")])).toBeNull();
  });

  it("calcula sobre as entregas mensuraveis", () => {
    expect(
      computeOnTimeRate([
        order("COMPLETED", "2026-01-01T10:00:00Z", "2026-01-01T09:00:00Z"),
        order("COMPLETED", "2026-01-01T10:00:00Z", "2026-01-01T11:00:00Z"),
        order("COMPLETED", "2026-01-01T10:00:00Z", "2026-01-01T10:00:00Z"),
      ])
    ).toBe(67);
    expect(
      computeOnTimeRate([order("COMPLETED", "2026-01-01T10:00:00Z", "2026-01-01T11:00:00Z")])
    ).toBe(0);
  });
});

describe("onTimeRate", () => {
  it("pedido entregue sem prazo registrado nao vira 'no prazo'", () => {
    const r = onTimeRate([order("COMPLETED", null, "2026-01-01T12:00:00Z")]);
    expect(r.rate).toBeNull();
    expect(r.measured).toBe(0);
    expect(r.unmeasured).toBe(1);
  });

  it("usa scheduled_at quando nao ha estimated_delivery", () => {
    expect(
      isOnTime({ status: "COMPLETED", actual_delivery: "2026-01-01T12:00:00Z", scheduled_at: "2026-01-01T11:00:00Z" })
    ).toBe(false);
    expect(
      isOnTime({ status: "COMPLETED", actual_delivery: "2026-01-01T12:00:00Z", scheduled_at: "2026-01-01T13:00:00Z" })
    ).toBe(true);
  });

  it("sem prazo e sem status usa o sinal de delay_minutes", () => {
    expect(isOnTime({ actual_delivery: "2026-01-01T12:00:00Z", delay_minutes: 0 })).toBe(true);
    expect(isOnTime({ actual_delivery: "2026-01-01T12:00:00Z", delay_minutes: 9 })).toBe(false);
  });

  it("pedido ainda nao entregue nunca e mensuravel", () => {
    expect(isOnTimeMeasurable({ estimated_delivery: "2026-01-01T13:00:00Z" })).toBe(false);
  });
});
