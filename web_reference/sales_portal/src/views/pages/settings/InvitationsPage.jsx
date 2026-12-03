/**
 * InvitationsPage — Team invitation management (Settings).
 *
 * Org admins invite colleagues to the Sales Portal via OneID email invitations.
 * Role assignment and OAuth enrollment happen on the OneID side when the invitee accepts.
 * Accepted members can have access revoked or their role changed from this table.
 */

import React, { useEffect, useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  fetchInvitationRoles,
  fetchInvitations,
  createInvitation,
  cancelInvitation,
  updateInvitationRole,
} from '../../../models/invitationModel';
import { decodeJwtPayload, getSessionToken } from '../../../lib/apiClient';
import {
  FormInput,
  FormSelect,
  FormError,
  FormActions,
  FormSection,
} from '../../components/forms';
import { usePermissions } from '../../../hooks/usePermissions';
import { isEmpty, validateEmail } from '../../../lib/formValidation';

const EMAIL_SEARCH_DEBOUNCE_MS = 400;

function empty_invite_form() {
  return {
    invited_user_email: '',
    role_name: '',
    expires_at: '',
  };
}

/** Live format check — empty stays quiet until submit; valid input clears the warning immediately. */
function invite_email_error(value, { require_value = false } = {}) {
  if (!require_value && isEmpty(value)) return null;
  return validateEmail(value, 'Email');
}

function formatDate(value) {
  if (!value) return '—';
  try {
    const d = typeof value === 'number' ? new Date(value * 1000) : new Date(value);
    return d.toLocaleString();
  } catch {
    return String(value);
  }
}

function session_oneid(jwt) {
  const raw = jwt?.oneid ?? jwt?.sub ?? jwt?.user_id ?? null;
  const n = Number(raw);
  return Number.isFinite(n) && n > 0 ? n : null;
}

const CHIP_BASE = 'inline-flex px-2 py-0.5 rounded-md text-xs font-medium border';
const CHIP_ACCEPTED = `${CHIP_BASE} bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-900/30 dark:text-blue-400 dark:border-blue-800/40`;
const CHIP_REVOKED = `${CHIP_BASE} bg-slate-100 text-slate-600 border-slate-200 dark:bg-slate-700/50 dark:text-slate-400 dark:border-slate-600/40`;
const CHIP_EXPIRED = `${CHIP_BASE} bg-red-50 text-red-700 border-red-200 dark:bg-red-900/30 dark:text-red-400 dark:border-red-800/40`;
const CHIP_PENDING = `${CHIP_BASE} bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-green-900/30 dark:text-green-400 dark:border-green-800/40`;

function InvitationStatusBadge({ status, status_label, is_expired }) {
  if (status === '0') {
    return (
      <span className={CHIP_ACCEPTED}>
        {status_label || 'Accepted'}
      </span>
    );
  }
  if (status === '3') {
    return (
      <span className={CHIP_REVOKED}>
        {status_label || 'Revoked'}
      </span>
    );
  }
  if (is_expired) {
    return (
      <span className={CHIP_EXPIRED}>
        Expired
      </span>
    );
  }
  return (
    <span className={CHIP_PENDING}>
      {status_label || 'Pending'}
    </span>
  );
}

function InvitationRowActions({
  inv,
  roles,
  canWrite,
  actorOneid,
  displayedRole,
  onRevoke,
  onRoleChange,
  revokePending,
  rolePending,
}) {
  if (!canWrite) return null;

  const invitedOneid = Number(inv.invited_oneid || 0);
  const isSelf = actorOneid != null && invitedOneid > 0 && invitedOneid === actorOneid;
  const canRevokePending = inv.status === '1' && !inv.is_expired;
  const canRevokeAccepted = inv.status === '0' && invitedOneid > 0;
  const canRevoke = !isSelf && (canRevokePending || canRevokeAccepted);
  const canChangeRole = !isSelf && inv.status === '0' && invitedOneid > 0;

  if (!canRevoke && !canChangeRole) return null;

  return (
    <div className="settings-invite-actions">
      {canChangeRole && (
        <select
          aria-label={`Change role for ${inv.invited_user_email}`}
          className="settings-select settings-invite-role"
          value={displayedRole || inv.role_name || ''}
          disabled={rolePending}
          onChange={(e) => {
            const next = e.target.value;
            if (!next || next === (displayedRole || inv.role_name)) return;
            onRoleChange(inv, next);
          }}
        >
          {roles.map((role) => (
            <option key={role.id ?? role.role_name} value={role.role_name}>
              {role.role_name}
            </option>
          ))}
        </select>
      )}
      {canRevoke && (
        <button
          type="button"
          onClick={() => onRevoke(inv)}
          disabled={revokePending}
          className="settings-btn-danger"
        >
          Revoke access
        </button>
      )}
    </div>
  );
}

