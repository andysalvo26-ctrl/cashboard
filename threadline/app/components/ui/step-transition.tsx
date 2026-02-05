'use client';

import { ReactNode, useState, useEffect } from 'react';
import { MOTION } from '@/lib/motion';

interface StepTransitionProps {
  children: ReactNode;
  isActive: boolean;
  className?: string;
}

/**
 * Handles crossfade transitions between steps
 * Fades out old content, fades in new content
 */
export function StepTransition({ children, isActive, className = '' }: StepTransitionProps) {
  const [displayChildren, setDisplayChildren] = useState(children);
  const [isVisible, setIsVisible] = useState(isActive);

  useEffect(() => {
    if (isActive) {
      // Fade in new content
      setIsVisible(true);
      setDisplayChildren(children);
    } else {
      // Fade out old content
      setIsVisible(false);
      // Keep children during fade-out for smooth transition
      const timer = setTimeout(() => {
        setDisplayChildren(children);
      }, MOTION.duration.normal);
      return () => clearTimeout(timer);
    }
  }, [isActive, children]);

  if (!isActive && !isVisible) return null;

  return (
    <div
      className={className}
      style={{
        opacity: isVisible ? 1 : 0,
        transform: isVisible ? 'translateY(0)' : 'translateY(8px)',
        transition: `opacity ${MOTION.duration.normal}ms ${MOTION.easing.easeOut}, transform ${MOTION.duration.normal}ms ${MOTION.easing.easeOut}`,
        minHeight: isActive ? 'auto' : 0,
      }}
    >
      {displayChildren}
    </div>
  );
}
