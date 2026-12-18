import {
  SiRust,
  SiZig,
  SiPython,
  SiDjango,
  SiNextdotjs,
  SiReact,
  SiTypescript,
  SiTailwindcss,
  SiDocker,
  SiPostgresql,
  SiGithub,
  SiLinux,
  SiJavascript,
} from 'react-icons/si';
import Link from 'next/link';
import ProfileCard from '../components/ProfileCard';
import GithubActivity from '../components/GithubActivity';
import ProjectsCarousel from '../components/ProjectsCarousel';
import { ArrowRight, Briefcase, GitMerge, Layers, Mail, Sparkles, Trophy } from 'lucide-react';
import { projects } from '../data/projects';
import ActivitiesTimeline from '../components/AchievementsTimeline';
import TrafficInsights from '../components/TrafficInsights';
import PageContentsNav from '../components/PageContentsNav';
import SkillRing from '../components/SkillRing';
import ExperienceTree, { type Company } from '../components/ExperienceTree';
import { FooterLink } from '../components/FooterLink';
import { socialLinks } from '../components/socialLinks';

const GITHUB_USER = 'Andrew-Velox';

// The "on this page" rail beside the content (wide screens) is switched off. Set to true to bring it back.
const SHOW_CONTENTS_NAV: boolean = false;

function SectionHeading({
  icon: Icon,
  children,
}: {
  icon: React.ComponentType<{ className?: string }>;
  children: string;
}) {
  return (
    <div className="flex items-center gap-3 border-b border-white/15 pb-3">
      <Icon className="h-6 w-6 shrink-0 text-white/80" aria-hidden />
      <h2 className="font-serif text-2xl italic text-white sm:text-3xl">{children}</h2>
    </div>
  );
}

const experience: Company[] = [
  {
    org: 'Ziex',
    about: 'Full-stack web framework for Zig',
    url: 'https://github.com/ziex-dev/ziex',
    logo: 'https://github.com/ziex-dev.png?size=96',
    roles: [
      {
        title: 'Software Developer (Core Contributor)',
        start: '2026-01',
        location: 'Remote',
        tags: ['Zig', 'JSX', 'AST', 'DevTools', 'Windows', 'Linux'],
        points: [
          `Built the Ziex DevTools Chrome extension using Zig and Ziex across 14 merged PRs and 3,200+ lines, featuring component inspection, props viewing, search, and native-element visibility controls.`,
          `Designed a port-based communication layer between DevTools and the application runtime, implementing hover highlighting, click-to-scroll, configurable host input, and dark mode.`,
          `Fixed 6 zx toolchain bugs with regression tests and added 2 benchmark suites (1,280+ lines, 32 files), 2 deployment templates, and a server retry fix.`,
        ],
      },
    ],
  },
];

// Brand colours from simpleicons.org (same as the About page ticker).
// Only things that appear in your projects / About ticker; AI items come from your project tags.
const skillGroups: {
  title: string;
  items: { label: string; icon?: React.ReactNode; color?: string }[];
}[] = [
  {
    title: 'Languages',
    items: [
      { label: 'Rust', icon: <SiRust />, color: '#CE412B' },
      { label: 'Zig', icon: <SiZig />, color: '#F7A41D' },
      { label: 'Python', icon: <SiPython />, color: '#3776AB' },
      { label: 'TypeScript', icon: <SiTypescript />, color: '#3178C6' },
      { label: 'JavaScript', icon: <SiJavascript />, color: '#F7DF1E' },
    ],
  },
  {
    title: 'Frontend',
    items: [
      { label: 'React', icon: <SiReact />, color: '#61DAFB' },
      { label: 'Next.js', icon: <SiNextdotjs />, color: '#FFFFFF' },
      { label: 'Tailwind CSS', icon: <SiTailwindcss />, color: '#06B6D4' },
    ],
  },
  {
    title: 'Backend',
    items: [
      { label: 'Django', icon: <SiDjango />, color: '#44B78B' },
      { label: 'REST APIs' },
      { label: 'WebSockets' },
    ],
  },
  {
    title: 'Database',
    items: [
      { label: 'PostgreSQL', icon: <SiPostgresql />, color: '#4169E1' },
      { label: 'Vector DB' },
    ],
  },
  {
    title: 'AI',
    items: [{ label: 'RAG' }, { label: 'LLMs' }],
  },
  {
    title: 'Tools',
    items: [
      { label: 'Docker', icon: <SiDocker />, color: '#2496ED' },
      { label: 'GitHub', icon: <SiGithub />, color: '#FFFFFF' },
      { label: 'Linux', icon: <SiLinux />, color: '#FCC624' },
    ],
  },
];

