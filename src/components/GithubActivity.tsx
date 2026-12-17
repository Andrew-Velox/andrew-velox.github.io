import { Activity, Star } from 'lucide-react';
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

  const stats = [
    { label: 'Stars', value: fmt(stars), note: `across ${fmt(repos)} repositories` },
    { label: 'Followers', value: fmt(followers), note: 'on GitHub' },
    { label: 'Commits', value: fmt(commits), note: 'public, all time' },
    { label: 'Pull requests', value: fmt(prs), note: `${fmt(prsMerged)} merged` },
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
          <div className="mt-4 space-y-2 sm:mt-5 sm:space-y-3">
            {stats.map((s) => (
              <div key={s.label} className="rounded-xl border border-white/10 bg-black/25 px-2.5 py-2 sm:px-4 sm:py-3">
                <p className="truncate font-mono text-[9px] uppercase tracking-[0.02em] text-white/50 sm:text-[10px] sm:tracking-[0.18em]">{s.label}</p>
                <p className="mt-0.5 truncate text-base font-semibold text-white sm:mt-1 sm:text-xl">{s.value}</p>
                <p className="hidden truncate text-[11px] text-white/40 sm:block">{s.note}</p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
