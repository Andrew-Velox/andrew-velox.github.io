type UmamiMetric = { value: number; prev?: number };
type UmamiStats = { visitors: UmamiMetric; pageviews: UmamiMetric };
type UmamiShare = { websiteId: string; token: string; shareType: number };
type TrafficPoint = { date: string; visitors: number; pageviews: number };

const DAY_MS = 24 * 60 * 60 * 1000;
const numberFormat = new Intl.NumberFormat('en-US');
const dayFormat = new Intl.DateTimeFormat('en-US', {
  month: 'short',
  day: 'numeric',
  timeZone: 'UTC',
});

let hasLoggedUmamiIssue = false;

function logUmamiIssue(message: string) {
  if (hasLoggedUmamiIssue) return;
  hasLoggedUmamiIssue = true;
  // The static build log is the only place to diagnose failed Umami requests.
  // Keep the public share URL and its access token out of logs.
  console.warn(`[Insights] ${message}`);
}

async function getStats(
  origin: string,
  apiPrefix: string,
  share: UmamiShare,
  startAt: number,
  endAt: number,
  compare = false,
): Promise<UmamiStats | null> {
  const apiPath = apiPrefix ? `/${apiPrefix}/api` : '/api';
  const url = new URL(
    `${apiPath}/websites/${encodeURIComponent(share.websiteId)}/stats`,
    origin,
  );
  url.searchParams.set('startAt', String(startAt));
  url.searchParams.set('endAt', String(endAt));
  if (compare) url.searchParams.set('compare', 'prev');

  try {
    const response = await fetch(url, {
      headers: {
        Accept: 'application/json',
        'x-umami-share-context': String(share.shareType),
        'x-umami-share-token': share.token,
      },
      // The site is exported to static HTML. The scheduled GitHub build clears
      // this cache before rebuilding so the published numbers stay fresh.
      cache: 'force-cache',
    });
    if (!response.ok) {
      logUmamiIssue(`The Umami stats endpoint returned HTTP ${response.status}.`);
      return null;
    }

    const stats = (await response.json()) as {
      visitors?: number | UmamiMetric;
      pageviews?: number | UmamiMetric;
      comparison?: { visitors?: number; pageviews?: number };
    };
    const metric = (value: number | UmamiMetric | undefined, previous: number | undefined) => {
      if (typeof value === 'number') return { value, prev: previous };
      if (value && typeof value.value === 'number') {
        return { value: value.value, prev: value.prev ?? previous };
      }
      return null;
    };
    const visitors = metric(stats.visitors, stats.comparison?.visitors);
    const pageviews = metric(stats.pageviews, stats.comparison?.pageviews);
    if (!visitors || !pageviews) {
      logUmamiIssue('The Umami stats response did not contain visitor and pageview totals.');
      return null;
    }
    return { visitors, pageviews };
  } catch {
    logUmamiIssue('The Umami stats endpoint could not be reached.');
    return null;
  }
}

async function getShare(
  origin: string,
  apiPrefix: string,
  slug: string,
): Promise<UmamiShare | null> {
  try {
    const apiPath = apiPrefix ? `/${apiPrefix}/api` : '/api';
    const response = await fetch(
      new URL(`${apiPath}/share/${encodeURIComponent(slug)}`, origin),
      {
        headers: { Accept: 'application/json' },
        cache: 'force-cache',
      },
    );
    if (!response.ok) {
      logUmamiIssue(`The Umami share endpoint returned HTTP ${response.status}.`);
      return null;
    }

    const share = (await response.json()) as Partial<UmamiShare>;
    if (
      typeof share.websiteId !== 'string' ||
      typeof share.token !== 'string' ||
      typeof share.shareType !== 'number'
    ) {
      logUmamiIssue('The Umami share response was missing required fields.');
      return null;
    }
    return share as UmamiShare;
  } catch {
    logUmamiIssue('The Umami share endpoint could not be reached.');
    return null;
  }
}

