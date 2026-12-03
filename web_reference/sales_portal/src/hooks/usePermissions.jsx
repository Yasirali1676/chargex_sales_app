import React, { createContext, useContext, useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { SP, HOME_CANDIDATES } from '../constants/permissions';
import { fetchSessionPermissions } from '../models/sessionPermissionsModel';
import {
  can_read as can_read_tags,
  can_write as can_write_tags,
  can_update as can_update_tags,
  can_delete as can_delete_tags,
  first_allowed_path,
} from '../lib/permissionAccess';

const PermissionsContext = createContext(null);

export function PermissionsProvider({ children }) {
  const query = useQuery({
    queryKey: ['session-permissions'],
    queryFn: fetchSessionPermissions,
    staleTime: 5 * 60 * 1000,
    retry: 1,
  });

  const tags = query.data || [];

  const value = useMemo(() => ({
    permission_tags: tags,
    is_loading: query.isLoading,
    is_error: query.isError,
    refetch: query.refetch,
    can_read: (module_key) => can_read_tags(tags, SP, module_key),
    can_write: (module_key) => can_write_tags(tags, SP, module_key),
    can_update: (module_key) => can_update_tags(tags, SP, module_key),
    can_delete: (module_key) => can_delete_tags(tags, SP, module_key),
    can_any_read: (module_keys) => (module_keys || []).some((key) => can_read_tags(tags, SP, key)),
    can_any_write: (module_keys) => (module_keys || []).some((key) => can_write_tags(tags, SP, key)),
    first_home_path: () => first_allowed_path(tags, SP, HOME_CANDIDATES),
    first_path: (candidates) => first_allowed_path(tags, SP, candidates),
  }), [tags, query.isLoading, query.isError, query.refetch]);

  return (
    <PermissionsContext.Provider value={value}>
      {children}
    </PermissionsContext.Provider>
  );
}

export function usePermissions() {
  const ctx = useContext(PermissionsContext);
  if (!ctx) {
    throw new Error('usePermissions must be used within PermissionsProvider');
  }
  return ctx;
}
