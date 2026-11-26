import type { Feature, FeatureCollection } from 'geojson';
import type { Project } from '@/stores/project';

/** Elements as plain GeoJSON features, for use in other GIS tools. */
export function toGeoJSON(project: Project): FeatureCollection {
  const features: Feature[] = project.elements.map((el) => {
    const base = { id: el.id, type: el.type, name: el.name ?? null, visible: el.visible };
    switch (el.type) {
      case 'zone':
        return {
          type: 'Feature',
          id: el.id,
          geometry: el.geometry,
          properties: {
            ...base,
            origin: el.origin,
            osm: el.osmRef ? `${el.osmRef.type}/${el.osmRef.id}` : null,
            fill: el.style.fillColor,
            'fill-opacity': el.style.fillOpacity,
            stroke: el.style.strokeColor,
            'stroke-width': el.style.strokeWidth,
          },
        };
      case 'route':
        return {
          type: 'Feature',
          id: el.id,
          geometry: el.geometry,
          properties: {
            ...base,
            mode: el.mode,
            profile: el.profile ?? null,
            stroke: el.style.color,
            'stroke-width': el.style.width,
            'stroke-opacity': el.style.opacity,
          },
        };
      case 'note':
        return {
          type: 'Feature',
          id: el.id,
          geometry: { type: 'Point', coordinates: el.position },
          properties: {
            ...base,
            title: el.title,
            body: el.body,
            'marker-color': el.style.background,
          },
        };
    }
  });
  return { type: 'FeatureCollection', features };
}
