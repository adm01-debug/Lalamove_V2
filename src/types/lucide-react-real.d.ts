// O wrapper `src/lib/icones-lucide.tsx` importa o pacote real por este
// subcaminho (o specifier `lucide-react` e redirecionado para o wrapper).
// Os tipos sao os mesmos do pacote: esta declaracao so aponta para eles.
declare module "lucide-react/dist/esm/lucide-react.js" {
  export * from "lucide-react";
}
