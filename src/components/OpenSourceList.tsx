import { GitMerge, Star } from 'lucide-react';
import FadeIn from './FadeIn';
import Glyph from './ui/Glyph';
import SectionHeading from './SectionHeading';
import { CONTRIBUTIONS } from '../data/contributions';
import { getContributionStats } from '../lib/github';

const compact = new Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 1 });
const short = (n: number) => compact.format(n).toLowerCase();

// Server component: the numbers are fetched once per build, like Selected repositories.
// Each row is the project, one line on what I did, and its figures as glyphs; the merged count is the one thing in sky blue.
export default async function OpenSourceList({ user }: { user: string }) {
  const list = await getContributionStats(user, CONTRIBUTIONS);
  const totalMerged = list.reduce((sum, c) => sum + c.mergedPrs, 0);

  return (
    <>
      <SectionHeading
        icon={GitMerge}
        aside={<Glyph icon={GitMerge} value={totalMerged} label="merged pull requests" className="text-sm text-sky-300" />}
      >
        Open Source Contributions
      </SectionHeading>

      <ul className="mt-4 space-y-1">
        {list.map((c, i) => {
          const [owner, name] = c.repo.split('/');
          return (
            <li key={c.repo}>
              <FadeIn delay={i * 50} distance={8} duration={400}>
                <a
                  href={`https://github.com/${c.repo}/pulls?q=${encodeURIComponent(`is:pr is:merged author:${user}`)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  title={c.about}
                  className="group -mx-3 grid grid-cols-[40px_minmax(0,1fr)_auto] gap-x-4 rounded-xl px-3 py-3 transition-colors duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] hover:bg-white/[0.03] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white/60"
                >
                  {/* Letter underneath, avatar on top: if the image fails, the letter shows */}
                  <span className="relative flex h-10 w-10 items-center justify-center overflow-hidden rounded-lg bg-white/10 text-base font-medium text-white">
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
                    <h3 className="truncate text-base font-medium leading-5 text-white">
                      <span className="text-white/45">{owner}/</span>
                      {name}
                    </h3>
                    <p className="mt-1 text-sm leading-5 text-white/60">{c.work}</p>
                    <p className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs leading-4 text-white/40">
                      <span className="inline-flex items-center gap-1.5 font-mono">
                        <span className="h-2 w-2 rounded-full" style={{ backgroundColor: c.languageColor }} aria-hidden />
                        {c.language}
                      </span>
                      <Glyph icon={Star} value={short(c.stars)} label="stars" />
                      <span className="font-mono">{c.role.toLowerCase()}</span>
                    </p>
                  </div>

                  <Glyph
                    icon={GitMerge}
                    value={c.mergedPrs}
                    label={c.mergedPrs === 1 ? 'merged pull request' : 'merged pull requests'}
                    className="self-start text-sm leading-5 text-sky-300"
                  />
                </a>
              </FadeIn>
            </li>
          );
        })}
      </ul>
    </>
  );
}
