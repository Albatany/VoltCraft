import type { MetadataRoute } from 'next';
import { NAV, SITE } from '@/lib/site';

/** One address per page. Both languages live on the same page, so there are no alternates. */
export default function sitemap(): MetadataRoute.Sitemap {
  return NAV.map(({ href }) => ({ url: `${SITE}${href === '/' ? '' : href}`, lastModified: new Date(), changeFrequency: 'monthly', priority: href === '/' ? 1 : 0.7 }));
}
