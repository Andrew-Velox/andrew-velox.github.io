import { Activity, GitCommitHorizontal, GitPullRequest, Star, Users } from 'lucide-react';
import { getGithubSummary } from '../lib/github';
import ContributionSkyline from './ui/contribution-skyline';
import RecentActivity from './RecentActivity';
import PanelHeading from './PanelHeading';
import SelectedRepos from './SelectedRepos';

const fmt = (n: number) => n.toLocaleString('en-US');

export default async function GithubActivity({ user }: { user: string }) {
  const { repos, stars, followers, commits, prs, prsMerged, ranges, activity } = await getGithubSummary(user);
  const contributionRange = ranges.find((range) => range.key === 'last') ?? ranges[0];
  const contributionDays = contributionRange?.days ?? [];

  const mergedShare = prs > 0 ? prsMerged / prs : 0;
  const stats = [
    { label: 'Stars', icon: Star, value: fmt(stars), note: `across ${fmt(repos)} repositories` },
    { label: 'Followers', icon: Users, value: fmt(followers), note: 'on GitHub' },
    { label: 'Commits', icon: GitCommitHorizontal, value: fmt(commits), note: 'public, all time' },
    {
      label: 'Pull requests',
      icon: GitPullRequest,
      value: fmt(prs),
      note: `${fmt(prsMerged)} merged · ${Math.round(mergedShare * 100)}%`,
      share: mergedShare,
    },
  ];

  return (
    <div>
      <div className="mb-5 sm:mb-6">
        <PanelHeading icon={Activity}>GitHub Activity</PanelHeading>
      </div>

      {contributionDays.length > 0 && (
        <ContributionSkyline
          defaultSkyline
          title="Contributions"
          data={contributionDays.map((day) => day.count)}
          endDate={new Date(`${contributionDays[contributionDays.length - 1].date}T00:00:00Z`)}
          sound={false}
          className="mx-auto"
        />
      )}

      <div className={contributionDays.length > 0 ? 'mt-8 sm:mt-10' : ''}>
        <SelectedRepos user={user} />
      </div>

      <div className="mt-8 grid grid-cols-[minmax(0,1fr)_6.75rem] gap-3 sm:mt-10 sm:grid-cols-[minmax(0,1fr)_11rem] sm:gap-6 lg:grid-cols-[minmax(0,1fr)_17rem] lg:gap-10">
        {activity.length > 0 && <RecentActivity items={activity} />}

        <div className={`min-w-0 self-start ${activity.length === 0 ? 'col-span-2' : ''}`}>
          <PanelHeading icon={Star}>Overview</PanelHeading>
          {/* One panel, the figures split by hairlines; the merged share of the pull requests is drawn as a bar */}
          <dl className="mt-4 divide-y divide-white/[0.06] overflow-hidden rounded-xl border border-white/10 bg-black/25 shadow-[inset_0_1px_0_rgba(255,255,255,0.04)] sm:mt-5">
            {stats.map(({ label, icon: Icon, value, note, share }) => (
              <div key={label} className="px-2.5 py-2.5 sm:px-4 sm:py-4">
                <dt className="flex min-w-0 items-center gap-1.5 text-[10px] leading-4 text-white/45 sm:text-xs">
                  <Icon className="hidden h-3.5 w-3.5 shrink-0 text-white/35 sm:block" strokeWidth={1.5} aria-hidden />
                  <span className="truncate">{label}</span>
                </dt>
                <dd className="mt-1 truncate text-base font-semibold leading-tight tracking-tight tabular-nums text-white sm:mt-1.5 sm:text-2xl">
                  {value}
                </dd>
                <dd className="mt-0.5 hidden truncate text-[11px] leading-4 tabular-nums text-white/35 sm:block">{note}</dd>
                {share !== undefined && (
                  <dd className="mt-2 h-1 overflow-hidden rounded-full bg-white/[0.06] sm:mt-3" aria-hidden>
                    <span
                      className="block h-full rounded-full bg-violet-300/70 shadow-[0_0_8px_rgba(196,181,253,0.45)]"
                      style={{ width: `${Math.round(share * 100)}%` }}
                    />
                  </dd>
                )}
              </div>
            ))}
          </dl>
        </div>
      </div>
    </div>
  );
}
