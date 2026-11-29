import { Sparkles } from 'lucide-react';
import { STATUS_LABELS, URGENCY_LABELS } from '../../lib/format';
import type { ReportStatus, Urgency } from '../../types/api';

const STATUS_CLASSES: Record<ReportStatus, string> = {
  BARU: 'bg-surface-container text-on-surface-variant',
  DIVERIFIKASI: 'bg-primary-fixed text-on-primary-fixed-variant',
  DIPROSES: 'bg-tertiary-fixed text-on-tertiary-fixed-variant',
  SELESAI: 'bg-urgency-rendah text-urgency-rendah-text',
  DITOLAK: 'bg-error-container text-on-error-container',
};

// Koreksi desain wajib: Kritis=merah solid, Tinggi=merah pastel, Sedang=oranye pastel, Rendah=hijau pastel
const URGENCY_CLASSES: Record<Urgency, string> = {
  KRITIS: 'bg-urgency-kritis text-urgency-kritis-text',
  TINGGI: 'bg-urgency-tinggi text-urgency-tinggi-text',
  SEDANG: 'bg-urgency-sedang text-urgency-sedang-text',
  RENDAH: 'bg-urgency-rendah text-urgency-rendah-text',
};

export function StatusBadge({ status }: { status: ReportStatus }) {
  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-label-md ${STATUS_CLASSES[status]}`}
    >
      {STATUS_LABELS[status]}
    </span>
  );
}

export function UrgencyBadge({ urgency }: { urgency: Urgency }) {
  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-label-md ${URGENCY_CLASSES[urgency]}`}
    >
      {URGENCY_LABELS[urgency]}
    </span>
  );
}

export function CategoryBadge({ name }: { name: string }) {
  return (
    <span className="inline-flex items-center rounded-full bg-surface-container-low px-2.5 py-0.5 text-label-md text-on-surface-variant border border-outline-variant/40">
      {name}
    </span>
  );
}

// Koreksi desain wajib: indigo hanya untuk elemen AI
export function AiBadge({ label = 'Triase AI' }: { label?: string }) {
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-secondary-fixed px-2.5 py-0.5 text-label-md text-on-secondary-fixed-variant">
      <Sparkles className="h-3 w-3" />
      <span>{label}</span>
    </span>
  );
}
