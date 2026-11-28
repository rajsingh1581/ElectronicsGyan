import { SITE_INFO, getSiteUrl } from '@/lib/siteConfig';

export default function StructuredData() {
  const siteUrl = getSiteUrl();

  const jsonLd = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'Organization',
        '@id': `${siteUrl}/#organization`,
        name: SITE_INFO.name,
        legalName: SITE_INFO.legalName,
        url: siteUrl,
        logo: {
          '@type': 'ImageObject',
          url: `${siteUrl}/icon.svg`,
        },
        description: SITE_INFO.description,
        email: SITE_INFO.email,
        telephone: SITE_INFO.telephone,
        address: {
          '@type': 'PostalAddress',
          streetAddress: SITE_INFO.address.streetAddress,
          addressLocality: SITE_INFO.address.addressLocality,
          addressRegion: SITE_INFO.address.addressRegion,
          postalCode: SITE_INFO.address.postalCode,
          addressCountry: SITE_INFO.address.addressCountry,
        },
        contactPoint: [
          {
            '@type': 'ContactPoint',
            telephone: SITE_INFO.telephone,
            email: SITE_INFO.email,
            contactType: 'customer support',
            availableLanguage: ['English', 'Hindi'],
          },
        ],
        sameAs: SITE_INFO.sameAs,
      },
      {
        '@type': 'WebSite',
        '@id': `${siteUrl}/#website`,
        url: siteUrl,
        name: SITE_INFO.name,
        description: SITE_INFO.description,
        publisher: {
          '@id': `${siteUrl}/#organization`,
        },
        potentialAction: {
          '@type': 'SearchAction',
          target: {
            '@type': 'EntryPoint',
            urlTemplate: `${siteUrl}/tutorial?q={search_term_string}`,
          },
          'query-input': 'required name=search_term_string',
        },
      },
      {
        '@type': 'EducationalOrganization',
        '@id': `${siteUrl}/#academy`,
        name: `${SITE_INFO.name} Engineering Academy`,
        url: `${siteUrl}/tutorial`,
        parentOrganization: {
          '@id': `${siteUrl}/#organization`,
        },
        description:
          'Hands-on embedded systems, RTOS, STM32, Arduino, Raspberry Pi, Python, C, and C++ masterclass tracks.',
      },
      {
        '@type': 'WebApplication',
        '@id': `${siteUrl}/#compiler-app`,
        name: `${SITE_INFO.name} Online C, C++ & Python Compiler`,
        url: `${siteUrl}/compiler`,
        applicationCategory: 'DeveloperApplication',
        operatingSystem: 'All',
        description: 'Interactive browser compiler sandbox for C, C++, and Python scripts with custom stdin.',
        publisher: {
          '@id': `${siteUrl}/#organization`,
        },
        offers: {
          '@type': 'Offer',
          price: '0',
          priceCurrency: 'USD',
        },
      },
    ],
  };

  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
    />
  );
}
