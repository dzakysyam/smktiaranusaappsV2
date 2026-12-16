'use client';

import type { CSSProperties } from 'react';

export interface StickerPeelProps {
  imageSrc: string;
  width?: number;
  rotate?: number;
  finish?: 'gloss' | 'matte' | 'holo';
  className?: string;
  style?: CSSProperties;
  [key: string]: unknown;
}

export function StickerPeel({
  imageSrc,
  width = 48,
  rotate = 0,
  className = '',
  style,
}: StickerPeelProps) {
  return (
    <span
      className={`navbar-logo-sticker${className ? ` ${className}` : ''}`}
      style={{
        width,
        height: width,
        minWidth: width,
        maxWidth: width,
        flexShrink: 0,
        overflow: 'hidden',
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        transform: rotate ? `rotate(${rotate}deg)` : undefined,
        ...style,
      }}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={imageSrc}
        alt="Logo SMK Tiara Nusa"
        width={width}
        height={width}
        decoding="async"
        style={{ width, height: width, maxWidth: width, maxHeight: width, objectFit: 'contain', display: 'block' }}
        className="navbar-logo-sticker-fallback"
      />
    </span>
  );
}

export function NavbarLogoSticker({
  size = 40,
  className = '',
}: {
  size?: number;
  className?: string;
}) {
  return (
    <span
      className={`navbar-logo-sticker${className ? ` ${className}` : ''}`}
      style={{
        width: size,
        height: size,
        minWidth: size,
        maxWidth: size,
        flexShrink: 0,
        overflow: 'hidden',
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
      }}
      aria-hidden="true"
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src="/logo-tiara-nusa-sticker.png"
        alt="Logo SMK Tiara Nusa"
        width={size}
        height={size}
        decoding="async"
        style={{ width: size, height: size, maxWidth: size, maxHeight: size, objectFit: 'contain', display: 'block' }}
        className="navbar-logo-sticker-fallback"
      />
    </span>
  );
}

export default StickerPeel;
