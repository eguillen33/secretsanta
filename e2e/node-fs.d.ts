// Minimal typing for the e2e tests; the project doesn't depend on @types/node
declare module 'node:fs' {
  export function readFileSync(path: string, encoding: 'utf8'): string;
  const fs: { readFileSync: typeof readFileSync };
  export default fs;
}
