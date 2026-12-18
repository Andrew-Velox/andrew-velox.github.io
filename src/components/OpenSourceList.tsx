import { ArrowUpRight, GitMerge, Star } from 'lucide-react';
import FadeIn from './FadeIn';
import { CONTRIBUTIONS } from '../data/contributions';
import { getContributionStats } from '../lib/github';

const compact = new Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 1 });
const stars = (n: number) => compact.format(n).toLowerCase();

/** Merged PRs in GitHub's merged-purple, toned down to sit beside the Activities badges */
function MergedBadge({ count }: { count: number }) {
  return (
    <span className="inline-flex h-7 shrink-0 items-center gap-1.5 rounded-full border border-violet-300/25 bg-violet-300/[0.07] px-3 font-mono text-[13px] leading-none tabular-nums text-violet-200 shadow-[inset_0_1px_0_rgba(196,181,253,0.16)] transition-colors group-hover:border-violet-300/40 group-hover:bg-violet-300/[0.11]">
      <GitMerge className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden />
      {count}
      <span className="text-violet-200/55">merged</span>
    </span>
  );
}

// Server component: the numbers are fetched once per build, like Selected repositories.
export default async function OpenSourceList({ user }: { user: string }) {
  const list = await getContributionStats(user, CONTRIBUTIONS);
  const totalMerged = list.reduce((sum, c) => sum + c.mergedPrs, 0);

  return (
    <div>
      <p className="mt-3 font-mono text-xs tabular-nums text-white/40">
        {totalMerged} merged pull requests across {list.length} projects
      </p>

      <ul className="mt-5 space-y-2">
        {list.map((c, i) => {
          const [owner, name] = c.repo.split('/');
          return (
            <li key={c.repo}>
            <FadeIn delay={80 + i * 90} distance={16}>
              <a
                href={`https://github.com/${c.repo}/pulls?q=${encodeURIComponent(`is:pr is:merged author:${user}`)}`}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={`${c.repo}: my merged pull requests`}
                className="group -mx-3 grid grid-cols-[40px_minmax(0,1fr)] gap-x-4 rounded-xl border border-transparent px-3 py-4 transition-colors hover:border-white/10 hover:bg-white/[0.025] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white/60"
              >
                {/* Letter underneath, avatar on top: if the image fails, the letter shows */}
                <span className="relative flex h-10 w-10 items-center justify-center overflow-hidden rounded-lg bg-white/10 text-base font-medium text-white ring-1 ring-white/10 transition-[box-shadow] group-hover:ring-white/25">
                  {owner[0].toUpperCase()}
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={`https://github.com/${owner}.png?size=96`}
                    alt=""
                    loading="lazy"
                    decoding="async"
                    width={40}
                    height={40}
                    className="absolute inset-0 h-full w-full object-cover"
                  />
                </span>

                <div className="min-w-0">
                  <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
                    <div className="min-w-0">
                      <h3 className="flex items-center gap-1 text-base font-medium leading-5 text-white">
                        <span className="text-white/45">{owner}</span>
                        <span className="text-white/25">/</span>
                        <span className="underline-offset-4 decoration-white/30 group-hover:underline">{name}</span>
                        <ArrowUpRight
                          className="h-4 w-4 shrink-0 text-white/40 transition-[transform,color] group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-white"
                          strokeWidth={1.5}
                          aria-hidden
                        />
                      </h3>
                      <p className="mt-0.5 text-sm leading-5 text-white/45">{c.about}</p>
                    </div>
                    <MergedBadge count={c.mergedPrs} />
                  </div>

                  <p className="mt-3 max-w-[68ch] text-sm leading-6 text-white/65">{c.work}</p>

                  <p className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 font-mono text-xs leading-5 text-white/40">
                    <span className="inline-flex items-center gap-1.5">
                      <span className="h-2 w-2 rounded-full" style={{ backgroundColor: c.languageColor }} />
                      {c.language}
                    </span>
                    <span className="inline-flex items-center gap-1 tabular-nums">
                      <Star className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden />
                      {stars(c.stars)}
                      <span className="sr-only">stars</span>
                    </span>
                    <span>{c.role}</span>
                  </p>
                </div>
              </a>
            </FadeIn>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