async function getTrafficData() {
  const shareUrl = process.env.UMAMI_SHARE_URL;
  if (!shareUrl) {
    logUmamiIssue('UMAMI_SHARE_URL is not set for this build.');
    return null;
  }

  let parsedShareUrl: URL;
  try {
    parsedShareUrl = new URL(shareUrl);
  } catch {
    logUmamiIssue('UMAMI_SHARE_URL is not a valid URL.');
    return null;
  }
  if (parsedShareUrl.protocol !== 'https:') {
    logUmamiIssue('UMAMI_SHARE_URL must use HTTPS.');
    return null;
  }

  let resolvedShareUrl: URL;
  try {
    // Umami Cloud short links redirect to a region-prefixed share path (for
    // example /analytics/eu/share/{slug}); API requests need that same prefix.
    const response = await fetch(parsedShareUrl, {
      headers: { Accept: 'text/html' },
      cache: 'force-cache',
    });
    if (!response.ok) {
      logUmamiIssue(`The Umami share page returned HTTP ${response.status}.`);
      return null;
    }
    resolvedShareUrl = new URL(response.url || parsedShareUrl.href);
  } catch {
    logUmamiIssue('The Umami share page could not be reached.');
    return null;
  }

  const pathParts = resolvedShareUrl.pathname.split('/').filter(Boolean);
  const shareIndex = pathParts.indexOf('share');
  const slug = shareIndex >= 0 ? pathParts[shareIndex + 1] : undefined;
  if (!slug) {
    logUmamiIssue('UMAMI_SHARE_URL must contain a /share/{slug} path.');
    return null;
  }

  const origin = resolvedShareUrl.origin;
  const apiPrefix = pathParts.slice(0, shareIndex).join('/');
  const share = await getShare(origin, apiPrefix, slug);
  if (!share) return null;

  const today = new Date();
  const todayStart = Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate());
  const rangeStart = todayStart - 6 * DAY_MS;
  const rangeEnd = todayStart + DAY_MS;

  const [summary, ...daily] = await Promise.all([
    getStats(origin, apiPrefix, share, rangeStart, rangeEnd, true),
    ...Array.from({ length: 7 }, (_, i) => {
      const startAt = rangeStart + i * DAY_MS;
      return getStats(origin, apiPrefix, share, startAt, startAt + DAY_MS);
    }),
  ]);

  if (!summary || daily.some((point) => !point)) return null;

  const points: TrafficPoint[] = daily.map((point, i) => ({
    date: new Date(rangeStart + i * DAY_MS).toISOString(),
    visitors: point!.visitors.value,
    pageviews: point!.pageviews.value,
  }));

  return { summary, points };
}

function trend(metric: UmamiMetric) {
  if (metric.prev === undefined || metric.prev === 0) return null;
  return ((metric.value - metric.prev) / metric.prev) * 100;
}

function linePath(values: number[], max: number) {
  const left = 24;
  const right = 736;
  const top = 18;
  const bottom = 154;
  const points = values.map((value, i) => ({
    x: left + (right - left) * (i / Math.max(1, values.length - 1)),
    y: bottom - (value / max) * (bottom - top),
  }));

  if (points.length < 2) return '';
  let path = `M ${points[0].x} ${points[0].y}`;
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[Math.max(0, i - 1)];
    const p1 = points[i];
    const p2 = points[i + 1];
    const p3 = points[Math.min(points.length - 1, i + 2)];
    const cp1x = p1.x + (p2.x - p0.x) / 6;
    const cp1y = p1.y + (p2.y - p0.y) / 6;
    const cp2x = p2.x - (p3.x - p1.x) / 6;
    const cp2y = p2.y - (p3.y - p1.y) / 6;
    path += ` C ${cp1x} ${cp1y}, ${cp2x} ${cp2y}, ${p2.x} ${p2.y}`;
  }
  return path;
}

function Trend({ metric }: { metric: UmamiMetric }) {
  const change = trend(metric);
  if (change === null) return null;

  const positive = change >= 0;
  return (
    <span className={`inline-flex items-center gap-1 text-[11px] ${positive ? 'text-emerald-400' : 'text-rose-400'}`}>
      <span aria-hidden="true">{positive ? '▲' : '▼'}</span>
      {Math.abs(change).toFixed(1)}%
    </span>
  );
}

