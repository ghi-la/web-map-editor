import type { RouteProfile } from '@/stores/project';

/** Average speeds (km/h) used for time estimates; urban values. */
export const PROFILE_SPEED_KMH: Record<RouteProfile, number> = {
  foot: 4.5,
  bike: 14,
  car: 25,
};

export const ROUTE_PROFILES: RouteProfile[] = ['foot', 'bike', 'car'];
