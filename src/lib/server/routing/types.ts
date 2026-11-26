import type { LineString } from 'geojson';
import type { RouteProfile } from '@/stores/project';

export type Coord = [number, number];

export interface RoutingProvider {
  /** Route through all coordinates; returns one leg per consecutive pair. */
  route(
    profile: RouteProfile,
    coords: Coord[],
  ): Promise<{ legs: LineString[]; distance: number; duration: number }>;
  /** Snap a point to the nearest routable way, or null if none is close. */
  nearest(profile: RouteProfile, coord: Coord): Promise<Coord | null>;
}
