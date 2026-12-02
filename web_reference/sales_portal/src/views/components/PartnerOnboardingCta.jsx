import React from 'react';
import { Link } from 'react-router-dom';
import Icon from './Icon';

const ONBOARD_PATH = '/partners/onboard';

/**
 * Partners header CTA — opens Partners → Onboard (type tabs on that page).
 */
export default function PartnerOnboardingCta({ label = 'Register Partner', variant = 'default' }) {
  const isPrimary = variant === 'primary';

  return (
    <div className="relative z-30" data-onboarding="partners-onboard">
      <Link
        to={ONBOARD_PATH}
        className={isPrimary
          ? 'inline-flex items-center gap-2 px-4 py-2 rounded-lg text-white font-semibold text-xs bg-gradient-to-r from-red-600 to-red-500 hover:from-red-500 hover:to-red-600 shadow-md shadow-red-950/50 border border-red-500/40 transition'
          : 'inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-brand-600/20 text-brand-400 border border-brand-600/30 text-sm font-medium hover:bg-brand-600/30 transition-all duration-300 ease-premium'}
      >
        <Icon name={isPrimary ? 'plus' : 'lock'} className="w-4 h-4" />
        <span>{label}</span>
      </Link>
    </div>
  );
}
