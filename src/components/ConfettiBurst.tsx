import { useEffect, useState } from 'react';

interface Particle {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  rotation: number;
  color: string;
  shape: 'square' | 'circle' | 'pill';
  size: number;
}

const COLORS = ['#209dd7', '#ecad0a', '#753991', '#10b981', '#0f172a'];

export function triggerConfetti(intensity: 'small' | 'big' = 'big') {
  window.dispatchEvent(new CustomEvent('crm:confetti', { detail: { intensity } }));
}

export function ConfettiOverlay() {
  const [bursts, setBursts] = useState<Array<{ key: number; particles: Particle[] }>>([]);

  useEffect(() => {
    const handler = (e: Event) => {
      const custom = e as CustomEvent<{ intensity?: 'small' | 'big' }>;
      const count = custom.detail?.intensity === 'small' ? 22 : 48;
      const key = Date.now() + Math.random();
      const particles: Particle[] = Array.from({ length: count }).map((_, idx) => {
        const angle = -Math.PI / 2 + (Math.random() - 0.5) * 1.9;
        const speed = 6 + Math.random() * 11;
        return {
          id: idx,
          x: 50 + (Math.random() - 0.5) * 28,
          y: custom.detail?.intensity === 'small' ? 75 : 58,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          rotation: Math.random() * 360,
          color: COLORS[idx % COLORS.length],
          shape: idx % 3 === 0 ? 'circle' : idx % 3 === 1 ? 'pill' : 'square',
          size: 7 + Math.floor(Math.random() * 7),
        };
      });

      setBursts((prev) => [...prev, { key, particles }]);
      setTimeout(() => {
        setBursts((prev) => prev.filter((b) => b.key !== key));
      }, 1700);
    };

    window.addEventListener('crm:confetti', handler);
    return () => window.removeEventListener('crm:confetti', handler);
  }, []);

  if (bursts.length === 0) return null;

  return (
    <div
      aria-hidden="true"
      className="fixed inset-0 z-50 pointer-events-none overflow-hidden"
    >
      {bursts.map((burst) =>
        burst.particles.map((p) => (
          <span
            key={`${burst.key}-${p.id}`}
            className="confetti-piece"
            style={
              {
                left: `${p.x}%`,
                top: `${p.y}%`,
                width: p.shape === 'pill' ? `${p.size * 1.6}px` : `${p.size}px`,
                height: `${p.size}px`,
                backgroundColor: p.color,
                borderRadius: p.shape === 'circle' ? '9999px' : '2px',
                border: '1.5px solid #0f172a',
                '--tx': `${p.vx * 26}px`,
                '--ty': `${p.vy * 26 + 240}px`,
                '--rot': `${p.rotation + 360}deg`,
              } as React.CSSProperties
            }
          />
        ))
      )}
    </div>
  );
}
