export declare const PLACEHOLDERS: readonly string[];

export interface ValoresServiceWorker {
  buildId: string;
  hostsExatos?: readonly string[];
  hostsSufixos?: readonly string[];
  hostsPrefixos?: readonly string[];
}

export declare function renderServiceWorker(fonte: string, valores: ValoresServiceWorker): string;

export declare function writeServiceWorker(opcoes: {
  raiz: string;
  distDir?: string;
  publicDir?: string;
  valores: ValoresServiceWorker;
}): string;

export declare function serviceWorkerPlugin(valores: ValoresServiceWorker): {
  name: string;
  apply: "serve";
  configResolved(config: { root: string; build: { outDir: string } }): void;
  configureServer(server: unknown): void;
  configurePreviewServer(server: unknown): void;
};

export declare function serviceWorkerBuildPlugin(valores?: ValoresServiceWorker): {
  name: string;
  apply: "build";
  configResolved(config: { root: string; build: { outDir: string } }): void;
  closeBundle(): void;
};
