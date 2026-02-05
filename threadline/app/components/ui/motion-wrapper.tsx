'use client';

import { ReactNode, useEffect, useState } from 'react';
import { usePathname } from 'next/navigation';
import { MOTION } from '@/lib/motion';

interface MotionWrapperProps {
  children: ReactNode;
  className?: string;
}

/**
 * Wraps content with route transition animations
 * Fades + slight y-translate on route changes
 */
export function MotionWrapper({ children, className = '' }: MotionWrapperProps) {
  const pathname = usePathname();
  const [isVisible, setIsVisible] = useState(true);
  const [displayChildren, setDisplayChildren] = useState(children);

  useEffect(() => {
    // On route change, fade out, swap content, fade in
    setIsVisible(false);
    
    const timer = setTimeout(() => {
      setDisplayChildren(children);
      setIsVisible(true);
    }, MOTION.duration.normal);

    return () => clearTimeout(timer);
  }, [pathname, children]);

  return (
    <div
      className={className}
      style={{
        opacity: isVisible ? 1 : 0,
        transform: isVisible ? 'translateY(0)' : 'translateY(8px)',
        transition: `opacity ${MOTION.duration.normal}ms ${MOTION.easing.easeOut}, transform ${MOTION.duration.normal}ms ${MOTION.easing.easeOut}`,
      }}
    >
      {displayChildren}
    </div>
  );
}
