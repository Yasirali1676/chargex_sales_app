import { Link } from 'react-router-dom';
import Icon from './Icon';

const ONBOARD_PATH = '/partners/onboard';

export default function PartnerOnboardingBanner({ pending_kyc = 0 }) {
  const pending = Number(pending_kyc) || 0;

  return (
    <div
      className="bg-surface-850 border border-surface-700 rounded-lg px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-content-muted"
      data-purpose="info-alert"
    >
      <div className="flex items-start gap-2.5 min-w-0">
        <Icon name="info" className="w-4 h-4 text-sky-500 dark:text-sky-400 shrink-0 mt-0.5" />
        <p className="leading-relaxed text-content-subtle capitalize">
          Use{' '}
          <span className="text-content font-semibold">Onboard Partner</span>
          {' '}to register a Retailer, End User, Corporate, or Installer.
          Retailer and Corporate get a OneID portal login; finish document checks under{' '}
          <span className="text-content font-medium">KYC &amp; Verifications</span>.
        </p>
      </div>
      <div className="flex items-center gap-2 shrink-0 sm:pl-2">
        <Link
          to={ONBOARD_PATH}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[11px] font-semibold text-white bg-gradient-to-r from-red-600 to-red-500 hover:from-red-500 hover:to-red-600 border border-red-500/40 shadow-sm shadow-red-950/30 transition"
        >
          <Icon name="plus" className="w-3.5 h-3.5" />
          Onboard Partner
        </Link>
        {pending > 0 && (
          <Link
            to="/partners/kyc"
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-[11px] font-semibold text-amber-700 dark:text-amber-300 bg-amber-500/10 border border-amber-500/30 hover:bg-amber-500/15 transition"
          >
            Review {pending} KYC
            <Icon name="arrowRight" className="w-3.5 h-3.5" />
          </Link>
        )}
      </div>
    </div>
  );
}
