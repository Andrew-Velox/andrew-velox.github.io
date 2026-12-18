// Hand-picked repositories shown in the GitHub section.
// The descriptions here are the ones shown; stars, forks and language are refreshed from GitHub at build time.

export interface PinnedRepo {
  name: string;
  repo: string;
  description: string;
  language: string;
  languageColor: string;
  stars: number;
  forks?: number;
  url: string;
}

export const PINNED_REPOSITORIES: PinnedRepo[] = [
  {
    name: 'animfetch',
    repo: 'Andrew-Velox/animfetch',
    description: 'Animated terminal system fetch you can work inside. 18 animations, zero dependencies.',
    language: 'Rust',
    languageColor: '#dea584',
    stars: 183,
    forks: 5,
    url: 'https://github.com/Andrew-Velox/animfetch',
  },
  {
    name: 'ziex',
    repo: 'ziex-dev/ziex',
    description: 'Full-stack web framework for Zig. HTML syntax directly within Zig code, just like JSX but for Zig!',
    language: 'Zig',
    languageColor: '#ec915c',
    stars: 456,
    forks: 29,
    url: 'https://github.com/ziex-dev/ziex',
  },
  {
    name: 'codeforces-stats',
    repo: 'Andrew-Velox/codeforces-stats',
    description: 'Codeforces stats cards for your GitHub README, a showcase for competitive programmers.',
    language: 'JavaScript',
    languageColor: '#f1e05a',
    stars: 26,
    forks: 3,
    url: 'https://github.com/Andrew-Velox/codeforces-stats',
  },
  {
    name: 'CF Submission Fetcher',
    repo: 'Andrew-Velox/Codeforces-Submission-Fetcher-Extension',
    description: 'Chrome extension that exports your accepted Codeforces submissions as a README.',
    language: 'JavaScript',
    languageColor: '#f1e05a',
    stars: 20,
    forks: 2,
    url: 'https://github.com/Andrew-Velox/Codeforces-Submission-Fetcher-Extension',
  },
  {
    name: 'awesome-zig-llm',
    repo: 'Andrew-Velox/awesome-zig-llm',
    description: 'Curated list of LLM, machine learning and AI projects built with Zig.',
    language: 'Zig',
    languageColor: '#ec915c',
    stars: 24,
    forks: 4,
    url: 'https://github.com/Andrew-Velox/awesome-zig-llm',
  },
  {
    name: 'rust-user-map',
    repo: 'Andrew-Velox/rust-user-map',
    description: 'A community-driven world map where Rustaceans pin their locations.',
    language: 'Rust',
    languageColor: '#dea584',
    stars: 6,
    forks: 1,
    url: 'https://github.com/Andrew-Velox/rust-user-map',
  },
];
