/** `aal2` so entra quando o JWT realmente carrega o nivel; o resto e registrado como aal1. */
export function aalFromClaim(claim: string | undefined): "aal1" | "aal2" {
  return claim === "aal2" ? "aal2" : "aal1";
}