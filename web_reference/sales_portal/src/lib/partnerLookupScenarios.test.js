/**
 * Phase 2C/2E lookup scenario helpers.
 * Run: node --test src/lib/partnerLookupScenarios.test.js
 */

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  LOOKUP_TOAST,
  LOCAL_LOOKUP_TOAST,
  SAME_TYPE_CONFLICT_MESSAGE,
  classifyLookupOutcome,
  pickLookupAutofillMatch,
  existingPartnerDirectoryHref,
  lookupToastForScenario,
  partnerTypeDisplayLabel,
  isLocalOnlyPartnerType,
} from './partnerLookupScenarios.js';

describe('classifyLookupOutcome', () => {
  it('1 / A — OneID missing → A', () => {
    assert.equal(classifyLookupOutcome({
      has_same_type_conflict: false,
      has_other_type_registration: false,
      has_oneid_account: false,
      can_register: true,
    }), 'A');
  });

  it('2 / B — OneID exists, no local → B', () => {
    assert.equal(classifyLookupOutcome({
      has_same_type_conflict: false,
      has_other_type_registration: false,
      has_oneid_account: true,
      can_register: true,
    }), 'B');
  });

  it('3 / C — other partner type in same org → C', () => {
    assert.equal(classifyLookupOutcome({
      has_same_type_conflict: false,
      has_other_type_registration: true,
      has_oneid_account: true,
      can_register: true,
    }), 'C');
  });

  it('4 / D — same partner type in same org → D', () => {
    assert.equal(classifyLookupOutcome({
      has_same_type_conflict: true,
      has_other_type_registration: false,
      has_oneid_account: true,
      can_register: false,
    }), 'D');
  });

  it('5 / E — OneID only in another org (no local flags) → B', () => {
    assert.equal(classifyLookupOutcome({
      has_same_type_conflict: false,
      has_other_type_registration: false,
      has_oneid_account: true,
      local_matches: [],
      can_register: true,
    }), 'B');
  });

  it('local_only with no matches → A (never B)', () => {
    assert.equal(classifyLookupOutcome({
      lookup_mode: 'local_only',
      has_same_type_conflict: false,
      has_other_type_registration: false,
      has_oneid_account: false,
      oneid_matches: [],
    }), 'A');
  });

  it('does not treat legacy has_local_conflict alone as D', () => {
    assert.equal(classifyLookupOutcome({
      has_local_conflict: true,
      has_same_type_conflict: false,
      has_oneid_account: true,
    }), 'B');
  });
});

describe('toasts', () => {
  it('uses exact OneID scenario copy and never names partner types in C', () => {
    assert.equal(lookupToastForScenario('A'), LOOKUP_TOAST.A);
    assert.equal(lookupToastForScenario('B'), LOOKUP_TOAST.B);
    assert.equal(lookupToastForScenario('C'), LOOKUP_TOAST.C);
    assert.equal(lookupToastForScenario('D'), null);
    assert.match(LOOKUP_TOAST.C, /another partner type if required/);
    assert.equal(/Retailer|Distributor|Installer|Corporate|End User/i.test(LOOKUP_TOAST.C), false);
    assert.equal(SAME_TYPE_CONFLICT_MESSAGE, 'This user is already registered in your organization with this partner type.');
  });

  it('local-only toasts never mention OneID', () => {
    assert.equal(lookupToastForScenario('A', { localOnly: true }), LOCAL_LOOKUP_TOAST.A);
    assert.equal(lookupToastForScenario('C', { localOnly: true }), LOCAL_LOOKUP_TOAST.C);
    assert.equal(lookupToastForScenario('B', { localOnly: true }), null);
    assert.equal(/OneID/i.test(LOCAL_LOOKUP_TOAST.A), false);
    assert.equal(/OneID/i.test(LOCAL_LOOKUP_TOAST.C), false);
  });
});

