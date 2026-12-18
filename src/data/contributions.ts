// Open source projects I contribute to, shown on the home page.
// Stars, language and the merged-PR count are refreshed from GitHub at build time
// (src/lib/github.ts); the numbers here are the fallback if that fails.

export interface Contribution {
  /** owner/name */
  repo: string;
  /** What the project is */
  about: string;
  /** What I did there */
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
    about: 'Full-stack web framework for Zig. HTML syntax within Zig code, just like JSX but for Zig!',
    work: 'Built the Ziex DevTools Chrome extension in Zig, with component inspection, props viewing and search, then fixed zx toolchain bugs and added benchmark suites and deployment templates.',
    role: 'Core contributor',
    language: 'Zig',
    languageColor: '#ec915c',
    stars: 456,
    mergedPrs: 28,
  },
  {
    repo: 'o2sh/onefetch',
    about: 'Command-line Git information tool written in Rust.',
    work: 'Fixed manifest detection so a repo with several manifests (like Cargo.toml and package.json) no longer shows info that depends on filesystem order, with fixture-based tests.',
    role: 'Contributor',
    language: 'Rust',
    languageColor: '#dea584',
    stars: 12108,
    mergedPrs: 1,
  },
];
