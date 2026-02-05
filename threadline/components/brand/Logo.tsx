'use client';

import Image from 'next/image';
import Link from 'next/link';
import { BRAND } from '@/lib/brand/brand';

type LogoSize = 'sm' | 'md' | 'lg';

interface LogoProps {
  size?: LogoSize;
  href?: string;
  className?: string;
}

const sizeMap: Record<LogoSize, { width: number; height: number }> = {
  sm: { width: 100, height: 32 },
  md: { width: 140, height: 44 },
  lg: { width: 180, height: 56 },
};

export default function Logo({ size = 'md', href, className = '' }: LogoProps) {
  const dimensions = sizeMap[size];
  
  const imageElement = (
    <Image
      src={BRAND.assets.logo.src}
      alt={BRAND.assets.logo.alt}
      width={dimensions.width}
      height={dimensions.height}
      className={`object-contain ${className}`}
      priority
    />
  );

  if (href) {
    return (
      <Link 
        href={href} 
        className="inline-block transition-opacity hover:opacity-80"
        style={{ transitionDuration: BRAND.motion.durations.fast }}
      >
        {imageElement}
      </Link>
    );
  }

  return <div className="inline-block">{imageElement}</div>;
}
