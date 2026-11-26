import type { jsPDF as JsPDF } from 'jspdf';
import { attributionFor } from '@/config/basemaps';
import type { Project } from '@/stores/project';
import { legendItems, routeInfos, visibleNotes, type Labels } from './export-data';

export type PdfOptions = {
  paper: 'a4' | 'a3';
  orientation: 'portrait' | 'landscape';
  includeNotes: boolean;
  labels: Labels;
  locale: string;
  text: {
    untitled: string;
    legend: string;
    routes: string;
    notes: string;
    /** Already localized, e.g. "Generato il 26/11/2026". */
    generated: string;
    page: (n: number, total: number) => string;
    eventDate: string;
    author: string;
  };
};

const MARGIN = 12;

function hexToRgb(hex: string): [number, number, number] {
  let h = hex.replace('#', '');
  if (h.length === 3) h = [...h].map((c) => c + c).join('');
  return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16)) as [number, number, number];
}

/** Multi-page PDF: header, map image, legend, route details, note texts, footer. */
export async function buildPdf(
  project: Project,
  mapImage: HTMLCanvasElement,
  o: PdfOptions,
): Promise<Blob> {
  const { jsPDF } = await import('jspdf');
  const doc: JsPDF = new jsPDF({ orientation: o.orientation, unit: 'mm', format: o.paper });
  const W = doc.internal.pageSize.getWidth();
  const H = doc.internal.pageSize.getHeight();
  const contentW = W - MARGIN * 2;
  const bottomLimit = H - MARGIN - 8;
  let y = MARGIN;

  const ensure = (h: number) => {
    if (y + h > bottomLimit) {
      doc.addPage();
      y = MARGIN;
    }
  };
  const heading = (text: string) => {
    ensure(10);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(12);
    doc.setTextColor(33);
    doc.text(text, MARGIN, y + 5);
    y += 8;
  };

  // Header
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(18);
  doc.setTextColor(33);
  const titleLines = doc.splitTextToSize(project.name || o.text.untitled, contentW) as string[];
  doc.text(titleLines, MARGIN, y + 6);
  y += titleLines.length * 7 + 2;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.setTextColor(97);
  const meta = [
    project.eventDate ? `${o.text.eventDate}: ${project.eventDate}` : null,
    project.author ? `${o.text.author}: ${project.author}` : null,
  ].filter(Boolean) as string[];
  if (meta.length) {
    doc.text(meta.join('   ·   '), MARGIN, y + 4);
    y += 6;
  }
  if (project.description) {
    const lines = (doc.splitTextToSize(project.description, contentW) as string[]).slice(0, 6);
    doc.setTextColor(66);
    doc.text(lines, MARGIN, y + 4);
    y += lines.length * 4.5 + 2;
  }
  y += 2;

  // Map image, fit to width and to a share of the page height.
  const maxH = (o.orientation === 'portrait' ? 0.55 : 0.68) * H;
  const ratio = mapImage.height / mapImage.width;
  let imgW = contentW;
  let imgH = imgW * ratio;
  if (imgH > maxH) {
    imgH = maxH;
    imgW = imgH / ratio;
  }
  ensure(imgH);
  doc.addImage(
    mapImage.toDataURL('image/jpeg', 0.9),
    'JPEG',
    MARGIN + (contentW - imgW) / 2,
    y,
    imgW,
    imgH,
  );
  doc.setDrawColor(200);
  doc.rect(MARGIN + (contentW - imgW) / 2, y, imgW, imgH);
  y += imgH + 6;

  // Legend
  const legend = legendItems(project, o.labels, o.locale);
  if (legend.length) {
    heading(o.text.legend);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10);
    for (const item of legend) {
      ensure(6);
      const [r, g, b] = hexToRgb(item.stroke);
      if (item.kind === 'zone') {
        const [fr, fg, fb] = hexToRgb(item.fill ?? item.stroke);
        doc.setFillColor(fr, fg, fb);
        doc.setDrawColor(r, g, b);
        doc.setLineWidth(0.4);
        doc.rect(MARGIN, y, 8, 4, 'FD');
      } else {
        doc.setDrawColor(r, g, b);
        doc.setLineWidth(1.2);
        doc.line(MARGIN, y + 2, MARGIN + 8, y + 2);
      }
      doc.setTextColor(33);
      doc.text(item.detail ? `${item.label} (${item.detail})` : item.label, MARGIN + 11, y + 3.3);
      y += 6;
    }
    y += 2;
  }

  // Routes
  const routes = routeInfos(project, o.labels, o.locale);
  if (routes.length) {
    heading(o.text.routes);
    doc.setFontSize(10);
    for (const r of routes) {
      ensure(6);
      doc.setFont('helvetica', 'bold');
      doc.setTextColor(33);
      doc.text(r.label, MARGIN, y + 3.3);
      doc.setFont('helvetica', 'normal');
      doc.setTextColor(80);
      doc.text(`${r.length} · ${r.times.join(' · ')}`, MARGIN + 60, y + 3.3, {
        maxWidth: contentW - 60,
      });
      y += 6;
    }
    y += 2;
  }

  // Notes
  const notes = o.includeNotes ? visibleNotes(project) : [];
  if (notes.length) {
    heading(o.text.notes);
    for (const n of notes) {
      const body = n.body ? (doc.splitTextToSize(n.body, contentW - 4) as string[]) : [];
      ensure(6 + body.length * 4.5);
      const [r, g, b] = hexToRgb(n.style.background);
      doc.setFillColor(r, g, b);
      doc.rect(MARGIN, y, 2, 4 + body.length * 4.5, 'F');
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(10);
      doc.setTextColor(33);
      if (n.title) doc.text(n.title, MARGIN + 4, y + 3.3);
      doc.setFont('helvetica', 'normal');
      doc.setTextColor(66);
      if (body.length) doc.text(body, MARGIN + 4, y + (n.title ? 7.8 : 3.3));
      y += (n.title ? 6 : 1.5) + body.length * 4.5 + 2;
    }
  }

  // Footer on every page
  const total = doc.getNumberOfPages();
  const generated = o.text.generated;
  for (let i = 1; i <= total; i++) {
    doc.setPage(i);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(120);
    doc.text(`${attributionFor(project.basemap)} · ${generated}`, MARGIN, H - MARGIN + 2, {
      maxWidth: contentW - 30,
    });
    doc.text(o.text.page(i, total), W - MARGIN, H - MARGIN + 2, {
      align: 'right',
    });
  }
  return doc.output('blob');
}