export default async function TrafficInsights() {
  const data = await getTrafficData();
  const max = data
    ? Math.max(1, ...data.points.flatMap((point) => [point.visitors, point.pageviews]))
    : 1;

  return (
    <section aria-labelledby="traffic-insights-heading" className="mt-12 scroll-mt-16">
      <div className="flex items-center justify-between gap-4 border-b border-white/15 pb-3">
        <h2
          id="traffic-insights-heading"
          className="flex items-center gap-3 font-serif text-3xl italic text-white"
        >
          <svg
            aria-hidden="true"
            viewBox="0 0 24 24"
            fill="none"
            className="h-6 w-6 shrink-0"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M4 19V5M4 19h16" />
            <path d="m7 15 4-5 3 2 5-7" />
          </svg>
          Insights
        </h2>
        <span className="shrink-0 text-xs text-white/45">Last 7 days</span>
      </div>

      <div className="grid grid-cols-2 border-b border-white/15">
        <div className="px-4 py-4 sm:px-6">
          <p className="text-xs text-white/50">Visitors</p>
          <div className="mt-1 flex flex-wrap items-baseline gap-x-2 gap-y-1">
            <p className="text-2xl font-semibold tabular-nums text-white">
              {data ? numberFormat.format(data.summary.visitors.value) : '—'}
            </p>
            {data && <Trend metric={data.summary.visitors} />}
          </div>
        </div>
        <div className="border-l border-white/15 px-4 py-4 sm:px-6">
          <p className="text-xs text-white/50">Views</p>
          <div className="mt-1 flex flex-wrap items-baseline gap-x-2 gap-y-1">
            <p className="text-2xl font-semibold tabular-nums text-white">
              {data ? numberFormat.format(data.summary.pageviews.value) : '—'}
            </p>
            {data && <Trend metric={data.summary.pageviews} />}
          </div>
        </div>
      </div>

      {data ? (
        <>
          <div className="mt-3 flex flex-wrap items-center gap-x-6 gap-y-2 px-4 text-xs text-white/55">
            <span className="inline-flex items-center gap-2">
              <span aria-hidden="true" className="h-0.5 w-3 bg-sky-500" />
              Visitors
            </span>
            <span className="inline-flex items-center gap-2">
              <span aria-hidden="true" className="h-0.5 w-3 bg-white" />
              Views
            </span>
          </div>
          <div className="mt-2 h-52 w-full sm:h-56">
            <svg
              role="img"
              aria-label="Visitors and page views over the last seven days"
              viewBox="0 0 760 180"
              preserveAspectRatio="none"
              className="h-full w-full overflow-visible"
            >
              {[35, 80, 125, 170].map((y) => (
                <line
                  key={y}
                  x1="24"
                  y1={y}
                  x2="736"
                  y2={y}
                  stroke="currentColor"
                  strokeOpacity="0.1"
                  strokeDasharray="3 6"
                />
              ))}
              <path
                d={linePath(data.points.map((point) => point.visitors), max)}
                fill="none"
                stroke="#0080ff"
                strokeWidth="2"
                vectorEffect="non-scaling-stroke"
              />
              <path
                d={linePath(data.points.map((point) => point.pageviews), max)}
                fill="none"
                stroke="rgba(255,255,255,0.9)"
                strokeWidth="2"
                vectorEffect="non-scaling-stroke"
              />
            </svg>
          </div>
          <div className="flex justify-between px-3 text-[10px] text-white/40 sm:px-4 sm:text-xs">
            {data.points.map((point) => (
              <span key={point.date}>{dayFormat.format(new Date(point.date))}</span>
            ))}
          </div>
        </>
      ) : (
        <div className="flex min-h-52 items-center justify-center px-4 py-8">
          <p role="status" className="max-w-sm text-center text-sm leading-relaxed text-white/50">
            Insights will appear here once the Umami share link is connected.
          </p>
        </div>
      )}
    </section>
  );
}
