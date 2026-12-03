/**
 * RegisterRetailerPage — Settings → Register Partner
 * (Type-driven registration: Retailer / End User / Corporate / Installer).
 */

import React from 'react';
import RetailerOneIdRegistrationForm from '../components/RetailerOneIdRegistrationForm';

export default function RegisterRetailerPage() {
  return (
    <div className="settings-page settings-page--register">
      <div className="min-w-0">
        <h2 className="settings-page-title">Register Partner</h2>
        <p className="settings-page-desc">
          Choose a partner type (Retailer, End User / Walk-in, Corporate, or Installer), look up an
          existing profile by email or phone where applicable, then complete identification and
          location details. Retailer and Corporate accounts get OneID portal credentials emailed;
          End User and Installer are stored locally without a portal login. KYC remains optional
          after registration (not used for Installer at registration).
        </p>
      </div>

      <RetailerOneIdRegistrationForm />
    </div>
  );
}