const contributions = [
  {
    repo: 'ziex-dev/ziex',
    url: 'https://github.com/ziex-dev/ziex',
    description:
      'Full-stack web framework for Zig. HTML syntax directly within Zig code, just like JSX but for Zig!',
    language: 'Zig',
    languageColor: '#ec915c',
    role: 'Core contributor',
  },
  {
    repo: 'o2sh/onefetch',
    url: 'https://github.com/o2sh/onefetch/pull/1979',
    description:
      'Command-line Git information tool written in Rust. Fixed manifest detection so a repo with several manifests (like Cargo.toml and package.json) no longer shows info that depends on filesystem order, with fixture-based tests.',
    language: 'Rust',
    languageColor: '#dea584',
    role: 'Contributor · 1 merged PR',
  },
];

export default function NewHome() {
  return (
    <main className={`self-start w-full max-w-6xl max-xl:max-w-none mx-auto px-0 ${SHOW_CONTENTS_NAV ? 'xl:grid xl:grid-cols-[150px_minmax(0,1fr)] xl:items-start xl:gap-7' : ''} xl:px-3 pt-5 sm:pt-15 pb-0 relative z-20 transition-[padding] duration-500 ease-out`}>
      {SHOW_CONTENTS_NAV && <PageContentsNav />}
      <ProfileCard
        className="xl:col-start-2 xl:row-start-1"
        bio="I’m Mohabbat. I’m currently pursuing my BSc in Computer Science and Engineering at Green University of Bangladesh."
      >
        <div id="overview" className="scroll-mt-24 flex flex-wrap justify-center gap-3 sm:justify-start">
          {/* Served from public/ */}
          <a href="/Mohabbat_s_Resume_2026.pdf" target="_blank" rel="noopener noreferrer" className="btn-rim btn-rim-blue">
            Resume / CV
            <ArrowRight className="btn-rim-arrow h-4 w-4" aria-hidden />
          </a>
          <Link href="/contact" className="btn-rim btn-rim-dark">
            <Mail className="h-4 w-4 text-pink-500" aria-hidden />
            Contact
          </Link>
        </div>

        {/* Pulled left by the padding, so the first icon lines up with the buttons above */}
        <div className="mt-3 flex justify-center gap-1 text-white sm:-ml-2.5 sm:justify-start">
          {socialLinks.map((link) => (
            <FooterLink key={link.label} {...link} className="flex h-10 w-10 items-center justify-center rounded-lg hover:bg-white/10" />
          ))}
        </div>

        <section id="experience" className="mt-8 scroll-mt-16">
          <SectionHeading icon={Briefcase}>Experience</SectionHeading>
          <div className="mt-5">
            <ExperienceTree companies={experience} />
          </div>
        </section>

        <section id="open-source" className="mt-8 scroll-mt-16">
          <SectionHeading icon={GitMerge}>Open Source Contributions</SectionHeading>
          <div className="mt-4 divide-y divide-dotted divide-white/20">
            {contributions.map((c) => (
              <a
                key={c.repo}
                href={c.url}
                target="_blank"
                rel="noopener noreferrer"
                className="group block py-5 first:pt-2 last:pb-0"
              >
                <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                  <h3 className="min-w-0 text-base sm:text-lg text-white group-hover:underline underline-offset-4">
                    {c.repo}
                    <span aria-hidden className="ml-2 text-white/40 transition-transform inline-block group-hover:translate-x-0.5 group-hover:-translate-y-0.5">↗</span>
                  </h3>
                  <span className="shrink-0 font-mono text-xs sm:text-sm text-white/50">{c.role}</span>
                </div>
                <p className="mt-2 text-sm leading-relaxed text-white/60">{c.description}</p>
                <span className="mt-3 inline-flex items-center gap-2 font-mono text-xs text-white/60">
                  <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: c.languageColor }} />
                  {c.language}
                </span>
              </a>
            ))}
          </div>
        </section>

        <section id="projects" className="mt-8 scroll-mt-16">
          <SectionHeading icon={Layers}>Projects</SectionHeading>
          <div className="mt-4">
            <ProjectsCarousel projects={projects} />
          </div>
        </section>

        <section id="skills" className="mt-8 scroll-mt-16">
          <SectionHeading icon={Sparkles}>Skills</SectionHeading>
          <div className="mt-6">
            <SkillRing groups={skillGroups} />
          </div>
        </section>

        <section id="activities" className="mt-8 scroll-mt-16">
          <SectionHeading icon={Trophy}>Activities</SectionHeading>
          <ActivitiesTimeline />
        </section>

        {/* GitHub activity — numbers and the heatmap are fetched once at build
            time (static export), so visitors never wait on GitHub. */}
        <section id="github" className="mt-12 scroll-mt-16">
          <div>
            <GithubActivity user={GITHUB_USER} />
          </div>
        </section>

        <TrafficInsights />

      </ProfileCard>
    </main>
  );
}
