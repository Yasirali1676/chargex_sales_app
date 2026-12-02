import { useQuery } from '@tanstack/react-query';
import { fetchDashboardActivity, fetchDashboardStats } from '../models/dashboardModel';
import { normalizeDashboardStats } from '../lib/kpiTrend';
import { usePermissions } from '../hooks/usePermissions';

const DEFAULT_STATS = normalizeDashboardStats(null);

export function useDashboardViewModel() {
  const perms = usePermissions();
  const can_read_notifications = perms.can_read('NOTIFICATIONS');

  const { data, isLoading, isError, isFetching, dataUpdatedAt, refetch } = useQuery({
    queryKey:  ['sp', 'dashboard'],
    queryFn:   fetchDashboardStats,
    staleTime: 60000,
    select:    normalizeDashboardStats,
  });

  const activity_query = useQuery({
    queryKey:  ['notifs_admin'],
    queryFn:   () => fetchDashboardActivity({ limit: 8 }),
    staleTime: 30000,
    retry:     1,
    enabled:   can_read_notifications,
    refetchInterval: 30000,
  });

  return {
    stats:     data ?? DEFAULT_STATS,
    isLoading,
    isError,
    isFetching,
    dataUpdatedAt,
    refetch: async () => {
      await Promise.all([refetch(), activity_query.refetch()]);
    },
    activity_items: activity_query.data?.items ?? [],
    activity_loading: perms.is_loading || (can_read_notifications && activity_query.isLoading),
    activity_error: activity_query.isError,
    activity_updated_at: activity_query.dataUpdatedAt,
  };
}
