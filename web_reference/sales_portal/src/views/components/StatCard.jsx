import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import KpiTrendBadge from './KpiTrendBadge';
import Icon, { hasIcon } from './Icon';

const COLOR_MAP = {
  brand: {
    bg: 'bg-brand-500/15',
    border: 'border-brand-500/30',
    text: 'text-brand-400',
    glow: 'from-brand-500/10',
    shadow: 'shadow-brand-500/20',
    iconBg: 'bg-brand-500/20',
    accent: 'bg-brand-500/40',
  },
  accent: {
    bg: 'bg-accent-500/10',
    border: 'border-accent-500/20',
    text: 'text-accent-400',
    glow: 'from-accent-500/8',
    shadow: 'shadow-accent-500/15',
    iconBg: 'bg-accent-500/15',
    accent: 'bg-accent-500/40',
  },
  blue: {
    bg: 'bg-blue-500/10',
    border: 'border-blue-500/20',
    text: 'text-blue-400',
    glow: 'from-blue-500/8',
    shadow: 'shadow-blue-500/15',
    iconBg: 'bg-blue-500/15',
    accent: 'bg-blue-500/40',
  },
  amber: {
    bg: 'bg-amber-500/10',
    border: 'border-amber-500/20',
    text: 'text-amber-400',
    glow: 'from-amber-500/8',
    shadow: 'shadow-amber-500/15',
    iconBg: 'bg-amber-500/15',
    accent: 'bg-amber-500/40',
  },
  emerald: {
    bg: 'bg-emerald-500/10',
    border: 'border-emerald-500/20',
    text: 'text-emerald-400',
    glow: 'from-emerald-500/8',
    shadow: 'shadow-emerald-500/15',
    iconBg: 'bg-emerald-500/15',
    accent: 'bg-emerald-500/40',
  },
  violet: {
    bg: 'bg-violet-500/10',
    border: 'border-violet-500/20',
    text: 'text-violet-400',
    glow: 'from-violet-500/8',
    shadow: 'shadow-violet-500/15',
    iconBg: 'bg-violet-500/15',
    accent: 'bg-violet-500/40',
  },
  indigo: {
    bg: 'bg-indigo-500/10',
    border: 'border-indigo-500/20',
    text: 'text-indigo-400',
    glow: 'from-indigo-500/8',
    shadow: 'shadow-indigo-500/15',
    iconBg: 'bg-indigo-500/15',
    accent: 'bg-indigo-500/40',
  },
  green: {
    bg: 'bg-green-500/10',
    border: 'border-green-500/20',
    text: 'text-green-400',
    glow: 'from-green-500/8',
    shadow: 'shadow-green-500/15',
    iconBg: 'bg-green-500/15',
    accent: 'bg-green-500/40',
  },
  orange: {
    bg: 'bg-orange-500/10',
    border: 'border-orange-500/20',
    text: 'text-orange-400',
    glow: 'from-orange-500/8',
    shadow: 'shadow-orange-500/15',
    iconBg: 'bg-orange-500/15',
    accent: 'bg-orange-500/40',
  },
  red: {
    bg: 'bg-red-500/10',
    border: 'border-red-500/20',
    text: 'text-red-400',
    glow: 'from-red-500/8',
    shadow: 'shadow-red-500/15',
    iconBg: 'bg-red-500/15',
    accent: 'bg-red-500/40',
  },
};

/**
 * Premium KPI stat card — shared hover/glow treatment for Dashboard & Inventory.
 */
