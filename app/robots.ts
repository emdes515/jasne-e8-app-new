import type { MetadataRoute } from 'next';

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: '*',
      allow: ['/', '/pro', '/prywatnosc'],
      disallow: ['/loading-preview', '/api/'],
    },
    sitemap: 'https://e8jasne.pl/sitemap.xml',
  };
}
