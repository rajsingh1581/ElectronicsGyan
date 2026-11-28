'use client';

import React, { useId } from 'react';

interface LogoProps {
  layout?: 'horizontal' | 'vertical' | 'icon';
  size?: 'sm' | 'md' | 'lg' | 'xl';
  className?: string;
  onClick?: () => void;
}

export default function Logo({
  layout = 'horizontal',
  size = 'md',
  className = '',
  onClick,
}: LogoProps) {
  const uid = useId().replace(/:/g, '');
  const shieldGradId = `shieldGrad-${uid}`;
  const goldCircuitId = `goldCircuit-${uid}`;
  const arrowGradId = `arrowGrad-${uid}`;

  // Determine dimensions based on size prop
  const iconClasses = {
    sm: 'w-8 h-8',
    md: 'w-9 h-9 md:w-10 md:h-10',
    lg: 'w-16 h-16 md:w-20 md:h-20',
    xl: 'w-24 h-24 md:w-32 md:h-32',
  }[size];

  const badgePadding = {
    sm: 'p-1 rounded-lg',
    md: 'p-1.5 rounded-xl',
    lg: 'p-2.5 rounded-2xl',
    xl: 'p-3.5 rounded-3xl',
  }[size];

  const wordmarkClasses = {
    sm: 'text-sm md:text-base',
    md: 'text-base md:text-lg',
    lg: 'text-xl md:text-2xl',
    xl: 'text-2xl md:text-3xl',
  }[size];

  return (
    <div
      onClick={onClick}
      className={`flex select-none flex-shrink-0 items-center ${
        layout === 'vertical' ? 'flex-col text-center gap-3' : 'flex-row gap-2.5 md:gap-3'
      } ${className}`}
    >
      {/* Crisp high-contrast icon emblem */}
      <div
        className={`shrink-0 bg-slate-900/90 border border-white/15 shadow-md flex items-center justify-center transition-transform duration-300 group-hover:scale-105 group-hover:border-brand/50 ${badgePadding}`}
      >
        <svg
          viewBox="0 0 100 100"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          className={`${iconClasses} shrink-0`}
          aria-hidden="true"
        >
          <defs>
            {/* Main shield/house blue gradient */}
            <linearGradient id={shieldGradId} x1="15" y1="15" x2="85" y2="85" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#38bdf8" />
              <stop offset="50%" stopColor="#3b82f6" />
              <stop offset="100%" stopColor="#2563eb" />
            </linearGradient>

            {/* Golden glow circuit gradient */}
            <linearGradient id={goldCircuitId} x1="30" y1="30" x2="70" y2="70" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#fbbf24" />
              <stop offset="100%" stopColor="#f97316" />
            </linearGradient>

            {/* Green accent gradient for growth arrow */}
            <linearGradient id={arrowGradId} x1="30" y1="70" x2="80" y2="20" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#9ab91a" />
              <stop offset="100%" stopColor="#bef264" />
            </linearGradient>
          </defs>

          {/* 1. LAYER 1: The Open Book at the bottom */}
          <path
            d="M 50 84 Q 32 72 12 76 Q 8 64 5 72 Q 28 58 50 71 Q 72 58 95 72 Q 92 64 88 76 Q 68 72 50 84 Z"
            fill={`url(#${shieldGradId})`}
            opacity="0.35"
          />
          {/* Main outer pages */}
          <path
            d="M 50 88 C 28 72 14 62 5 75 C 10 52 28 44 50 57"
            stroke={`url(#${shieldGradId})`}
            strokeWidth="3.5"
            strokeLinecap="round"
            fill="none"
          />
          <path
            d="M 50 88 C 72 72 86 62 95 75 C 90 52 72 44 50 57"
            stroke={`url(#${shieldGradId})`}
            strokeWidth="3.5"
            strokeLinecap="round"
            fill="none"
          />
          {/* Layered book spine lines */}
          <path
            d="M 50 57 V 88"
            stroke={`url(#${shieldGradId})`}
            strokeWidth="2.5"
            strokeLinecap="round"
            opacity="0.85"
          />

          {/* 2. LAYER 2: The Outer Hexagonal Tech / House Shield Outline */}
          <path
            d="M 50 12 L 82 34 L 82 66 L 50 58 L 18 66 L 18 34 Z"
            stroke={`url(#${shieldGradId})`}
            strokeWidth="4"
            strokeLinejoin="round"
            strokeLinecap="round"
            fill="none"
            opacity="0.95"
          />

          {/* 3. LAYER 3: Stylized Lightbulb Glow & Core Circuit Design */}
          <path
            d="M 44 51 Q 50 55 56 51 M 46 54 Q 50 57 54 54"
            stroke={`url(#${shieldGradId})`}
            strokeWidth="2.5"
            strokeLinecap="round"
            fill="none"
          />
          {/* Core Chip (Microchip) in the center */}
          <rect
            x="41"
            y="30"
            width="18"
            height="18"
            rx="3"
            fill="#0f172a"
            stroke={`url(#${goldCircuitId})`}
            strokeWidth="2.5"
          />
          {/* Tiny CPU center core */}
          <rect x="46" y="35" width="8" height="8" rx="1.5" fill={`url(#${goldCircuitId})`} />

          {/* Chip Pin Connections/Traces */}
          <path d="M 35 34 H 41 M 35 39 H 41 M 35 44 H 41" stroke={`url(#${shieldGradId})`} strokeWidth="1.8" strokeLinecap="round" />
          <path d="M 59 34 H 65 M 59 39 H 65 M 59 44 H 65" stroke={`url(#${goldCircuitId})`} strokeWidth="1.8" strokeLinecap="round" opacity="0.9" />
          <path d="M 50 24 V 30 M 50 48 V 51" stroke={`url(#${shieldGradId})`} strokeWidth="1.8" strokeLinecap="round" />

          {/* 4. LAYER 4: Circuit nodes branching outwards */}
          <path
            d="M 35 39 C 27 39 25 31 16 35"
            stroke={`url(#${shieldGradId})`}
            strokeWidth="2.5"
            strokeLinecap="round"
            fill="none"
          />
          <circle cx="16" cy="35" r="3" fill="#38bdf8" />
          <path
            d="M 35 44 C 27 48 24 53 23 58"
            stroke={`url(#${shieldGradId})`}
            strokeWidth="2.5"
            strokeLinecap="round"
            fill="none"
          />
          <circle cx="23" cy="58" r="3" fill="#38bdf8" />

          <path
            d="M 65 39 C 73 39 75 31 84 35"
            stroke={`url(#${goldCircuitId})`}
            strokeWidth="2.5"
            strokeLinecap="round"
            fill="none"
            opacity="0.9"
          />
          <circle cx="84" cy="35" r="3" fill="#fbbf24" />
          <path
            d="M 65 44 C 73 48 76 53 77 58"
            stroke={`url(#${goldCircuitId})`}
            strokeWidth="2.5"
            strokeLinecap="round"
            fill="none"
            opacity="0.9"
          />
          <circle cx="77" cy="58" r="3" fill="#fbbf24" />

          {/* 5. LAYER 5: Rising Diagonal Success/Growth Arrow */}
          <path
            d="M 32 64 L 72 24"
            stroke={`url(#${arrowGradId})`}
            strokeWidth="5"
            strokeLinecap="round"
            fill="none"
          />
          <path
            d="M 58 24 H 72 V 38"
            stroke={`url(#${arrowGradId})`}
            strokeWidth="5"
            strokeLinecap="round"
            strokeLinejoin="round"
            fill="none"
          />
        </svg>
      </div>

      {/* Render text if layout is not 'icon' */}
      {layout !== 'icon' && (
        <div className={`flex flex-col whitespace-nowrap shrink-0 ${layout === 'vertical' ? 'items-center' : 'items-start'}`}>
          <div className="flex flex-row items-center gap-1.5 font-heading leading-tight">
            <span className={`font-bold tracking-tight text-white uppercase ${wordmarkClasses}`}>
              Electronics
            </span>
            <span className={`font-black tracking-tight text-brand-light uppercase ${wordmarkClasses}`}>
              Gyan
            </span>
          </div>
          <span className="text-[9px] md:text-[10px] tracking-[0.22em] text-gray-300 uppercase font-mono font-medium -mt-0.5">
            LEARN | BUILD | INNOVATE
          </span>
        </div>
      )}
    </div>
  );
}
