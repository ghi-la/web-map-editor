'use client';

import { useEditorUi } from '@/stores/editor-ui';
import { selectElementById, useProjectStore } from '@/stores/project';
import { WaypointEditor } from './waypoint-editor';

/** Shows waypoint handles only for the selected snapped route. Render inside <Map>. */
export function SelectedRouteWaypoints() {
  const selectedId = useEditorUi((s) => s.selectedId);
  const el = useProjectStore(selectElementById(selectedId));
  if (!el || el.type !== 'route' || el.mode !== 'snapped') return null;
  return <WaypointEditor route={el} />;
}
