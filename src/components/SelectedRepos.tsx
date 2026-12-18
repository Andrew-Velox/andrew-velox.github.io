import { ArrowUpRight, GitFork, Star } from 'lucide-react';
import { SiGithub } from 'react-icons/si';
import { PINNED_REPOSITORIES } from '../data/repos';
import { getRepoStats } from '../lib/github';

const compact = new Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 1 });
const count = (n: number) => compact.format(n).toLowerCase();

// Server component (no 'use client'): rendered at build time, so the numbers are fetched once per build.
export default async function SelectedRepos({ user }: { user: string }) {
  const repos = await getRepoStats(PINNED_REPOSITORIES);
  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-3">
        <h3 className="flex min-w-0 items-center gap-3 font-serif text-xl italic text-white sm:text-2xl">
          <GitFork className="h-5 w-5 shrink-0 text-white/80" aria-hidden />
          Selected repositories
        </h3>
        <a
          href={`https://github.com/${user}?tab=repositories`}
          target="_blank"
          rel="noopener noreferrer"
          className="group/all inline-flex items-center gap-2 rounded-lg border border-white/10 bg-black/25 px-3 py-2 font-mono text-xs text-white/90 transition-colors hover:border-white/25 hover:bg-white/5"
        >
          <SiGithub className="h-4 w-4" aria-hidden />
          All repositories
          <ArrowUpRight
            className="h-3.5 w-3.5 text-white/50 transition-[transform,color] group-hover/all:-translate-y-0.5 group-hover/all:translate-x-0.5 group-hover/all:text-white"
            aria-hidden
          />
        </a>
      </div>

      <ul className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {repos.map((r) => {
          const [owner] = r.repo.split('/');
          // Someone else's project gets its owner in front, like on GitHub
          const external = owner.toLowerCase() !== user.toLowerCase();
          return (
            <li key={r.repo} className="min-w-0">
              <a
                href={r.url}
                target="_blank"
                rel="noopener noreferrer"
                className="group relative flex h-full flex-col overflow-hidden rounded-xl border border-white/10 bg-black/25 p-5 shadow-[inset_0_1px_0_rgba(255,255,255,0.04)] transition-colors duration-300 hover:border-white/20 hover:bg-white/[0.035] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white/60"
              >
                {/* On hover the top edge lights up in the language's colour, with a soft wash below it */}
                <span
                  aria-hidden
                  className="pointer-events-none absolute inset-x-6 top-0 h-px opacity-0 transition-opacity duration-300 group-hover:opacity-100"
                  style={{ background: `linear-gradient(90deg, transparent, ${r.languageColor}, transparent)` }}
                />
                <span
                  aria-hidden
                  className="pointer-events-none absolute -top-14 left-1/2 h-20 w-2/3 -translate-x-1/2 rounded-full opacity-0 blur-2xl transition-opacity duration-300 group-hover:opacity-[0.14]"
                  style={{ backgroundColor: r.languageColor }}
                />

                <div className="relative flex items-start justify-between gap-4">
                  <h4 className="min-w-0 truncate text-[15px] font-medium leading-6 text-white">
                    {external && <span className="text-white/40">{owner} / </span>}
                    {r.name}
                  </h4>
                  <span className="inline-flex shrink-0 items-center gap-1 font-mono text-xs leading-6 tabular-nums text-white/70">
                    <Star className="h-3.5 w-3.5 text-white/45" strokeWidth={1.5} aria-hidden />
                    {count(r.stars)}
                    <span className="sr-only">stars</span>
                  </span>
                </div>

                <p className="relative mt-2 line-clamp-2 min-h-12 text-sm leading-6 text-white/55">{r.description}</p>

                <div className="relative mt-5 flex items-center justify-between gap-4 border-t border-white/[0.06] pt-4 font-mono text-xs leading-5 text-white/45">
                  <div className="flex min-w-0 items-center gap-4">
                    <span className="inline-flex min-w-0 items-center gap-1.5">
                      <span className="h-2 w-2 shrink-0 rounded-full" style={{ backgroundColor: r.languageColor }} />
                      <span className="truncate">{r.language}</span>
                    </span>
                    <span className="inline-flex items-center gap-1 tabular-nums">
                      <GitFork className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden />
                      {count(r.forks ?? 0)}
                      <span className="sr-only">forks</span>
                    </span>
                  </div>
                  <ArrowUpRight
                    className="h-4 w-4 shrink-0 text-white/30 transition-[transform,color] duration-300 group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-white"
                    strokeWidth={1.5}
                    aria-hidden
                  />
                </div>
              </a>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
