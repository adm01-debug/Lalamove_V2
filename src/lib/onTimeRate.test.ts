import { describe, expect, it } from "vitest";
import { computeOnTimeRate } from "./onTimeRate";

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
