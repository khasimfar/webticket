import React, { useState } from 'react';
import { Camera, Cpu, HardDrive, Network, Server, Zap } from 'lucide-react';

interface ProductVisualProps {
  imageUrl?: string;
  name: string;
  categoryName: string;
  brand: string;
  sku: string;
  className?: string;
}

export const ProductVisual: React.FC<ProductVisualProps> = ({
  imageUrl,
  name,
  categoryName,
  brand,
  sku,
  className = 'aspect-[4/3] w-full',
}) => {
  const [imgFailed, setImgFailed] = useState(false);

  if (imageUrl && !imgFailed) {
    return (
      <div className={`relative overflow-hidden bg-slate-100 ${className}`}>
        <img
          src={imageUrl}
          alt={name}
          referrerPolicy="no-referrer"
          onError={() => setImgFailed(true)}
          className="h-full w-full object-cover object-center transition-transform duration-300 group-hover:scale-[1.02]"
        />
      </div>
    );
  }

  const lower = categoryName.toLowerCase();
  const Icon = lower.includes('camera')
    ? Camera
    : lower.includes('disk') || lower.includes('storage')
      ? HardDrive
      : lower.includes('dvr') || lower.includes('nvr')
        ? Server
        : lower.includes('power') || lower.includes('rack')
          ? Zap
          : lower.includes('router') || lower.includes('switch')
            ? Network
            : Cpu;

  return (
    <div
      className={`relative flex flex-col justify-between bg-slate-100 border-b border-slate-200 p-5 text-slate-700 ${className}`}
    >
      <div className="flex items-center justify-between text-[11px] font-mono text-slate-500">
        <span>{brand}</span>
        <span>{sku}</span>
      </div>
      <div className="flex flex-col items-center justify-center py-3">
        <div className="flex h-14 w-14 items-center justify-center rounded-xl bg-white border border-slate-200 text-[#0B1D39]">
          <Icon className="h-7 w-7 text-[#0891B2]" aria-hidden="true" />
        </div>
        <span className="mt-2.5 text-xs font-medium text-slate-500">{categoryName}</span>
      </div>
      <div className="text-[11px] text-slate-500 truncate">{name}</div>
    </div>
  );
};
