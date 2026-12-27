import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { ImageResponse } from 'next/og';
import demo from '@/data/runs.json';

// Link preview for every page that doesn't override it: the landing page's
// headline and race bib, drawn from the demo runs.
export const alt = 'Stride Atlas: what do all your runs add up to?';
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

const total = Math.round(demo.runs.reduce((t, r) => t + r.distance, 0));
const longest = Math.max(...demo.runs.map((r) => r.distance));

export default async function Image() {
  const archivo = await readFile(join(process.cwd(), 'assets/archivo-900.ttf'));
  return new ImageResponse(
    (
      <div style={{ width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'space-between', background: '#FFD800', color: '#111', padding: '0 64px', fontFamily: 'Archivo' }}>
        <div style={{ display: 'flex', flexDirection: 'column', width: 500 }}>
          <div style={{ fontSize: 32 }}>Stride Atlas</div>
          <div style={{ fontSize: 76, lineHeight: 1, letterSpacing: '-0.025em', marginTop: 40 }}>What do all your runs add up to?</div>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', width: 520, padding: '32px 44px 40px', background: '#fff', borderRadius: 8, transform: 'rotate(3deg)', boxShadow: '0 26px 40px rgba(0,0,0,0.25)' }}>
          <div style={{ display: 'flex', justifyContent: 'center', fontSize: 168, lineHeight: 1, letterSpacing: '-0.05em' }}>{total}</div>
          <div style={{ fontSize: 26, marginTop: 8 }}>{`kilometres in ${demo.runs.length} runs`}</div>
          <div style={{ display: 'flex', justifyContent: 'space-between', height: 74, marginTop: 22 }}>
            {demo.runs.map((r) => <div key={r.id} style={{ width: 0.6 + (2.2 * r.distance) / longest, height: 74, background: '#111' }} />)}
          </div>
        </div>
      </div>
    ),
    { ...size, fonts: [{ name: 'Archivo', data: archivo, weight: 900 }] },
  );
}
