import React, { useEffect, useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import Modal from './Modal';
import {
  sendRetailerPhoneOtp,
  verifyRetailerPhoneOtp,
  sendCorporatePhoneOtp,
  verifyCorporatePhoneOtp,
  sendInstallerAdminPhoneOtp,
  verifyInstallerAdminPhoneOtp,
  sendEndUserPhoneOtp,
  verifyEndUserPhoneOtp,
} from '../../models/retailerModel';

function api_error_message(err) {
  return err?.response?.data?.ERROR_DESCRIPTION
    || err?.message
    || 'Request failed. Please try again.';
}

function api_retry_after_sec(err) {
  const raw = err?.response?.data?.DB_DATA?.retry_after_sec;
  const n = Number(raw);
  return Number.isFinite(n) && n > 0 ? Math.ceil(n) : null;
}

function otp_api_for_customer_type(customer_type) {
  const key = String(customer_type || '').trim().toUpperCase();
  if (key === 'CORPORATE') {
    return { send: sendCorporatePhoneOtp, verify: verifyCorporatePhoneOtp };
  }
  if (key === 'INSTALLER') {
    return { send: sendInstallerAdminPhoneOtp, verify: verifyInstallerAdminPhoneOtp };
  }
  if (key === 'END_USER') {
    return { send: sendEndUserPhoneOtp, verify: verifyEndUserPhoneOtp };
  }
  return { send: sendRetailerPhoneOtp, verify: verifyRetailerPhoneOtp };
}

/**
 * Pre-registration Primary Mobile OTP (Sales Portal onboard).
 * Used for Retailer / Corporate / Installer / End User when verifying phone before continue.
 */
export default function RegistrationPhoneVerifyModal({
  phone,
  countryCode = 'PK',
  customerType = 'RETAILER',
  onClose,
  onVerified,
}) {
  const phone_display = String(phone || '').trim();
  const country_code = String(countryCode || 'PK').trim().toUpperCase() || 'PK';
  const customer_type = String(customerType || 'RETAILER').trim().toUpperCase() || 'RETAILER';
  const apis = otp_api_for_customer_type(customer_type);

  const [challenge_id, setChallengeId] = useState(null);
  const [sent_phone, setSentPhone] = useState(null);
  const [otp, setOtp] = useState('');
  const [error, setError] = useState(null);
  const [cooldown_sec, setCooldownSec] = useState(0);

  useEffect(() => {
    setChallengeId(null);
    setSentPhone(null);
    setOtp('');
    setError(null);
    setCooldownSec(0);
  }, [phone_display, country_code, customer_type]);

  useEffect(() => {
    if (cooldown_sec <= 0) return undefined;
    const timer = setInterval(() => {
      setCooldownSec((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => clearInterval(timer);
  }, [cooldown_sec]);

  const send_mut = useMutation({
    mutationFn: () => apis.send({ phone: phone_display, country_code }),
    onMutate: () => setError(null),
    onSuccess: (data) => {
      setChallengeId(data?.challenge_id || null);
      setSentPhone(data?.phone || phone_display);
      setOtp('');
      const resend = Number(data?.resend_after_sec);
      setCooldownSec(Number.isFinite(resend) && resend > 0 ? Math.ceil(resend) : 60);
    },
    onError: (err) => {
      const wait = api_retry_after_sec(err);
      if (wait) setCooldownSec(wait);
      setError(api_error_message(err));
    },
  });

  const verify_mut = useMutation({
    mutationFn: () => apis.verify({
      phone: phone_display,
      country_code,
      challenge_id,
      otp: String(otp || '').trim(),
    }),
    onMutate: () => setError(null),
    onSuccess: (data) => {
      if (typeof onVerified === 'function') {
        onVerified({
          verification_token: data?.verification_token || null,
          phone: data?.phone || phone_display,
          country_code,
          customer_type,
        });
      }
    },
    onError: (err) => {
      const wait = api_retry_after_sec(err);
      if (wait) setCooldownSec(wait);
      setError(api_error_message(err));
    },
  });

  const busy = send_mut.isPending || verify_mut.isPending;
  const otp_ready = Boolean(challenge_id);
  const can_send = Boolean(phone_display) && !busy && cooldown_sec <= 0;
  const can_verify = otp_ready
    && /^\d{4,8}$/.test(String(otp || '').trim())
    && !busy;

  function handle_send() {
    if (!can_send) return;
    send_mut.mutate();
  }

  function handle_verify(e) {
    e?.preventDefault?.();
    if (!can_verify) return;
    verify_mut.mutate();
  }

  return (
    <Modal
      title="Verify Phone"
      size="md"
      stacked
      onClose={() => { if (!busy) onClose(); }}
      footer={(
        <div className="flex flex-wrap justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            disabled={busy}
            className="px-4 py-2 rounded-xl text-sm bg-surface-900 border border-default hover:border-brand-500/40 text-content transition-colors disabled:opacity-50"
          >
            Cancel
          </button>
          {!otp_ready ? (
            <button
              type="button"
              onClick={handle_send}
              disabled={!can_send}
              className="px-4 py-2 rounded-xl text-sm bg-brand-600 hover:bg-brand-500 text-white font-medium transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {send_mut.isPending ? 'Sending…' : cooldown_sec > 0 ? `Resend In ${cooldown_sec}s` : 'Send OTP'}
            </button>
          ) : (
            <>
              <button
                type="button"
                onClick={handle_send}
                disabled={!can_send}
                className="px-4 py-2 rounded-xl text-sm bg-surface-900 border border-default hover:border-brand-500/40 text-content transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {send_mut.isPending
                  ? 'Sending…'
                  : cooldown_sec > 0
                    ? `Resend In ${cooldown_sec}s`
                    : 'Resend OTP'}
              </button>
              <button
                type="button"
                onClick={handle_verify}
                disabled={!can_verify}
                className="px-4 py-2 rounded-xl text-sm bg-brand-600 hover:bg-brand-500 text-white font-medium transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {verify_mut.isPending ? 'Verifying…' : 'Verify'}
              </button>
            </>
          )}
        </div>
      )}
    >
      <div className="space-y-4 text-sm">
        <p className="text-content-muted text-xs leading-relaxed">
          An OTP will be sent to the mobile number entered on this form. Change the number above if needed, then send again.
        </p>

        <div className="rounded-xl border border-default bg-surface-750/70 p-3 space-y-2">
          <div className="flex justify-between gap-3">
            <span className="text-[11px] uppercase tracking-wider text-content-muted font-mono">Phone</span>
            <span className="font-mono text-content font-medium text-right">{phone_display || '—'}</span>
          </div>
          <div className="flex justify-between gap-3">
            <span className="text-[11px] uppercase tracking-wider text-content-muted font-mono">Country</span>
            <span className="text-content text-right">{country_code}</span>
          </div>
          {sent_phone ? (
            <div className="flex justify-between gap-3 pt-1 border-t border-default/60">
              <span className="text-[11px] uppercase tracking-wider text-content-muted font-mono">OTP Sent To</span>
              <span className="font-mono text-content text-right">{sent_phone}</span>
            </div>
          ) : null}
        </div>

        {error ? (
          <div className="rounded-lg border border-red-800/40 bg-red-950/40 text-red-300 text-xs px-3 py-2">
            {error}
          </div>
        ) : null}

        {otp_ready ? (
          <form onSubmit={handle_verify} className="space-y-2">
            <label className="block text-[11px] uppercase tracking-wider text-content-muted font-mono" htmlFor="registration-phone-otp">
              Enter OTP
            </label>
            <input
              id="registration-phone-otp"
              type="text"
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={8}
              value={otp}
              disabled={busy}
              onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 8))}
              className="w-full rounded-xl border border-default bg-surface-900 px-3 py-2.5 font-mono text-lg tracking-[0.35em] text-center text-content focus:outline-none focus:border-brand-500/50 disabled:opacity-50"
              placeholder="••••••"
            />
          </form>
        ) : null}
      </div>
    </Modal>
  );
}
