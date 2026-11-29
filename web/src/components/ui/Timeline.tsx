import { CheckCircle2, Clock, XCircle } from 'lucide-react';
import { formatDateTime, STATUS_LABELS } from '../../lib/format';
import type { StatusLogItem } from '../../types/api';

export function Timeline({ logs }: { logs: StatusLogItem[] }) {
  if (logs.length === 0) {
    return null;
  }

  return (
    <ol className="relative space-y-4 pl-6 before:absolute before:left-2.5 before:top-2 before:bottom-2 before:w-0.5 before:bg-outline-variant">
      {logs.map((log, idx) => {
        const isLast = idx === logs.length - 1;
        const isRejected = log.toStatus === 'DITOLAK';
        const isDone = log.toStatus === 'SELESAI';

        return (
          <li key={log.id} className="relative">
            <span
              className={`absolute -left-6 top-0.5 flex h-5 w-5 items-center justify-center rounded-full ${
                isRejected
                  ? 'bg-error text-on-error'
                  : isDone
                    ? 'bg-urgency-rendah-text text-white'
                    : isLast
                      ? 'bg-primary text-on-primary'
                      : 'bg-surface-container-high text-primary'
              }`}
            >
              {isRejected ? (
                <XCircle className="h-3.5 w-3.5" />
              ) : isDone ? (
                <CheckCircle2 className="h-3.5 w-3.5" />
              ) : (
                <Clock className="h-3 w-3" />
              )}
            </span>

            <div className="flex flex-col gap-0.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-label-lg text-on-surface">{STATUS_LABELS[log.toStatus]}</span>
                <span className="text-body-sm text-outline">{formatDateTime(log.createdAt)}</span>
              </div>
              {log.note && <p className="text-body-sm text-on-surface-variant">{log.note}</p>}
              {log.actor && (
                <p className="text-label-sm text-outline">Oleh: {log.actor.name}</p>
              )}
            </div>
          </li>
        );
      })}
    </ol>
  );
}
