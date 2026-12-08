// Types minimaux pour lire des fichiers dans les tests (évite @types/node)
declare module "node:fs" {
  export function readFileSync(path: string, encoding: string): string;
}
declare const process: { cwd(): string };
