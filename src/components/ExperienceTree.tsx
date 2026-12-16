import { ArrowUpRight, ChevronDown } from 'lucide-react';

export type Role = {
  title: string;
  /** 'YYYY-MM' */
  start: string;
  /** 'YYYY-MM'; leave out while still in the role */
  end?: string;
  location: string;
  tags?: string[];
  points?: string[];
};

export type Company = { org: string; about?: string; url: string; logo: string; roles: Role[] };

const toMonths = (ym: string) => {
  const [y, m] = ym.split('-').map(Number);
  return y * 12 + (m - 1);
};
const monthName = (ym: string) =>
  new Date(`${ym}-01T00:00:00Z`).toLocaleDateString('en-US', { month: 'short', year: 'numeric', timeZone: 'UTC' });

/** "Jan 2026 – Present · 1 yr", counting both the first and the last month */
function period({ start, end }: Role) {
  const now = new Date();
  const total = (end ? toMonths(end) : now.getUTCFullYear() * 12 + now.getUTCMonth()) - toMonths(start) + 1;
  const years = Math.floor(total / 12);
  const months = total % 12;
  const length = [years && `${years} yr`, months && `${months} mo`].filter(Boolean).join(' ');
  return `${monthName(start)} – ${end ? monthName(end) : 'Present'} · ${length}`;
}

/** Companies, each with its roles branching off the logo. No boxes: the line does the grouping. */
export default function ExperienceTree({ companies }: { companies: Company[] }) {
  return (
    <div className="space-y-10">
      {companies.map((c) => (
        <article key={c.org}>
          <div className="flex items-center gap-3">
            {/* Letter underneath, logo on top: if the image fails, the letter shows */}
            <span className="relative flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-white/10 text-base font-medium text-white">
              {c.org[0]}
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={c.logo} alt="" loading="lazy" decoding="async" width={40} height={40} className="absolute inset-0 h-full w-full object-cover" />
            </span>
            <div className="min-w-0">
              <h3 className="text-base font-medium leading-5 text-white">
                <a href={c.url} target="_blank" rel="noopener noreferrer" className="group/org inline-flex items-center gap-1 underline-offset-4 hover:underline">
                  {c.org}
                  <ArrowUpRight className="h-4 w-4 text-white/40 transition-colors group-hover/org:text-white" strokeWidth={1.5} aria-hidden />
                </a>
              </h3>
              {c.about && <p className="truncate text-sm leading-5 text-white/45">{c.about}</p>}
            </div>
          </div>

          <ul>
            {c.roles.map((role, i) => (
              <li key={role.title + role.start} className="relative pl-[52px] pt-4">
                {/* Branch: down from the logo and round the corner to the role title */}
                <span aria-hidden className="absolute left-[19px] top-0 h-7 w-6 rounded-bl-xl border-b border-l border-white/15" />
                {/* The trunk carries on to the next role */}
                {i < c.roles.length - 1 && <span aria-hidden className="absolute bottom-0 left-[19px] top-0 w-px bg-white/15" />}

                {/* The current role starts open, past ones folded */}
                <details open={!role.end} className="group">
                  <summary className="cursor-pointer list-none rounded-lg focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white/60 [&::-webkit-details-marker]:hidden">
                    <h4 className="flex items-start gap-2 text-base font-medium leading-6 text-white sm:text-lg">
                      {role.title}
                      <ChevronDown
                        className="mt-1 h-4 w-4 shrink-0 text-white/30 transition-[transform,color] group-open:rotate-180 group-hover:text-white/70"
                        strokeWidth={1.5}
                        aria-hidden
                      />
                    </h4>
                    <p className="mt-1 text-sm tabular-nums text-white/45">
                      {period(role)} · {role.location}
                    </p>
                  </summary>

                  {role.points && (
                    <ul className="mt-4 max-w-[68ch] list-disc space-y-2 pl-4 text-sm leading-6 text-white/65 marker:text-white/25">
                      {role.points.map((pt) => (
                        <li key={pt}>{pt}</li>
                      ))}
                    </ul>
                  )}
                  {role.tags && (
                    <p className="mt-4 font-mono text-xs leading-5 text-white/40">
                      <span className="sr-only">Technologies: </span>
                      {role.tags.join(' · ')}
                    </p>
                  )}
                </details>
              </li>
            ))}
          </ul>
        </article>
      ))}
    </div>
  );
}
