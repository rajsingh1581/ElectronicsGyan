export const SITE_INFO = {
  name: 'Electronics Gyan',
  legalName: 'Nandini Enterprises',
  tagline: 'Learn | Build | Innovate',
  description:
    'Engineering education and embedded systems platform offering curated tutorials for RTOS, STM32, Arduino, Raspberry Pi, Python, C, and C++, hardware project BOMs and schematics, and an interactive online compiler.',
  defaultUrl: 'https://electronicsgyan.com',
  email: 'infoelectronics.gyan@gmail.com',
  telephone: '+91-9799582552',
  telephoneHref: 'tel:+919799582552',
  emailHref: 'mailto:infoelectronics.gyan@gmail.com',
  whatsappUrl: 'https://wa.me/919799582552',
  mapsUrl: 'https://maps.app.goo.gl/JoZMKiT2UCPHVCFG9',
  address: {
    streetAddress: 'Krishna Bhavan, 18/25, Shree Colony, Jogiyon Ki Dhani, Super Market, Jaisingh Pura Khor',
    addressLocality: 'Jaipur',
    addressRegion: 'Rajasthan',
    postalCode: '302027',
    addressCountry: 'IN',
  },
  sameAs: [
    'https://github.com/electronicsgyan',
    'https://www.youtube.com/@electronicsgyan',
    'https://www.linkedin.com/company/electronics-gyan',
    'https://x.com/electronicsgyan',
    'https://maps.app.goo.gl/JoZMKiT2UCPHVCFG9',
  ],
} as const;

export interface SitemapPageEntry {
  path: string;
  title: string;
  description: string;
  changeFrequency: 'daily' | 'weekly' | 'monthly';
  priority: number;
}

export const SITE_PAGES: SitemapPageEntry[] = [
  {
    path: '/',
    title: 'Electronics Gyan - Engineering Projects, Tutorials & Online Compilers',
    description: SITE_INFO.description,
    changeFrequency: 'daily',
    priority: 1.0,
  },
  {
    path: '/about',
    title: 'About Electronics Gyan | Nandini Enterprises',
    description: 'Learn about Electronics Gyan, our embedded hardware engineering mission, lab in Jaipur, and curated learning tracks.',
    changeFrequency: 'monthly',
    priority: 0.8,
  },
  {
    path: '/projects',
    title: 'Engineering Projects Hub',
    description: 'Browse electronics, mechanical, instrumentation, and software engineering project ideas with BOMs and schematics.',
    changeFrequency: 'weekly',
    priority: 0.9,
  },
  {
    path: '/tutorial',
    title: 'Engineering Tutorials Directory',
    description: 'Structured interactive tutorials for RTOS, STM32, Arduino, Raspberry Pi, Python, C, and C++.',
    changeFrequency: 'weekly',
    priority: 0.9,
  },
  {
    path: '/tutorial/rtos',
    title: 'RTOS Masterclass Syllabus',
    description: 'Real-Time Operating Systems architecture, scheduling, mutexes, semaphores, queues, ISRs, and memory management.',
    changeFrequency: 'weekly',
    priority: 0.85,
  },
  {
    path: '/tutorial/stm32',
    title: 'STM32 ARM Cortex-M Syllabus',
    description: 'STM32 HAL and bare-metal register guides covering GPIO, EXTI, timers, PWM, ADC, DMA, UART, I2C, and SPI.',
    changeFrequency: 'weekly',
    priority: 0.85,
  },
  {
    path: '/tutorial/arduino',
    title: 'Arduino AVR & ESP32 Syllabus',
    description: 'Digital/analog I/O, non-blocking millis(), interrupts, sensor buses, and ESP32 Wi-Fi programming.',
    changeFrequency: 'weekly',
    priority: 0.85,
  },
  {
    path: '/tutorial/raspberry-pi',
    title: 'Raspberry Pi & RP2040 Pico Syllabus',
    description: 'Linux systemd services, libgpiod, I2C/SPI drivers, RP2040 dual-core FIFO, PIO assembly, and DMA.',
    changeFrequency: 'weekly',
    priority: 0.85,
  },
  {
    path: '/tutorial/python',
    title: 'Python Internals & Automation Syllabus',
    description: 'CPython bytecode, reference counting, collections, generators, decorators, asyncio, and NumPy vectorization.',
    changeFrequency: 'weekly',
    priority: 0.85,
  },
  {
    path: '/tutorial/c',
    title: 'C Systems & Embedded Syllabus',
    description: 'GCC 4-stage pipeline, stdint bitwise masks, pointers, dynamic heap memory, structs, unions, and safe strings.',
    changeFrequency: 'weekly',
    priority: 0.85,
  },
  {
    path: '/tutorial/cpp',
    title: 'Modern C++ OOP & Systems Syllabus',
    description: 'RAII scope guards, smart pointers, move semantics, vtables, STL containers, templates, and concurrency.',
    changeFrequency: 'weekly',
    priority: 0.85,
  },
  {
    path: '/compiler',
    title: 'Online C, C++ & Python Compilers',
    description: 'Fast interactive sandbox compiler and execution environment for C, C++, and Python.',
    changeFrequency: 'weekly',
    priority: 0.9,
  },
  {
    path: '/contact',
    title: 'Contact Electronics Gyan',
    description: 'Reach our engineering support team for project guidance, component questions, and partnership inquiries.',
    changeFrequency: 'monthly',
    priority: 0.8,
  },
  {
    path: '/partner',
    title: 'Partner With Us',
    description: 'Collaborate with Electronics Gyan on hardware sponsorships, technical tutorials, and engineering education.',
    changeFrequency: 'monthly',
    priority: 0.7,
  },
  {
    path: '/terms',
    title: 'Terms of Service',
    description: 'Terms and conditions governing use of Electronics Gyan educational content, tutorials, and online compilers.',
    changeFrequency: 'monthly',
    priority: 0.5,
  },
  {
    path: '/privacy',
    title: 'Privacy Policy',
    description: 'Privacy policy explaining local progress storage, contact inquiries, and data handling on Electronics Gyan.',
    changeFrequency: 'monthly',
    priority: 0.5,
  },
];

function isValidHttpUrl(value: string | undefined): value is string {
  if (!value) return false;
  try {
    const parsed = new URL(value);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export function getSiteUrl(): string {
  if (isValidHttpUrl(process.env.NEXT_PUBLIC_SITE_URL)) {
    return process.env.NEXT_PUBLIC_SITE_URL.replace(/\/+$/, '');
  }
  if (isValidHttpUrl(process.env.APP_URL)) {
    return process.env.APP_URL.replace(/\/+$/, '');
  }
  return SITE_INFO.defaultUrl;
}

export function getRequestOrigin(headers: Headers): string {
  const forwardedHost = headers.get('x-forwarded-host');
  const host = (forwardedHost || headers.get('host') || '').split(',')[0].trim();
  const protoHeader = headers.get('x-forwarded-proto');
  const proto = (protoHeader || 'https').split(',')[0].trim();

  if (host && !host.startsWith('0.0.0.0')) {
    const resolvedProto = host.startsWith('localhost') || host.startsWith('127.0.0.1') ? 'http' : proto;
    return `${resolvedProto}://${host}`;
  }

  return getSiteUrl();
}
