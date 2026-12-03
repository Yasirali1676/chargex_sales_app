import React, {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';
import { createPortal } from 'react-dom';
import {
  is_onboarding_complete,
  LAYOUT_TOUR_ID,
  mark_onboarding_complete,
  onboarding_selector,
  visible_onboarding_steps,
} from '../../lib/onboardingGuide';

const START_DELAY_MS = 500;
const RETRY_DELAY_MS = 400;
const SPOTLIGHT_PAD = 8;
const CARD_WIDTH = 320;
const CARD_GAP = 16;
const VIEWPORT_PAD = 12;
const ESTIMATED_CARD_HEIGHT = 210;
const WIDE_TARGET_PX = 280;

const FOCUSABLE_SELECTOR = [
  'button:not([disabled])',
  'a[href]',
  '[tabindex]:not([tabindex="-1"])',
].join(', ');

function measure_target(step_id) {
  const el = document.querySelector(onboarding_selector(step_id));
  if (!el) return null;
  el.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  const box = el.getBoundingClientRect();
  if (!box.width && !box.height) return null;
  return {
    top: box.top - SPOTLIGHT_PAD,
    left: box.left - SPOTLIGHT_PAD,
    width: box.width + SPOTLIGHT_PAD * 2,
    height: box.height + SPOTLIGHT_PAD * 2,
    right: box.right + SPOTLIGHT_PAD,
    bottom: box.bottom + SPOTLIGHT_PAD,
  };
}

function card_position(spot) {
  if (!spot) {
    return { top: VIEWPORT_PAD, left: VIEWPORT_PAD };
  }
  const prefer_below = spot.width > WIDE_TARGET_PX;
  let left = prefer_below
    ? Math.min(spot.left, window.innerWidth - CARD_WIDTH - VIEWPORT_PAD)
    : spot.right + CARD_GAP;
  let top = prefer_below ? spot.bottom + CARD_GAP : spot.top;
  if (left + CARD_WIDTH > window.innerWidth - VIEWPORT_PAD) {
    left = Math.max(VIEWPORT_PAD, window.innerWidth - CARD_WIDTH - VIEWPORT_PAD);
    top = spot.bottom + CARD_GAP;
  }
  if (top + ESTIMATED_CARD_HEIGHT > window.innerHeight - VIEWPORT_PAD) {
    top = Math.max(VIEWPORT_PAD, window.innerHeight - ESTIMATED_CARD_HEIGHT - VIEWPORT_PAD);
  }
  if (top < VIEWPORT_PAD) top = VIEWPORT_PAD;
  if (left < VIEWPORT_PAD) left = VIEWPORT_PAD;
  return { top, left };
}

/**
 * One-time page tour. Skip or Done writes localStorage and never shows again
 * for this OneID user + tour on this browser.
 */
export default function OnboardingGuide({ ready, user, tourId = LAYOUT_TOUR_ID }) {
  const user_id = user?.oneid || user?.email || '';
  const [active, setActive] = useState(false);
  const [steps, setSteps] = useState([]);
  const [step_index, setStepIndex] = useState(0);
  const [spot, setSpot] = useState(null);
  const card_ref = useRef(null);
  const title_id = useId();
  const body_id = useId();

  const finish = useCallback(() => {
    mark_onboarding_complete({ oneid: user_id }, tourId);
    setActive(false);
    setSteps([]);
    setSpot(null);
  }, [user_id, tourId]);

  useEffect(() => {
    if (!ready || !user_id) return undefined;
    if (is_onboarding_complete({ oneid: user_id }, tourId)) return undefined;

    let retry_timer = 0;
    const timer = window.setTimeout(() => {
      if (is_onboarding_complete({ oneid: user_id }, tourId)) return;
      const found = visible_onboarding_steps(tourId);
      if (found.length) {
        setSteps(found);
        setStepIndex(0);
        setActive(true);
        return;
      }
      retry_timer = window.setTimeout(() => {
        const retry = visible_onboarding_steps(tourId);
        if (!retry.length) return;
        setSteps(retry);
        setStepIndex(0);
        setActive(true);
      }, RETRY_DELAY_MS);
    }, START_DELAY_MS);

    return () => {
      window.clearTimeout(timer);
      window.clearTimeout(retry_timer);
    };
  }, [ready, user_id, tourId]);

  const step = steps[step_index] || null;

  useLayoutEffect(() => {
    if (!active || !step) return undefined;

    function update_spot() {
      setSpot(measure_target(step.id));
    }

    update_spot();
    window.addEventListener('resize', update_spot);
    window.addEventListener('scroll', update_spot, true);
    return () => {
      window.removeEventListener('resize', update_spot);
      window.removeEventListener('scroll', update_spot, true);
    };
  }, [active, step]);

  useEffect(() => {
    if (!active) return undefined;
    const nodes = card_ref.current?.querySelectorAll(FOCUSABLE_SELECTOR);
    nodes?.[0]?.focus?.();

    function handle_key(e) {
      if (e.key === 'Escape') {
        e.preventDefault();
        finish();
        return;
      }
      if (e.key !== 'Tab' || !card_ref.current) return;
      const items = Array.from(card_ref.current.querySelectorAll(FOCUSABLE_SELECTOR));
      if (!items.length) {
        e.preventDefault();
        return;
      }
      const first_el = items[0];
      const last_el = items[items.length - 1];
      if (e.shiftKey && document.activeElement === first_el) {
        e.preventDefault();
        last_el.focus();
      } else if (!e.shiftKey && document.activeElement === last_el) {
        e.preventDefault();
        first_el.focus();
      }
    }

    window.addEventListener('keydown', handle_key);
    return () => window.removeEventListener('keydown', handle_key);
  }, [active, step_index, finish]);

  if (!active || !step) return null;

  const is_last = step_index >= steps.length - 1;
  const popup = card_position(spot);

  return createPortal(
    <div className="onboarding-guide" role="presentation">
      <div className="onboarding-guide-blocker" aria-hidden="true" />
      {spot && (
        <div
          className="onboarding-guide-spotlight"
          aria-hidden="true"
          style={{
            top: spot.top,
            left: spot.left,
            width: spot.width,
            height: spot.height,
          }}
        />
      )}
      <div
        ref={card_ref}
        role="dialog"
        aria-modal="true"
        aria-labelledby={title_id}
        aria-describedby={body_id}
        className="onboarding-guide-card"
        style={{ top: popup.top, left: popup.left, width: CARD_WIDTH }}
      >
        <p className="onboarding-guide-step">
          {step_index + 1} of {steps.length}
        </p>
        <h3 id={title_id} className="onboarding-guide-title">{step.title}</h3>
        <p id={body_id} className="onboarding-guide-body">{step.body}</p>
        <div className="onboarding-guide-actions">
          <button type="button" className="btn-secondary text-sm py-2 px-4" onClick={finish}>
            Skip
          </button>
          <button
            type="button"
            className="btn-primary text-sm py-2 px-4"
            onClick={() => {
              if (is_last) {
                finish();
                return;
              }
              setStepIndex((i) => i + 1);
            }}
          >
            {is_last ? 'Done' : 'Next'}
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
