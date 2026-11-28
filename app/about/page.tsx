import type { Metadata } from 'next';
import Link from 'next/link';
import { Cpu, BookOpen, Terminal, Mail, Phone, MapPin, ArrowRight, ShieldCheck } from 'lucide-react';
import { SITE_INFO } from '@/lib/siteConfig';

export const metadata: Metadata = {
  title: 'About Electronics Gyan | Engineering Education & Hardware Lab',
  description:
    'Learn about Electronics Gyan (Nandini Enterprises) — our mission to make RTOS, STM32, Arduino, Raspberry Pi, Python, C, and C++ engineering accessible.',
  alternates: {
    canonical: '/about',
  },
};

export default function AboutPage() {
  return (
    <div className="w-full max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-16 space-y-16">
      <section className="text-center max-w-3xl mx-auto space-y-5">
        <span className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-brand/10 border border-brand/30 text-brand text-xs font-semibold uppercase tracking-wider">
          <ShieldCheck className="w-3.5 h-3.5" /> About Us • {SITE_INFO.legalName}
        </span>
        <h1 className="text-4xl sm:text-5xl font-extrabold font-heading text-white tracking-tight">
          Empowering Builders Across <span className="text-brand">Hardware &amp; Code</span>
        </h1>
        <p className="text-gray-400 text-base sm:text-lg leading-relaxed">
          {SITE_INFO.name} is an engineering education and maker platform operated by {SITE_INFO.legalName} in Jaipur, India. We combine schematic-level hardware knowledge with interactive software execution tools so students, hobbyists, and firmware engineers can learn by building.
        </p>
      </section>

      <section className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="p-6 bg-panel border border-panel-border rounded-2xl space-y-3">
          <div className="p-3 bg-brand/10 border border-brand/20 rounded-xl w-fit">
            <BookOpen className="w-6 h-6 text-brand" />
          </div>
          <h2 className="text-xl font-bold text-white font-heading">Curated Engineering Syllabi</h2>
          <p className="text-sm text-gray-400 leading-relaxed">
            Structured, zero-fluff masterclasses across RTOS, STM32, Arduino, Raspberry Pi &amp; Pico, Python internals, C, and C++ with real register maps and runnable examples.
          </p>
          <Link href="/tutorial" className="inline-flex items-center text-xs font-semibold text-brand hover:text-brand-light">
            Browse Tutorials <ArrowRight className="w-3.5 h-3.5 ml-1" />
          </Link>
        </div>

        <div className="p-6 bg-panel border border-panel-border rounded-2xl space-y-3">
          <div className="p-3 bg-brand/10 border border-brand/20 rounded-xl w-fit">
            <Cpu className="w-6 h-6 text-brand" />
          </div>
          <h2 className="text-xl font-bold text-white font-heading">Practical Hardware Projects</h2>
          <p className="text-sm text-gray-400 leading-relaxed">
            Real-world project blueprints spanning Electronics, Mechanical CAD, Industrial Instrumentation, and Software with Bills of Materials (BOMs) and architectural notes.
          </p>
          <Link href="/projects" className="inline-flex items-center text-xs font-semibold text-brand hover:text-brand-light">
            Explore Projects <ArrowRight className="w-3.5 h-3.5 ml-1" />
          </Link>
        </div>

        <div className="p-6 bg-panel border border-panel-border rounded-2xl space-y-3">
          <div className="p-3 bg-brand/10 border border-brand/20 rounded-xl w-fit">
            <Terminal className="w-6 h-6 text-brand" />
          </div>
          <h2 className="text-xl font-bold text-white font-heading">Interactive Sandbox Compilers</h2>
          <p className="text-sm text-gray-400 leading-relaxed">
            Test C, C++, and Python routines right in the browser with custom standard input streams, runtime metrics, and inline topic trace simulators.
          </p>
          <Link href="/compiler" className="inline-flex items-center text-xs font-semibold text-brand hover:text-brand-light">
            Launch Compiler <ArrowRight className="w-3.5 h-3.5 ml-1" />
          </Link>
        </div>
      </section>

      <section className="bg-panel border border-panel-border rounded-3xl p-8 sm:p-10 grid grid-cols-1 md:grid-cols-2 gap-8 items-center">
        <div className="space-y-4">
          <h2 className="text-2xl font-bold text-white font-heading">Organization &amp; Support</h2>
          <p className="text-sm text-gray-400 leading-relaxed">
            Have questions about microcontroller circuits, firmware architecture, student workshops, or hardware partnerships? Reach our engineering team directly.
          </p>
          <div className="flex flex-wrap gap-3 pt-2">
            <Link
              href="/contact"
              className="px-5 py-2.5 bg-brand hover:bg-brand-light text-white text-sm font-semibold rounded-xl transition-colors"
            >
              Contact Engineering Team
            </Link>
            <Link
              href="/terms"
              className="px-5 py-2.5 bg-background border border-panel-border hover:border-gray-500 text-gray-300 text-sm font-semibold rounded-xl transition-colors"
            >
              Terms of Service
            </Link>
          </div>
        </div>

        <div className="space-y-4 text-sm text-gray-300 bg-background/50 border border-panel-border/60 rounded-2xl p-6">
          <div className="flex items-start gap-3">
            <Mail className="w-5 h-5 text-brand shrink-0 mt-0.5" />
            <div>
              <p className="text-xs text-gray-500 uppercase font-semibold">Email</p>
              <a href={SITE_INFO.emailHref} className="text-white hover:text-brand transition-colors">
                {SITE_INFO.email}
              </a>
            </div>
          </div>
          <div className="flex items-start gap-3">
            <Phone className="w-5 h-5 text-brand shrink-0 mt-0.5" />
            <div>
              <p className="text-xs text-gray-500 uppercase font-semibold">Phone / WhatsApp</p>
              <a href={SITE_INFO.telephoneHref} className="text-white hover:text-brand transition-colors">
                {SITE_INFO.telephone}
              </a>
            </div>
          </div>
          <div className="flex items-start gap-3">
            <MapPin className="w-5 h-5 text-brand shrink-0 mt-0.5" />
            <div>
              <p className="text-xs text-gray-500 uppercase font-semibold">Address</p>
              <p className="text-gray-300 leading-relaxed">
                {SITE_INFO.address.streetAddress}, {SITE_INFO.address.addressLocality}, {SITE_INFO.address.addressRegion} - {SITE_INFO.address.postalCode} ({SITE_INFO.address.addressCountry})
              </p>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
