import React from 'react';

interface FieldwiseLogoProps {
  compact?: boolean;
}

export const FieldwiseLogo: React.FC<FieldwiseLogoProps> = ({ compact = false }) => {
  return (
    <div className="flex items-center gap-2.5 select-none">
      <svg
        width="34"
        height="34"
        viewBox="0 0 36 36"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className="shrink-0"
      >
        {/* Outer agricultural field frame */}
        <rect
          x="2"
          y="2"
          width="32"
          height="32"
          rx="8"
          fill="#14532D"
        />
        {/* Contour / zone division lines */}
        <path
          d="M7 24C12.5 21.5 18.5 21.5 29 25"
          stroke="#86EFAC"
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeOpacity="0.65"
        />
        <path
          d="M7 28.5C13.5 26.5 20.5 26.5 29 29"
          stroke="#4ADE80"
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeOpacity="0.45"
        />
        {/* Rising crop leaf */}
        <path
          d="M18 22V11M18 17C18 13 22 10 26 10.5C26 14.5 23 17.5 18 17ZM18 15C18 11.5 14.5 9 10.5 9.5C10.5 13 13.5 15.5 18 15Z"
          stroke="#FFFFFF"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        {/* Subtle drone survey crosshair corners */}
        <path
          d="M7.5 10.5V7.5H10.5M25.5 7.5H28.5V10.5"
          stroke="#BBF7D0"
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
      {!compact && (
        <div className="leading-none">
          <span className="font-display text-lg font-bold tracking-tight text-green-950 whitespace-nowrap">
            FIELDWISE
          </span>
        </div>
      )}
    </div>
  );
};
