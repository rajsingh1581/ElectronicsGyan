import type { Metadata } from 'next';
import Link from 'next/link';
import { Shield } from 'lucide-react';
import { SITE_INFO } from '@/lib/siteConfig';

export const metadata: Metadata = {
  title: 'Privacy Policy | Electronics Gyan',
  description:
    'Privacy policy explaining local browser storage, contact inquiries, and engineering tool usage on Electronics Gyan.',
  alternates: {
    canonical: '/privacy',
  },
};

export default function PrivacyPage() {
  return (
    <div className="w-full max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-16 space-y-10">
      <div className="space-y-4 border-b border-panel-border pb-8">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-brand/10 border border-brand/30 text-brand text-xs font-semibold uppercase tracking-wider">
          <Shield className="w-3.5 h-3.5" /> Privacy &amp; Data Handling
        </div>
        <h1 className="text-3xl sm:text-5xl font-extrabold font-heading text-white">Privacy Policy</h1>
        <p className="text-sm text-gray-400">
          Operated by {SITE_INFO.legalName} • Effective Date: November 28, 2026
        </p>
      </div>

      <div className="space-y-8 text-sm sm:text-base text-gray-300 leading-relaxed">
        <section className="space-y-2">
          <h2 className="text-xl font-bold text-white font-heading">1. Information We Collect</h2>
          <p>
            When you submit an inquiry on our <Link href="/contact" className="text-brand hover:underline">Contact</Link> or <Link href="/partner" className="text-brand hover:underline">Partner</Link> pages, we collect only the name, email, phone number, and project message you voluntarily submit so our team can respond.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-xl font-bold text-white font-heading">2. Local Browser Storage</h2>
          <p>
            Tutorial topic completion milestones are stored locally in your browser via <code className="bg-panel px-1.5 py-0.5 rounded text-brand">localStorage</code> and are not transmitted to third-party advertising trackers.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-xl font-bold text-white font-heading">3. Contact &amp; Data Requests</h2>
          <p>
            To request deletion or updates to any submitted inquiry details, email{' '}
            <a href={SITE_INFO.emailHref} className="text-brand hover:underline">
              {SITE_INFO.email}
            </a>{' '}
            or call <a href={SITE_INFO.telephoneHref} className="text-brand hover:underline">{SITE_INFO.telephone}</a>.
          </p>
        </section>
      </div>
    </div>
  );
}