describe('pickLookupAutofillMatch', () => {
  it('prefers OneID profile over other-type local', () => {
    const match = pickLookupAutofillMatch({
      oneid_matches: [{ oneid: 1, email: 'a@x.com', source: 'oneid' }],
      other_type_matches: [{ partner_type: 'RETAILER', email: 'a@x.com', source: 'local' }],
    });
    assert.equal(match.source, 'oneid');
  });

  it('Scenario A returns null (keep fields empty)', () => {
    assert.equal(pickLookupAutofillMatch({
      oneid_matches: [],
      other_type_matches: [],
    }), null);
  });

  it('local_only never returns OneID matches', () => {
    const match = pickLookupAutofillMatch({
      lookup_mode: 'local_only',
      requested_partner_type: 'END_USER',
      oneid_matches: [{ oneid: 99, email: 'a@x.com', source: 'oneid' }],
      other_type_matches: [{ partner_type: 'RETAILER', email: 'a@x.com', source: 'local' }],
    });
    assert.equal(match.source, 'local');
    assert.equal(match.partner_type, 'RETAILER');
  });
});

describe('isLocalOnlyPartnerType', () => {
  it('flags END_USER only (INSTALLER uses OneID)', () => {
    assert.equal(isLocalOnlyPartnerType('END_USER'), true);
    assert.equal(isLocalOnlyPartnerType('INSTALLER'), false);
    assert.equal(isLocalOnlyPartnerType('RETAILER'), false);
    assert.equal(isLocalOnlyPartnerType('DISTRIBUTOR'), false);
    assert.equal(isLocalOnlyPartnerType('CORPORATE'), false);
  });
});

describe('existingPartnerDirectoryHref', () => {
  it('1. Retailer same-type View Profile uses full-page /partners/:id route', () => {
    assert.equal(
      existingPartnerDirectoryHref({ partner_type: 'RETAILER', partner_id: 'abc123' }),
      '/partners/abc123?type=RETAILER',
    );
  });

  it('builds /partners/:id?type= for retailer-collection types', () => {
    for (const type of ['RETAILER', 'END_USER', 'CORPORATE', 'INSTALLER']) {
      assert.equal(
        existingPartnerDirectoryHref({ partner_type: type, partner_id: 'abc123' }),
        `/partners/abc123?type=${type}`,
      );
    }
  });

  it('builds full-page href for DISTRIBUTOR', () => {
    assert.equal(
      existingPartnerDirectoryHref({ partner_type: 'DISTRIBUTOR', partner_id: 'd1' }),
      '/partners/d1?type=DISTRIBUTOR',
    );
  });

  it('prefers commercial _id over portal partner_id on directory rows', () => {
    assert.equal(
      existingPartnerDirectoryHref({
        partner_type: 'DISTRIBUTOR',
        _id: 'commercial-dist-id',
        partner_id: 'portal-login-account-id',
        customer_type: 'DISTRIBUTOR',
      }),
      '/partners/commercial-dist-id?type=DISTRIBUTOR',
    );
  });
});

describe('Retailer same-type UX contracts (scenario D)', () => {
  it('D blocks continue / toast; View Profile href available when partner_id present', () => {
    const data = {
      has_same_type_conflict: true,
      has_other_type_registration: false,
      has_oneid_account: true,
      can_register: false,
      existing_same_type_partner: {
        partner_type: 'RETAILER',
        partner_id: 'ret-1',
        shops_count: 2,
        fullname: 'Ali',
      },
      oneid_matches: [{ oneid: 55, fullname: 'Ali', email: 'a@x.com', phone: '0300' }],
    };
    assert.equal(classifyLookupOutcome(data), 'D');
    assert.equal(lookupToastForScenario('D'), null);
    assert.equal(
      existingPartnerDirectoryHref(data.existing_same_type_partner),
      '/partners/ret-1?type=RETAILER',
    );
  });
});

describe('partnerTypeDisplayLabel', () => {
  it('labels all five partner types', () => {
    assert.equal(partnerTypeDisplayLabel('RETAILER'), 'Retailer');
    assert.equal(partnerTypeDisplayLabel('DISTRIBUTOR'), 'Distributor');
    assert.equal(partnerTypeDisplayLabel('END_USER'), 'End User');
    assert.equal(partnerTypeDisplayLabel('CORPORATE'), 'Corporate');
    assert.equal(partnerTypeDisplayLabel('INSTALLER'), 'Installer');
  });
});
