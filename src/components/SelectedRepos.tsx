import { ArrowUpRight, GitFork, Star } from 'lucide-react';
import { SiGithub } from 'react-icons/si';
import Glyph from './ui/Glyph';
import { PINNED_REPOSITORIES } from '../data/repos';
import { getRepoStats } from '../lib/github';

const compact = new Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 1 });
const short = (n: number) => compact.format(n).toLowerCase();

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
          className="group/all inline-flex h-8 items-center gap-2 rounded-lg border border-white/10 bg-black/25 px-3 font-mono text-xs text-white/90 transition-colors duration-150 hover:border-white/20 hover:bg-white/5"
        >
          <SiGithub className="h-4 w-4" aria-hidden />
          All repositories
          <ArrowUpRight className="h-3.5 w-3.5 text-white/40 transition-colors duration-150 group-hover/all:text-white" strokeWidth={1.5} aria-hidden />
        </a>
      </div>

      <ul className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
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
                className="group flex h-full flex-col rounded-xl border border-white/[0.08] bg-black/25 p-5 transition-colors duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] hover:border-white/15 hover:bg-white/[0.04] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white/60"
              >
                <div className="flex items-center justify-between gap-4">
                  <h4 className="min-w-0 truncate text-[15px] font-medium leading-6 text-white">
                    {external && <span className="text-white/45">{owner}/</span>}
                    {r.name}
                  </h4>
                  <Glyph icon={Star} value={short(r.stars)} label="stars" className="shrink-0 text-xs text-white/70" />
                </div>

                <p className="mt-2 line-clamp-2 min-h-12 text-sm leading-6 text-white/55">{r.description}</p>

                <div className="mt-4 flex items-center gap-4 text-xs leading-4 text-white/40">
                  <span className="inline-flex min-w-0 items-center gap-1.5 font-mono">
                    <span className="h-2 w-2 shrink-0 rounded-full" style={{ backgroundColor: r.languageColor }} aria-hidden />
                    <span className="truncate">{r.language}</span>
                  </span>
                  <Glyph icon={GitFork} value={short(r.forks ?? 0)} label="forks" />
                  <ArrowUpRight
                    className="ml-auto h-4 w-4 shrink-0 text-white/25 transition-colors duration-150 group-hover:text-white"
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
