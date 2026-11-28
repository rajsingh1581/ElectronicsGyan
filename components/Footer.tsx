import Link from 'next/link';
import { Mail, Phone, MapPin } from 'lucide-react';
import Logo from '@/components/Logo';
import { SITE_INFO } from '@/lib/siteConfig';

export default function Footer() {
  return (
    <footer className="w-full bg-panel py-12 border-t border-panel-border mt-auto">
      <div className="max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8 pb-8 border-b border-panel-border/60">
          {/* Brand */}
          <div className="space-y-4">
            <Link href="/" aria-label="Electronics Gyan Home" className="inline-flex items-center">
              <Logo layout="horizontal" size="md" />
            </Link>
            <p className="text-xs text-gray-400 leading-relaxed max-w-xs">
              {SITE_INFO.description}
            </p>
          </div>

          {/* Learning & Tools */}
          <div>
            <h3 className="text-xs font-bold text-white uppercase tracking-wider mb-4">Platform</h3>
            <ul className="space-y-2.5 text-sm text-gray-400">
              <li>
                <Link href="/tutorial" className="hover:text-brand transition-colors">
                  Engineering Tutorials
                </Link>
              </li>
              <li>
                <Link href="/projects" className="hover:text-brand transition-colors">
                  Engineering Projects
                </Link>
              </li>
              <li>
                <Link href="/compiler" className="hover:text-brand transition-colors">
                  Online C / C++ / Python Compilers
                </Link>
              </li>
              <li>
                <Link href="/partner" className="hover:text-brand transition-colors">
                  Partner With Us
                </Link>
              </li>
            </ul>
          </div>

          {/* Company & Legal */}
          <div>
            <h3 className="text-xs font-bold text-white uppercase tracking-wider mb-4">Company &amp; Legal</h3>
            <ul className="space-y-2.5 text-sm text-gray-400">
              <li>
                <Link href="/about" className="hover:text-brand transition-colors">
                  About Electronics Gyan
                </Link>
              </li>
              <li>
                <Link href="/contact" className="hover:text-brand transition-colors">
                  Contact Us
                </Link>
              </li>
              <li>
                <Link href="/terms" className="hover:text-brand transition-colors">
                  Terms of Service
                </Link>
              </li>
              <li>
                <Link href="/privacy" className="hover:text-brand transition-colors">
                  Privacy Policy
                </Link>
              </li>
            </ul>
          </div>

          {/* Machine-Readable Contact & Agent Discovery */}
          <div>
            <h3 className="text-xs font-bold text-white uppercase tracking-wider mb-4">Contact &amp; Agents</h3>
            <ul className="space-y-2.5 text-sm text-gray-400">
              <li className="flex items-center gap-2">
                <Mail className="w-4 h-4 text-brand shrink-0" />
                <a href={SITE_INFO.emailHref} className="hover:text-brand transition-colors break-all">
                  {SITE_INFO.email}
                </a>
              </li>
              <li className="flex items-center gap-2">
                <Phone className="w-4 h-4 text-brand shrink-0" />
                <a href={SITE_INFO.telephoneHref} className="hover:text-brand transition-colors">
                  {SITE_INFO.telephone}
                </a>
              </li>
              <li className="flex items-start gap-2">
                <MapPin className="w-4 h-4 text-brand shrink-0 mt-0.5" />
                <span className="text-xs text-gray-400">
                  {SITE_INFO.address.addressLocality}, {SITE_INFO.address.addressRegion} {SITE_INFO.address.postalCode}, {SITE_INFO.address.addressCountry}
                </span>
              </li>
              <li className="pt-1 flex flex-wrap gap-3 text-xs font-mono">
                <a href="/llms.txt" className="text-gray-400 hover:text-brand transition-colors">
                  llms.txt
                </a>
                <a href="/sitemap.xml" className="text-gray-400 hover:text-brand transition-colors">
                  sitemap.xml
                </a>
                <a href="/.well-known/mcp/server-card.json" className="text-gray-400 hover:text-brand transition-colors">
                  MCP Card
                </a>
              </li>
            </ul>
          </div>
        </div>

        <div className="pt-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-gray-500">
          <p>
            Copyright © {new Date().getFullYear()} {SITE_INFO.legalName} ({SITE_INFO.name}). All rights reserved.
          </p>
          <div className="flex items-center gap-4">
            <Link href="/about" className="hover:text-gray-300 transition-colors">
              About
            </Link>
            <Link href="/contact" className="hover:text-gray-300 transition-colors">
              Contact
            </Link>
            <Link href="/terms" className="hover:text-gray-300 transition-colors">
              Terms
            </Link>
            <Link href="/privacy" className="hover:text-gray-300 transition-colors">
              Privacy
            </Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
