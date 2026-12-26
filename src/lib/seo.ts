import type { Metadata } from 'next';
import { META } from './curriculum/meta';
import { CLUB, LINKS, MAKER, MINE, NAME, SITE, UNIVERSITY } from './site';

/** What the shared poster shows. */
export const CARD_ALT = 'Robotics: VoltCraft, by UKM Robotika dan Otomasi, Universitas Jambi. A hand-inked blueprint of an Arduino Uno being put together.';
const card = (url: string) => [{ url, width: 1200, height: 630, alt: CARD_ALT }];

/** Title, description, keywords, canonical address and social card of one page. */
export function meta(path: string, title: string, description: string, keywords: readonly string[]): Metadata {
  const full = path === '/' ? title : `${title} | ${NAME}`;
  return {
    title: { absolute: full }, description, keywords: [...keywords],
    alternates: { canonical: path },
    openGraph: { type: 'website', url: `${SITE}${path}`, siteName: NAME, title: full, description, locale: 'en_US', alternateLocale: ['id_ID'], images: card('/opengraph-image') },
    twitter: { card: 'summary_large_image', title: full, description, images: card('/twitter-image') },
  };
}

/** The club, for search engines. */
export const ORG = {
  '@type': 'EducationalOrganization', '@id': `${SITE}/ukm#club`, name: `${CLUB}, ${UNIVERSITY}`, url: `${SITE}/ukm`, logo: `${SITE}/assets/ukm-robotika-unja.png`,
  sameAs: Object.values(LINKS), parentOrganization: { '@type': 'CollegeOrUniversity', name: UNIVERSITY, url: 'https://www.unja.ac.id/' },
};
/** The developer. The email address stays on the page itself, behind its button. */
export const PERSON = {
  '@type': 'Person', '@id': `${SITE}/developer#person`, name: MAKER, url: `${SITE}/developer`, sameAs: [MINE.github, MINE.web], affiliation: { '@type': 'CollegeOrUniversity', name: UNIVERSITY, url: 'https://www.unja.ac.id/' },
};
export const APP = {
  '@type': 'WebApplication', '@id': `${SITE}/#app`, name: NAME, url: `${SITE}/`, applicationCategory: 'EducationalApplication', operatingSystem: 'Any', browserRequirements: 'Requires JavaScript',
  inLanguage: ['id', 'en'], isAccessibleForFree: true, offers: { '@type': 'Offer', price: 0, priceCurrency: 'IDR' }, creator: { '@id': PERSON['@id'] }, sponsor: { '@id': ORG['@id'] },
  description: 'A 3D electronics workbench where you place parts, run wires, write Arduino code and see what really happens, with boards such as the Arduino Uno and ESP32-S3.',
};
export const COURSE = {
  '@type': 'Course', name: 'Electronics and robotics with VoltCraft', url: `${SITE}/learn`, inLanguage: ['id', 'en'], isAccessibleForFree: true, provider: ORG,
  description: 'An empty 3D workbench, thirteen devices to build and test, and a robot arena, with a reference for formulas, colour codes and parts.',
  offers: { '@type': 'Offer', category: 'Free', price: 0, priceCurrency: 'IDR' }, hasCourseInstance: { '@type': 'CourseInstance', courseMode: 'Online' },
  syllabusSections: META.map((m, i) => ({ '@type': 'Syllabus', position: i + 1, name: m.name.en, description: m.blurb.en })),
};
