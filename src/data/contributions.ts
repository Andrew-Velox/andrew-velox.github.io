// Open source projects I contribute to, shown on the home page.
// Stars, language and the merged-PR count are refreshed from GitHub at build time
// (src/lib/github.ts); the numbers here are the fallback if that fails.

export interface Contribution {
  /** owner/name */
  repo: string;
  /** What the project is; shown as the row's tooltip */
  about: string;
  /** What I did there, in one short line */
  work: string;
  role: string;
  language: string;
  languageColor: string;
  stars: number;
  mergedPrs: number;
}

export const CONTRIBUTIONS: Contribution[] = [
  {
    repo: 'ziex-dev/ziex',
    about: 'Full-stack web framework for Zig, with HTML syntax inside Zig code like JSX',
    work: 'Built the DevTools extension and fixed zx toolchain bugs',
    role: 'Core contributor',
    language: 'Zig',
    languageColor: '#ec915c',
    stars: 456,
    mergedPrs: 28,
  },
  {
    repo: 'o2sh/onefetch',
    about: 'Command-line Git information tool written in Rust',
    work: 'Fixed manifest detection for repos with several manifests',
    role: 'Contributor',
    language: 'Rust',
    languageColor: '#dea584',
    stars: 12108,
    mergedPrs: 1,
  },
];
