import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { ImageResponse } from 'next/og';
import { UI } from '@/lib/i18n/ui';
import { BLUE, POSTER, poster } from '@/lib/render/poster';
import { CARD_ALT } from '@/lib/seo';

export const alt = CARD_ALT;
export const size = POSTER;
export const contentType = 'image/png';

const file = (path: string) => readFile(join(process.cwd(), 'src', path));
const png = async (name: string) => `data:image/png;base64,${(await file(`assets/og/${name}.png`)).toString('base64')}`;

export default async function Image() {
  const [black, medium, owl, ukm, unja] = await Promise.all([file('fonts/og-black.ttf'), file('fonts/og-medium.ttf'), png('owl'), png('ukm'), png('unja')]);
  const sheet = `data:image/svg+xml;base64,${Buffer.from(poster()).toString('base64')}`;
  return new ImageResponse(
    (
      <div style={{ width: '100%', height: '100%', display: 'flex', fontFamily: 'Recursive', color: BLUE.line }}>
        <img src={sheet} alt="" width={size.width} height={size.height} style={{ position: 'absolute', top: 0, left: 0 }} />
        <div style={{ position: 'absolute', left: 62, top: 54, width: 600, display: 'flex', flexDirection: 'column' }}>
          <div style={{ display: 'flex', alignItems: 'center' }}><img src={owl} alt="" width={105} height={105} /></div>
          <div style={{ display: 'flex', flexDirection: 'column', marginTop: 14, fontSize: 94, lineHeight: 0.94, fontWeight: 900, letterSpacing: -2 }}><span>ROBOTICS:</span><span>VOLTCRAFT</span></div>
          <div style={{ display: 'flex', width: 470, marginTop: 24, fontSize: 27, lineHeight: 1.32, fontWeight: 500 }}>{UI.tagline.en}</div>
        </div>
        <div style={{ position: 'absolute', left: 62, bottom: 58, display: 'flex', alignItems: 'center', padding: '12px 26px 12px 14px', borderRadius: 12, background: BLUE.amber, color: BLUE.ink }}>
          <img src={ukm} alt="" width={74} height={74} style={{ borderRadius: 37, background: BLUE.white }} />
          <div style={{ display: 'flex', flexDirection: 'column', margin: '0 22px 0 18px', lineHeight: 1.2 }}><span style={{ fontSize: 29, fontWeight: 900 }}>UKM ROBOTIKA & OTOMASI</span><span style={{ fontSize: 23, fontWeight: 500 }}>UNIVERSITAS JAMBI</span></div>
          <img src={unja} alt="" width={65} height={66} />
        </div>
      </div>
    ),
    { ...size, fonts: [{ name: 'Recursive', data: black, weight: 900, style: 'normal' }, { name: 'Recursive', data: medium, weight: 500, style: 'normal' }] },
  );
}
