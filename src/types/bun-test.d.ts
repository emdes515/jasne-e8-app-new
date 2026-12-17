/** Minimalne typy dla `bun:test` (runner testów) — tylko to, czego używają testy. */
declare module 'bun:test' {
  export const mock: {
    module(moduleName: string, factory: () => Record<string, unknown>): void;
  };
}
