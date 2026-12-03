import React from 'react';
import { LuCar, LuBike, LuTruck, LuBus } from 'react-icons/lu';

const SuvIcon = ({ className = 'w-4 h-4' }) => (
  <svg
    className={className}
    width={16}
    height={16}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={1.5}
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <path d="M5 3.5h7.5" />
    <path d="M5 17H3a1 1 0 0 1-1-1v-4.5l1-5A1.5 1.5 0 0 1 4.5 5.5H13c.7 0 1.4.4 1.8 1L17 10s2.2.5 3.5 1c.9.3 1.5 1.1 1.5 2v3a1 1 0 0 1-1 1h-2" />
    <circle cx="7" cy="17" r="2" />
    <path d="M9 17h6" />
    <circle cx="17" cy="17" r="2" />
  </svg>
);

export const getVehicleIcon = (type, className = 'w-4 h-4') => {
  const props = { className, size: 16, strokeWidth: 1.5, 'aria-hidden': true };
  switch (type?.toLowerCase()) {
    case 'suv':
      return <SuvIcon className={className} />;
    case 'bike':
    case 'motorcycle':
      return <LuBike {...props} />;
    case 'van':
      return <LuTruck {...props} />;
    case 'minibus':
      return <LuBus {...props} />;
    case 'car':
    default:
      return <LuCar {...props} />;
  }
};

export const formatVehicleType = (type) => {
  if (!type) return 'Vehicle';
  if (type.toLowerCase() === 'suv') {
    return 'SUV';
  }
  return type.charAt(0).toUpperCase() + type.slice(1);
};

export const BayPlate = ({ code, status }) => {
  const statusClass = status ? status.toLowerCase() : '';
  return (
    <span className="bay-plate">
      {status && <span className={`bay-dot ${statusClass}`} />}
      <span>{code}</span>
    </span>
  );
};
