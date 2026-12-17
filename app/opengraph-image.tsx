import { ImageResponse } from 'next/og';

export const alt = 'Z Shop — everyday essentials in Bangladesh, cash on delivery';
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

export default function OpengraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          padding: '72px',
          background: 'linear-gradient(135deg, #0E2E2A 0%, #0B5E57 100%)',
          color: '#FFFFFF',
          fontFamily: 'sans-serif',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 16, fontSize: 34, fontWeight: 800 }}>
          <span style={{ color: '#F5B841' }}>Z</span>
          <span>SHOP</span>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
          <div style={{ fontSize: 68, fontWeight: 800, lineHeight: 1.08 }}>
            Everyday essentials, delivered across Bangladesh.
          </div>
          <div style={{ fontSize: 30, color: '#E3F0ED' }}>
            Fair BDT prices · Cash on delivery · Live order tracking
          </div>
        </div>
      </div>
    ),
    { ...size },
  );
}