export default function InvitationsPage() {
  const queryClient = useQueryClient();
  const { can_write } = usePermissions();
  const canWriteInvites = can_write('INVITATIONS');
  const token = getSessionToken();
  const jwt = token ? decodeJwtPayload(token) : null;
  const actorOneid = session_oneid(jwt);

  const [showForm, setShowForm] = useState(false);
  const [statusFilter, setStatusFilter] = useState('all');
  const [roleFilter, setRoleFilter] = useState('');
  const [emailSearch, setEmailSearch] = useState('');
  const [emailQuery, setEmailQuery] = useState('');
  const [form, setForm] = useState(empty_invite_form);
  const [message, setMessage] = useState(null);
  const [error, setError] = useState(null);
  const [roleOverrides, setRoleOverrides] = useState({});
  const [locallyRevoked, setLocallyRevoked] = useState({});

  useEffect(() => {
    const timer = setTimeout(() => {
      setEmailQuery(emailSearch.trim().toLowerCase());
    }, EMAIL_SEARCH_DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [emailSearch]);

  const { data: roles = [], isLoading: rolesLoading } = useQuery({
    queryKey: ['invitation-roles'],
    queryFn: fetchInvitationRoles,
  });

  const emailApiFilter = emailQuery.includes('@') ? emailQuery : undefined;

  const { data: listData, isLoading, isError } = useQuery({
    queryKey: ['invitations', statusFilter, emailApiFilter, roleFilter],
    queryFn: () => fetchInvitations({
      status: statusFilter,
      limit: 50,
      invited_user_email: emailApiFilter || undefined,
      role_name: roleFilter || undefined,
    }),
  });

  const invitations = (listData?.invitations ?? [])
    .map((inv) => (
      locallyRevoked[inv.invitation_id]
        ? { ...inv, status: '3', status_label: 'Revoked' }
        : inv
    ))
    .filter((inv) => {
      if (!emailQuery) return true;
      return String(inv.invited_user_email || '').toLowerCase().includes(emailQuery);
    });

  const createMut = useMutation({
    mutationFn: createInvitation,
    onSuccess: () => {
      queryClient.invalidateQueries(['invitations']);
      setShowForm(false);
      setForm(empty_invite_form());
      setMessage('Invitation sent — OneID will email the invitee.');
      setError(null);
      setTimeout(() => setMessage(null), 5000);
    },
    onError: (err) => {
      setError(err.response?.data?.ERROR_DESCRIPTION || 'Failed to send invitation.');
    },
  });

  const cancelMut = useMutation({
    mutationFn: ({ invitation_id, invited_user_email }) =>
      cancelInvitation(invitation_id, { invited_user_email }),
    onSuccess: (_data, variables) => {
      if (variables.status === '0') {
        setLocallyRevoked((prev) => ({ ...prev, [variables.invitation_id]: true }));
      }
      queryClient.invalidateQueries(['invitations']);
      setMessage('Access revoked.');
      setError(null);
      setTimeout(() => setMessage(null), 3000);
    },
    onError: (err) => {
      setError(err.response?.data?.ERROR_DESCRIPTION || 'Failed to revoke access.');
    },
  });

  const roleMut = useMutation({
    mutationFn: ({ invitation_id, role_name, invited_user_email }) =>
      updateInvitationRole(invitation_id, role_name, { invited_user_email }),
    onSuccess: (_data, variables) => {
      setRoleOverrides((prev) => ({
        ...prev,
        [variables.invitation_id]: variables.role_name,
      }));
      queryClient.invalidateQueries(['invitations']);
      setMessage('Role updated.');
      setError(null);
      setTimeout(() => setMessage(null), 3000);
    },
    onError: (err) => {
      setError(err.response?.data?.ERROR_DESCRIPTION || 'Failed to update role.');
    },
  });

  const emailFieldError = invite_email_error(form.invited_user_email);

  const handleCreate = (e) => {
    e.preventDefault();
    const emailErr = invite_email_error(form.invited_user_email, { require_value: true });
    if (emailErr) {
      return;
    }
    if (!form.role_name) {
      setError('Select a role.');
      return;
    }
    setError(null);

    const payload = {
      invited_user_email: form.invited_user_email.trim(),
      role_name: form.role_name,
    };
    if (form.expires_at) {
      payload.expires_at = new Date(form.expires_at).toISOString();
    }

    createMut.mutate(payload);
  };

  const confirm_revoke = (inv) => {
    if (window.confirm(`Revoke access for ${inv.invited_user_email}?`)) {
      cancelMut.mutate({
        invitation_id: inv.invitation_id,
        invited_user_email: inv.invited_user_email,
        status: inv.status,
      });
    }
  };

  const confirm_role_change = (inv, next_role) => {
    if (!window.confirm(`Change role for ${inv.invited_user_email} to ${next_role}?`)) {
      return;
    }
    roleMut.mutate({
      invitation_id: inv.invitation_id,
      role_name: next_role,
      invited_user_email: inv.invited_user_email,
    });
  };

  return (
    <div className="settings-page">
      <div className="settings-page-header mb-0">
        <div className="min-w-0">
          <h2 className="settings-page-title">Team Invitations</h2>
          <p className="settings-page-desc">
            Invite colleagues to join the Sales Portal. OneID sends the
            invitation email; when they accept, they are enrolled with
            the selected role.
          </p>
        </div>
        {canWriteInvites && (
        <button
          type="button"
          onClick={() => { setShowForm(v => !v); setError(null); }}
          className="settings-btn-primary"
        >
          {showForm ? 'Cancel' : '+ Send Invitation'}
        </button>
        )}
      </div>

      {message && (
        <div className="alert-success mb-4">
          {message}
        </div>
      )}
      <FormError message={error} className="mb-4" />

      {canWriteInvites && showForm && (
        <FormSection className="mb-6">
          <form onSubmit={handleCreate} noValidate className="space-y-4">
            <FormInput
              label="Email"
              type="email"
              required
              autoComplete="email"
              value={form.invited_user_email}
              onChange={(e) => {
                const next = e.target.value;
                setForm((f) => ({ ...f, invited_user_email: next }));
                if (error && invite_email_error(next) == null && !isEmpty(next)) {
                  setError(null);
                }
              }}
              error={emailFieldError}
              placeholder="colleague@company.com"
            />
            <FormSelect
              label="Role"
              required
              value={form.role_name}
              onChange={(e) => setForm(f => ({ ...f, role_name: e.target.value }))}
              disabled={rolesLoading}
              placeholder="Select role…"
              helperText={rolesLoading ? 'Loading roles…' : undefined}
            >
              {roles.map((role) => (
                <option key={role.id ?? role.role_name} value={role.role_name}>
                  {role.role_name}
                </option>
              ))}
            </FormSelect>
            <FormInput
              label="Expires at"
              optional
              type="datetime-local"
              value={form.expires_at}
              onChange={(e) => setForm(f => ({ ...f, expires_at: e.target.value }))}
              inputClassName="max-w-xs"
              helperClassName="form-helper-note"
              helperText={'Note: "if expiry date not selected default will be seven days"'}
            />
            <FormActions
              submitLabel="Send invitation"
              submittingLabel="Sending"
              isSubmitting={createMut.isPending}
              values={form}
              requiredFields={['invited_user_email', 'role_name']}
              extraDisabled={rolesLoading || Boolean(emailFieldError)}
            />
          </form>
        </FormSection>
      )}

      <div className="settings-panel">
        <div className="settings-panel-head">
          <div className="min-w-0">
            <h3 className="text-sm font-medium text-slate-200">Invitations</h3>
            <p className="text-slate-500 text-xs mt-1">
              {emailQuery
                ? `${invitations.length} matching`
                : (listData?.total_records != null ? `${listData.total_records} total` : 'Team invites for this organization')}
            </p>
          </div>
          <div className="settings-invite-filters">
            <input
              type="search"
              value={emailSearch}
              onChange={(e) => setEmailSearch(e.target.value)}
              placeholder="Search by email"
              aria-label="Search by email"
              className="settings-select sm:min-w-[12rem]"
            />
            <select
              value={roleFilter}
              onChange={(e) => setRoleFilter(e.target.value)}
              className="settings-select"
              aria-label="Filter by role"
            >
              <option value="">All roles</option>
              {roles.map((role) => (
                <option key={`filter-${role.id ?? role.role_name}`} value={role.role_name}>
                  {role.role_name}
                </option>
              ))}
            </select>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="settings-select"
              aria-label="Filter by status"
            >
              <option value="all">All</option>
              <option value="1">Pending</option>
              <option value="0">Accepted</option>
              <option value="3">Revoked</option>
            </select>
          </div>
        </div>

        {isLoading && (
          <p className="px-5 py-8 text-slate-400 text-sm text-center">Loading invitations…</p>
        )}
        {isError && (
          <p className="px-5 py-8 text-red-400 text-sm text-center">
            Could not load invitations. Check your permissions (SP_INVITATIONS_VIEW).
          </p>
        )}
        {!isLoading && !isError && invitations.length === 0 && (
          <p className="px-5 py-8 text-slate-400 text-sm text-center">
            No invitations in this filter. Send one to invite a team member.
          </p>
        )}
        {!isLoading && !isError && invitations.length > 0 && (
          <>
            <div className="settings-mobile-list">
              {invitations.map((inv) => (
                <div key={inv.invitation_id ?? inv.token} className="settings-mobile-card">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="text-slate-200 font-medium break-all">{inv.invited_user_email}</div>
                      {inv.invited_user_mobile && (
                        <div className="text-slate-500 text-xs mt-0.5">{inv.invited_user_mobile}</div>
                      )}
                    </div>
                    <InvitationStatusBadge
                      status={inv.status}
                      status_label={inv.status_label}
                      is_expired={inv.is_expired}
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-x-3 gap-y-1.5 text-xs">
                    <div>
                      <span className="text-slate-500">Role</span>
                      <p className="text-slate-300 mt-0.5">{roleOverrides[inv.invitation_id] || inv.role_name}</p>
                    </div>
                    <div>
                      <span className="text-slate-500">Sent</span>
                      <p className="text-slate-400 mt-0.5">{formatDate(inv.entry_time_formatted || inv.entry_time)}</p>
                    </div>
                    <div className="col-span-2">
                      <span className="text-slate-500">Expires</span>
                      <p className="text-slate-400 mt-0.5">
                        {inv.invitation_expiry
                          ? formatDate(inv.invitation_expiry_formatted || inv.invitation_expiry)
                          : '—'}
                      </p>
                    </div>
                  </div>
                  <InvitationRowActions
                    inv={inv}
                    roles={roles}
                    canWrite={canWriteInvites}
                    actorOneid={actorOneid}
                    displayedRole={roleOverrides[inv.invitation_id] || inv.role_name}
                    onRevoke={confirm_revoke}
                    onRoleChange={confirm_role_change}
                    revokePending={cancelMut.isPending}
                    rolePending={roleMut.isPending}
                  />
                </div>
              ))}
            </div>

            <div className="settings-table-wrap">
              <table className="w-full text-sm min-w-[640px]">
                <thead>
                  <tr className="text-left text-slate-500 text-xs border-b border-surface-700/40">
                    <th className="px-5 py-3 font-medium">Email</th>
                    <th className="px-5 py-3 font-medium">Role</th>
                    <th className="px-5 py-3 font-medium">Status</th>
                    <th className="px-5 py-3 font-medium">Sent</th>
                    <th className="px-5 py-3 font-medium">Expires</th>
                    <th className="px-5 py-3 font-medium text-right">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {invitations.map((inv) => (
                    <tr
                      key={inv.invitation_id ?? inv.token}
                      className="border-b border-surface-700/30 last:border-0 hover:bg-surface-800/30"
                    >
                      <td className="px-5 py-3.5">
                        <div className="text-slate-200">{inv.invited_user_email}</div>
                        {inv.invited_user_mobile && (
                          <div className="text-slate-500 text-xs mt-0.5">{inv.invited_user_mobile}</div>
                        )}
                      </td>
                      <td className="px-5 py-3.5 text-slate-300">
                        {roleOverrides[inv.invitation_id] || inv.role_name}
                      </td>
                      <td className="px-5 py-3.5">
                        <InvitationStatusBadge
                          status={inv.status}
                          status_label={inv.status_label}
                          is_expired={inv.is_expired}
                        />
                      </td>
                      <td className="px-5 py-3.5 text-slate-400 text-xs whitespace-nowrap">
                        {formatDate(inv.entry_time_formatted || inv.entry_time)}
                      </td>
                      <td className="px-5 py-3.5 text-slate-400 text-xs whitespace-nowrap">
                        {inv.invitation_expiry
                          ? formatDate(inv.invitation_expiry_formatted || inv.invitation_expiry)
                          : '—'}
                      </td>
                      <td className="px-5 py-3.5 text-right">
                        <InvitationRowActions
                          inv={inv}
                          roles={roles}
                          canWrite={canWriteInvites}
                          actorOneid={actorOneid}
                          displayedRole={roleOverrides[inv.invitation_id] || inv.role_name}
                          onRevoke={confirm_revoke}
                          onRoleChange={confirm_role_change}
                          revokePending={cancelMut.isPending}
                          rolePending={roleMut.isPending}
                        />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
