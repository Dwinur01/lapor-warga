import { MapPin, ThumbsUp } from 'lucide-react';
import { Link } from 'react-router-dom';
import { formatRelativeTime } from '../../lib/format';
import type { ReportItem } from '../../types/api';
import { CategoryBadge, StatusBadge, UrgencyBadge } from './Badge';
import { Card } from './Card';

export function ReportCard({ report }: { report: ReportItem }) {
  const thumb = report.photos[0]?.url;

  return (
    <Link to={`/laporan/${report.id}`} className="block">
      <Card className="hover:border-primary/40 transition-colors">
        <div className="flex gap-3">
          {thumb ? (
            <img
              src={thumb}
              alt={report.title}
              loading="lazy"
              className="h-20 w-20 shrink-0 rounded-[12px] object-cover bg-surface-container"
            />
          ) : (
            <div className="h-20 w-20 shrink-0 rounded-[12px] bg-surface-container flex items-center justify-center text-label-md text-outline">
              Foto
            </div>
          )}

          <div className="min-w-0 flex-1 flex flex-col justify-between gap-1.5">
            <div>
              <div className="flex items-center justify-between gap-2 mb-1">
                <span className="text-label-sm text-outline">{report.ticketCode}</span>
                <StatusBadge status={report.status} />
              </div>
              <h3 className="text-label-lg text-on-surface line-clamp-2">{report.title}</h3>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <UrgencyBadge urgency={report.urgency} />
              <CategoryBadge name={report.category.name} />
            </div>

            <div className="flex items-center justify-between text-body-sm text-on-surface-variant pt-0.5">
              <span className="inline-flex items-center gap-1 truncate max-w-[65%]">
                <MapPin className="h-3.5 w-3.5 shrink-0 text-outline" />
                <span className="truncate">{report.district ?? report.address ?? 'Gresik'}</span>
              </span>
              <span className="inline-flex items-center gap-2 shrink-0">
                <span className="inline-flex items-center gap-1">
                  <ThumbsUp className="h-3.5 w-3.5" />
                  {report.supportCount}
                </span>
                <span>{formatRelativeTime(report.createdAt)}</span>
              </span>
            </div>
          </div>
        </div>
      </Card>
    </Link>
  );
}
