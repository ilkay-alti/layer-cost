import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'LayerCost — 3D Baskı Stok & Maliyet Yönetimi',
    short_name: 'LayerCost',
    description:
      '3D baskı atölyeleri için .3mf/.gcode analizi, 7 kalemli COGS hesaplayıcı, QR üretim takibi, bayi konsinye ve finansal P&L Micro-SaaS.',
    start_url: '/dashboard',
    display: 'standalone',
    background_color: '#09090b',
    theme_color: '#09090b',
    lang: 'tr',
    icons: [
      {
        src: '/icon.svg',
        sizes: 'any',
        type: 'image/svg+xml',
        purpose: 'maskable',
      },
    ],
  };
}
