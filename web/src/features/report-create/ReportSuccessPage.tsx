import { CheckCircle2, Copy } from 'lucide-react';
import { Link, useLocation } from 'react-router-dom';
import { CitizenShell } from '../../components/layout/CitizenShell';
import { Button, Card, StatusBadge, useToastStore } from '../../components/ui';
import { formatDateTime } from '../../lib/format';
import type { ReportItem } from '../../types/api';

export function ReportSuccessPage() {
  const location = useLocation();
  const showToast = useToastStore((s) => s.show);
  const report = (location.state as { report?: ReportItem } | null)?.report;

  const copyTicket = () => {
    if (!report?.ticketCode) return;
    navigator.clipboard?.writeText(report.ticketCode);
    showToast('Nomor tiket disalin', 'success');
  };

  return (
    <CitizenShell hideBottomNav maxWidth="md">
      <div className="min-h-screen md:min-h-0 md:my-auto flex flex-col justify-center p-6 gap-6">
        <div className="flex flex-col items-center text-center">
          <div className="h-20 w-20 rounded-full bg-urgency-rendah text-urgency-rendah-text flex items-center justify-center mb-4">
            <CheckCircle2 className="h-10 w-10" />
          </div>
          <h1 className="text-headline-md text-on-surface mb-1">Laporan Berhasil Dikirim!</h1>
          <p className="text-body-md text-on-surface-variant">
            Terima kasih telah membantu menjaga kenyamanan Kabupaten Gresik.
          </p>
        </div>

        <Card className="flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <span className="text-body-sm text-on-surface-variant">Nomor Tiket</span>
            <StatusBadge status={report?.status ?? 'BARU'} />
          </div>

          <div className="flex items-center justify-between gap-2 rounded-[12px] bg-surface-container-low px-4 py-3">
            <span className="text-headline-sm font-bold text-primary">
              {report?.ticketCode ?? 'LW-2026-000001'}
            </span>
            <button
              type="button"
              onClick={copyTicket}
              aria-label="Salin nomor tiket"
              className="min-h-[44px] min-w-[44px] flex items-center justify-center text-primary"
            >
              <Copy className="h-4 w-4" />
            </button>
          </div>

          {report?.slaDueAt && (
            <div className="flex items-center justify-between text-body-sm">
              <span className="text-on-surface-variant">Target Penanganan (SLA)</span>
              <span className="font-semibold text-on-surface">
                {formatDateTime(report.slaDueAt)}
              </span>
            </div>
          )}

          {report?.department && (
            <div className="flex items-center justify-between text-body-sm">
              <span className="text-on-surface-variant">Dinas Tujuan</span>
              <span className="font-semibold text-on-surface">{report.department.name}</span>
            </div>
          )}
        </Card>

        <div className="flex flex-col gap-3">
          {report?.id && (
            <Link to={`/laporan/${report.id}`}>
              <Button fullWidth size="lg">
                Lihat Detail & Pelacakan
              </Button>
            </Link>
          )}
          <Link to="/beranda">
            <Button variant="outline" fullWidth size="lg">
              Kembali ke Beranda
            </Button>
          </Link>
        </div>
      </div>
    </CitizenShell>
  );
}
