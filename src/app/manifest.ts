import type { MetadataRoute } from 'next';
import { NAME } from '@/lib/site';

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: '/', name: NAME, short_name: 'VoltCraft', lang: 'id', start_url: '/', scope: '/', display: 'standalone',
    description: 'Rakit, solder, program, dan rusakkan rangkaian robotika langsung di browser. Build, solder, program and break robotics circuits in your browser.',
    background_color: '#f3efe6', theme_color: '#f3efe6', categories: ['education', 'productivity'],
    icons: [
      { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' },
      { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png' },
      { src: '/icons/maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
      { src: '/assets/voltcraft-logo.svg', sizes: 'any', type: 'image/svg+xml' },
    ],
  };
}
