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
import { ArrowRight, Briefcase, Layers, Mail, Sparkles, Trophy } from 'lucide-react';
import { projects } from '../data/projects';
import ActivitiesTimeline from '../components/AchievementsTimeline';
import TrafficInsights from '../components/TrafficInsights';
import PageContentsNav from '../components/PageContentsNav';
import SkillRing from '../components/SkillRing';
import ExperienceTree, { type Company } from '../components/ExperienceTree';
import { FooterLink } from '../components/FooterLink';
import { socialLinks } from '../components/socialLinks';
import OpenSourceList from '../components/OpenSourceList';
import SectionHeading from '../components/SectionHeading';
import InlineIcon from '../components/ui/InlineIcon';
import { BsChatDotsFill, BsCpuFill, BsGit, BsPuzzleFill, BsTrophyFill } from 'react-icons/bs';

const GITHUB_USER = 'Andrew-Velox';

// The "on this page" rail beside the content (wide screens) is switched off. Set to true to bring it back.
const SHOW_CONTENTS_NAV: boolean = false;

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

export default function NewHome() {
  return (
    <main className={`self-start w-full max-w-6xl max-xl:max-w-none mx-auto px-0 ${SHOW_CONTENTS_NAV ? 'xl:grid xl:grid-cols-[150px_minmax(0,1fr)] xl:items-start xl:gap-7' : ''} xl:px-3 pt-5 sm:pt-15 pb-0 relative z-20 transition-[padding] duration-500 ease-out`}>
      {SHOW_CONTENTS_NAV && <PageContentsNav />}
      <ProfileCard
        className="xl:col-start-2 xl:row-start-1"
        bio={
          <>
            <p>I’m Mohabbat, a Computer Science and Engineering student at Green University of Bangladesh.</p>
            <p>
              I build terminal tools and systems software in Rust{' '}
              <InlineIcon icon={SiRust} color="#dea584" tilt={-8} /> and Zig{' '}
              <InlineIcon icon={SiZig} color="#f7a41d" tilt={6} motion="jump" />, AI backends with RAG and LLMs{' '}
              <InlineIcon icon={BsCpuFill} color="#a78bfa" tilt={-6} motion="spin" />, real-time web apps{' '}
              <InlineIcon icon={BsChatDotsFill} color="#34d399" tilt={8} motion="bounce" /> and browser extensions{' '}
              <InlineIcon icon={BsPuzzleFill} color="#60a5fa" tilt={-5} motion="tilt" />.
            </p>
            <p>
              In between, I solve contest problems{' '}
              <InlineIcon icon={BsTrophyFill} color="#facc15" tilt={7} motion="jump" /> and contribute to open
              source <InlineIcon icon={BsGit} color="#f97316" tilt={-7} motion="shake" />. I care about the small
              details that make software feel good to use.
            </p>
          </>
        }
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
          <OpenSourceList user={GITHUB_USER} />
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
