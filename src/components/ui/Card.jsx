import React from 'react';

export default function Card({ hover = false, className = '', children, ...props }) {
  return (
    <div
      className={`ws-card ${hover ? 'nb-interactive cursor-pointer' : ''} ${className}`}
      {...props}
    >
      {children}
    </div>
  );
}