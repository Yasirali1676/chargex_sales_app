import React from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import Layout from '../views/components/Layout';
import ProtectedRoute from '../views/components/ProtectedRoute';
import PermissionRoute from '../views/components/PermissionRoute';
import HomeRedirect from '../views/components/HomeRedirect';
import { PermissionsProvider } from '../hooks/usePermissions';
import { SETTINGS_HOME_CANDIDATES } from '../constants/permissions';
import LoginPage from '../views/pages/LoginPage';
import AuthHandoffPage from '../views/pages/AuthHandoffPage';
import DashboardPage from '../views/pages/DashboardPage';
import PartnersLayout from '../views/pages/partners/PartnersLayout';
import RetailersPage from '../views/pages/RetailersPage';
import KycPage from '../views/pages/KycPage';
import PartnersOnboardPage from '../views/pages/partners/PartnersOnboardPage';
import PartnerDetailPage from '../views/pages/partners/PartnerDetailPage';
import OrdersPage from '../views/pages/OrdersPage';
import NewOrderPage from '../views/pages/NewOrderPage';
import InventoryPage from '../views/pages/InventoryPage';
import ProductCataloguePage from '../views/pages/ProductCataloguePage';
import DispatchPage from '../views/pages/DispatchPage';
import LedgerPage from '../views/pages/LedgerPage';
import SettingsLayout from '../views/pages/settings/SettingsLayout';
import OrganizationPage from '../views/pages/OrganizationPage';
import InvitationsPage from '../views/pages/settings/InvitationsPage';
import ApiKeysPage from '../views/pages/settings/ApiKeysPage';
import PriceListsPage from '../views/pages/settings/PriceListsPage';
import SettingsRegisterCustomerRedirect from '../views/pages/settings/SettingsRegisterCustomerRedirect';
import OnboardingFormBuilderPage from '../views/pages/settings/OnboardingFormBuilderPage';
import KycDocumentTypesPage from '../views/pages/settings/KycDocumentTypesPage';
import ProspectsPage from '../views/pages/prospects/ProspectsPage';

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route path="/auth/handoff" element={<AuthHandoffPage />} />

      <Route
        element={
          <ProtectedRoute>
            <PermissionsProvider>
              <Layout />
            </PermissionsProvider>
          </ProtectedRoute>
        }
      >
        <Route index element={<HomeRedirect />} />
        <Route path="/dashboard" element={<PermissionRoute module="DASHBOARD"><DashboardPage /></PermissionRoute>} />

        <Route path="/partners" element={<PartnersLayout />}>
          <Route index element={<PermissionRoute module="PARTNERS"><RetailersPage /></PermissionRoute>} />
          <Route path="retailers" element={<Navigate to="/partners" replace />} />
          <Route path="kyc" element={<PermissionRoute module="KYC"><KycPage /></PermissionRoute>} />
          <Route
            path="onboard"
            element={
              <PermissionRoute module="PARTNERS" access="write">
                <PartnersOnboardPage />
              </PermissionRoute>
            }
          />
          <Route
            path=":partnerId"
            element={
              <PermissionRoute module="PARTNERS">
                <PartnerDetailPage />
              </PermissionRoute>
            }
          />
        </Route>

        <Route
          path="/prospects"
          element={(
            <PermissionRoute module="PROSPECTS">
              <ProspectsPage />
            </PermissionRoute>
          )}
        />

        <Route path="/orders" element={<PermissionRoute module="ORDERS"><OrdersPage /></PermissionRoute>} />
        <Route
          path="/orders/new"
          element={(
            <PermissionRoute module="ORDERS" access="write">
              <NewOrderPage />
            </PermissionRoute>
          )}
        />
        <Route
          path="/product-catalog"
          element={(
            <PermissionRoute anyModules={['PRODUCTS', 'INVENTORY']}>
              <ProductCataloguePage />
            </PermissionRoute>
          )}
        />
        <Route path="/inventory" element={<PermissionRoute module="INVENTORY"><InventoryPage /></PermissionRoute>} />
        <Route path="/deliveries" element={<PermissionRoute module="DISPATCH"><DispatchPage /></PermissionRoute>} />
        <Route path="/invoices" element={<PermissionRoute anyModules={['LEDGER', 'INVOICES']}><LedgerPage /></PermissionRoute>} />
        <Route path="/payments" element={<Navigate to="/invoices" replace />} />

        <Route path="/settings" element={<SettingsLayout />}>
          <Route index element={<HomeRedirect candidates={SETTINGS_HOME_CANDIDATES} />} />
          <Route path="organization" element={<PermissionRoute module="ORGANIZATION"><OrganizationPage /></PermissionRoute>} />
          <Route path="invitations" element={<PermissionRoute module="INVITATIONS"><InvitationsPage /></PermissionRoute>} />
          <Route path="api-keys" element={<PermissionRoute module="API_KEYS"><ApiKeysPage /></PermissionRoute>} />
          <Route path="price-lists" element={<PermissionRoute module="PRICE_LISTS"><PriceListsPage /></PermissionRoute>} />
          <Route path="register-customer" element={<SettingsRegisterCustomerRedirect />} />
          <Route path="register-retailer" element={<Navigate to="/partners/onboard" replace />} />
          <Route path="onboarding" element={<Navigate to="/partners/onboard" replace />} />
          <Route path="form-builder" element={<PermissionRoute module="ONBOARDING_FORM"><OnboardingFormBuilderPage /></PermissionRoute>} />
          <Route path="kyc-document-types" element={<PermissionRoute module="ONBOARDING_FORM"><KycDocumentTypesPage /></PermissionRoute>} />
        </Route>

        <Route path="/organization" element={<Navigate to="/settings/organization" replace />} />
        <Route path="/register-retailer" element={<Navigate to="/partners/onboard" replace />} />
        <Route path="/register-customer" element={<Navigate to="/partners/onboard" replace />} />
        <Route path="/partners/register-retailer" element={<Navigate to="/partners/onboard" replace />} />
        <Route path="/applications" element={<Navigate to="/partners/onboard" replace />} />
        <Route path="/settings/partner-applications" element={<Navigate to="/partners/onboard" replace />} />
      </Route>

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
