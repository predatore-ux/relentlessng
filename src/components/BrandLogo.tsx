import React from 'react';

export default function BrandLogo({ className = "h-10 w-auto", color = "currentColor" }: { className?: string, color?: string }) {
  return (
    <svg 
      viewBox="0 0 100 100" 
      fill="none" 
      className={className}
      xmlns="http://www.w3.org/2000/svg"
    >
      {/* 
        Ultra-refined Relentless Warrior Helmet 
        Matching the provided logo attachment
      */}
      <path 
        d="M50 5C32 5 20 15 20 40C20 60 18 80 5 95C30 90 40 85 50 95C60 85 70 90 95 95C82 80 80 60 80 40C80 15 68 5 50 5Z" 
        fill={color} 
      />
      {/* Eye Slits - Precise match to attachment curves */}
      <path 
        d="M32 38C38 48 44 58 44 68" 
        stroke="white" 
        strokeWidth="3.5" 
        strokeLinecap="round" 
      />
      <path 
        d="M68 38C62 48 56 58 56 68" 
        stroke="white" 
        strokeWidth="3.5" 
        strokeLinecap="round" 
      />
      {/* Center Beak/Nose Piece */}
      <path 
        d="M50 55C44 70 47 88 50 94C53 88 56 70 50 55Z" 
        fill="white" 
      />
      <path 
        d="M50 62V92" 
        stroke={color} 
        strokeWidth="1.2" 
      />
    </svg>
  );
}