export default function StatCard({
  icon,
  label,
  value,
  subtitle,
  color = 'brand',
  to,
  onClick,
  active = false,
  isLoading = false,
  trend,
  compact = false,
  actionLabel = 'View →',
}) {
  const navigate = useNavigate();
  const [isHovered, setIsHovered] = useState(false);
  const c = COLOR_MAP[color] || COLOR_MAP.brand;
  const interactive = Boolean(to || onClick);

  function handleClick() {
    if (onClick) onClick();
    else if (to) navigate(to);
  }

  const glowShadow = color === 'brand'
    ? 'rgba(239, 25, 38, 0.15)'
    : 'transparent';

  return (
    <div
      role={interactive ? 'button' : undefined}
      tabIndex={interactive ? 0 : undefined}
      onClick={interactive ? handleClick : undefined}
      onKeyDown={interactive ? (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          handleClick();
        }
      } : undefined}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      className={`
        relative overflow-hidden min-w-0 w-full text-left rounded-2xl
        ${compact ? 'p-3 sm:p-4' : 'p-5'}
        bg-surface-800 border transition-all duration-300 ease-premium
        ${active ? 'border-brand-500/40 ring-1 ring-brand-500/25' : c.border}
        ${interactive ? 'cursor-pointer' : ''}
        ${isHovered && interactive ? 'transform -translate-y-1 border-opacity-70' : ''}
      `}
      style={{
        boxShadow: isHovered && interactive
          ? `0 8px 30px -5px rgba(0, 0, 0, 0.5), 0 4px 12px -2px rgba(0, 0, 0, 0.3), 0 0 20px -5px ${glowShadow}`
          : '0 4px 20px -5px rgba(0, 0, 0, 0.4), 0 2px 8px -2px rgba(0, 0, 0, 0.2)',
      }}
    >
      <div
        className={`absolute inset-0 bg-gradient-to-br ${c.glow} to-transparent transition-opacity duration-500 ${isHovered ? 'opacity-100' : 'opacity-0'}`}
      />

      <div
        className={`absolute top-0 left-4 right-4 h-0.5 rounded-full transition-all duration-300 ${c.accent} ${isHovered || active ? 'opacity-100' : 'opacity-0'}`}
      />

      <div className="relative z-10">
        <div className={`flex items-start justify-between ${compact ? 'mb-2 sm:mb-3' : 'mb-4'}`}>
          {icon && (
            <div
              className={`
                ${compact ? 'w-9 h-9 sm:w-10 sm:h-10 text-base sm:text-lg' : 'w-12 h-12 text-xl'}
                rounded-xl ${c.iconBg} flex items-center justify-center
                transition-all duration-300
                ${isHovered ? `transform scale-110 shadow-lg ${c.shadow}` : ''}
              `}
            >
              <span>
                {typeof icon === 'string' && hasIcon(icon)
                  ? <Icon name={icon} className={compact ? 'w-4 h-4 sm:w-5 sm:h-5' : 'w-5 h-5'} />
                  : icon}
              </span>
            </div>
          )}

          <div className={`flex flex-col items-end gap-1 ${icon ? '' : 'ml-auto'}`}>
            {interactive && (
              <span
                className={`
                  text-xs ${c.text} font-medium
                  transition-all duration-300
                  ${isHovered ? 'opacity-100 transform translate-x-0' : 'opacity-0 transform translate-x-2'}
                `}
              >
                {actionLabel}
              </span>
            )}
            {!isLoading && trend && (
              <KpiTrendBadge trend={trend} />
            )}
          </div>
        </div>

        <div>
          {isLoading ? (
            <div className="space-y-2">
              <div className={`${compact ? 'h-7' : 'h-9'} w-20 skeleton rounded-lg`} />
              <div className="h-3 w-32 skeleton rounded" />
            </div>
          ) : (
            <>
              <p className={`${compact ? 'text-xl sm:text-2xl' : 'text-3xl'} font-bold ${c.text} tabular-nums tracking-tight`}>
                {typeof value === 'number' ? value.toLocaleString() : (value ?? 0)}
              </p>
              <p className={`text-slate-200 font-medium mt-1.5 capitalize truncate ${compact ? 'text-[10px] sm:text-xs uppercase tracking-wider text-slate-400' : 'text-sm'}`}>
                {label}
              </p>
              {subtitle && (
                <p className="text-slate-400 text-xs mt-1">{subtitle}</p>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
