import type { Metadata } from 'next';
import Link from 'next/link';
import { FileText } from 'lucide-react';
import { SITE_INFO } from '@/lib/siteConfig';

export const metadata: Metadata = {
  title: 'Terms of Service | Electronics Gyan',
  description:
    'Terms and conditions for using Electronics Gyan tutorials, engineering schematics, source code, and online compilers.',
  alternates: {
    canonical: '/terms',
  },
};

export default function TermsPage() {
  return (
    <div className="w-full max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-16 space-y-10">
      <div className="space-y-4 border-b border-panel-border pb-8">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-brand/10 border border-brand/30 text-brand text-xs font-semibold uppercase tracking-wider">
          <FileText className="w-3.5 h-3.5" /> Legal &amp; Terms
        </div>
        <h1 className="text-3xl sm:text-5xl font-extrabold font-heading text-white">Terms of Service</h1>
        <p className="text-sm text-gray-400">
          Operated by {SITE_INFO.legalName} • Effective Date: November 28, 2026
        </p>
      </div>

      <div className="space-y-8 text-sm sm:text-base text-gray-300 leading-relaxed">
        <section className="space-y-2">
          <h2 className="text-xl font-bold text-white font-heading">1. Acceptance of Terms</h2>
          <p>
            By accessing or using {SITE_INFO.name} (operated by {SITE_INFO.legalName}), including our tutorials, project blueprints, AI search tools, and online compilers, you agree to comply with these Terms of Service and all applicable laws.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-xl font-bold text-white font-heading">2. Educational &amp; Engineering Use</h2>
          <p>
            All circuit schematics, firmware listings (RTOS, STM32, Arduino, Raspberry Pi), and software examples (Python, C, C++) are provided for educational, prototyping, and reference purposes. Before deploying hardware or firmware in industrial, automotive, medical, or safety-critical environments, you are responsible for independent electrical safety testing, regulatory compliance, and certification.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-xl font-bold text-white font-heading">3. Online Sandbox Compiler Usage</h2>
          <p>
            The interactive browser compiler sandbox is intended strictly for testing C, C++, and Python learning exercises. Automated abuse, denial-of-service attempts, or execution of malicious payloads is strictly prohibited.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-xl font-bold text-white font-heading">4. Intellectual Property &amp; Attribution</h2>
          <p>
            Tutorial explanations, course structures, visual simulators, and branding belong to {SITE_INFO.legalName}. Learners may adapt example code snippets in personal and academic projects with attribution to {SITE_INFO.name}. Automated bulk scraping for commercial model training without explicit permission is disallowed as declared in our <Link href="/robots.txt" className="text-brand hover:underline">robots.txt</Link>.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-xl font-bold text-white font-heading">5. Limitation of Liability</h2>
          <p>
            {SITE_INFO.name} and {SITE_INFO.legalName} provide all materials on an &ldquo;as-is&rdquo; basis and shall not be liable for hardware damage, component short-circuits, or indirect damages resulting from implementing tutorials or third-party datasheets.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-xl font-bold text-white font-heading">6. Contact</h2>
          <p>
            Questions regarding these terms may be directed to{' '}
            <a href={SITE_INFO.emailHref} className="text-brand hover:underline">
              {SITE_INFO.email}
            </a>{' '}
            or via our <Link href="/contact" className="text-brand hover:underline">Contact page</Link>. See also our{' '}
            <Link href="/privacy" className="text-brand hover:underline">Privacy Policy</Link>.
          </p>
        </section>
      </div>
    </div>
  );
}
