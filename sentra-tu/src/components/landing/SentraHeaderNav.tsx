'use client';

import Link from 'next/link';
import GooeyNav from '@/components/bits/gooey-nav';

const NAV_ITEMS = [
  { label: 'Beranda', href: '/#beranda' },
  { label: 'Alur kerja', href: '/#perjalanan' },
  { label: 'Ringkasan', href: '/#ringkasan-akhir' },
];

export function SentraHeaderNav() {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap', justifyContent: 'flex-end' }}>
      <GooeyNav
        items={NAV_ITEMS}
        initialActiveIndex={0}
        theme="light"
        color="#123568"
        activeTextColor="#fffdf8"
        size="sm"
        frame
        particleCount={15}
        spread={56}
        animationTime={600}
        timeVariance={300}
        gooeyness={0.5}
        wobble={0.5}
        hoverEffect
      />
      <Link href="/masuk" className="header-login">
        Masuk ke SENTRA
      </Link>
    </div>
  );
}
