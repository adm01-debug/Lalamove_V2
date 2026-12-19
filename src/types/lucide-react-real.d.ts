// O wrapper `src/lib/icones-lucide.tsx` importa o pacote real por este
// subcaminho (o specifier `lucide-react` e redirecionado para o wrapper).
// O lucide-react 0.462 nao exporta `LucideIcon`/`LucideProps` no `.d.ts`;
// os tipos vem do wrapper, que e a unica porta de entrada do specifier.
declare module "lucide-react/dist/esm/lucide-react.js" {
  export * from "lucide-react";
  export type { LucideIcon, LucideProps } from "./lib/icones-lucide";
}
