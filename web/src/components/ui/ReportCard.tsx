import {
  Building2,
  Camera,
  Construction,
  Lightbulb,
  MapPin,
  ThumbsUp,
  Trash2,
  Trees,
  Waves,
  Wrench,
} from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { formatRelativeTime } from '../../lib/format';
import type { ReportItem } from '../../types/api';
import { CategoryBadge, StatusBadge, UrgencyBadge } from './Badge';
import { Card } from './Card';

function CategoryPlaceholder({ slug, name }: { slug: string; name: string }) {
  const iconClass = 'h-7 w-7 text-primary/75';
  let Icon = Camera;
  if (slug.includes('jalan')) Icon = Construction;
  else if (slug.includes('sampah')) Icon = Trash2;
  else if (slug.includes('banjir') || slug.includes('drainase')) Icon = Waves;
  else if (slug.includes('lampu')) Icon = Lightbulb;
  else if (slug.includes('pohon')) Icon = Trees;
  else if (slug.includes('fasilitas')) Icon = Wrench;
  else if (slug.includes('lain')) Icon = Building2;

  return (
    <div
      aria-label={name}
      className="h-24 w-24 shrink-0 rounded-[14px] bg-gradient-to-br from-primary-fixed/80 to-surface-container flex flex-col items-center justify-center gap-1 border border-primary/10"
    >
      <Icon className={iconClass} />
      <span className="text-[10px] font-medium text-primary/70 px-1.5 text-center line-clamp-1">
        {name}
      </span>
    </div>
  );
}

export function ReportCard({ report }: { report: ReportItem }) {
  const thumb = report.photos[0]?.url;
  const [imgError, setImgError] = useState(false);

  return (
    <Link to={`/laporan/${report.id}`} className="block h-full group">
      <Card className="h-full flex flex-col justify-between gap-3 rounded-[16px] hover:-translate-y-0.5 hover:shadow-md hover:border-primary/40 transition-all duration-200">
        <div className="flex gap-3.5">
          {thumb && !imgError ? (
            <img
              src={thumb}
              alt={report.title}
              loading="lazy"
              onError={() => setImgError(true)}
              className="h-24 w-24 shrink-0 rounded-[14px] object-cover bg-surface-container border border-outline-variant/30 group-hover:scale-[1.02] transition-transform"
            />
          ) : (
            <CategoryPlaceholder slug={report.category.slug} name={report.category.name} />
          )}

          <div className="min-w-0 flex-1 flex flex-col justify-between gap-2">
            <div>
              <div className="flex items-center justify-between gap-2 mb-1">
                <span className="text-label-sm font-mono text-outline">{report.ticketCode}</span>
                <StatusBadge status={report.status} />
              </div>
              <h3 className="text-label-lg text-on-surface line-clamp-2 group-hover:text-primary transition-colors">
                {report.title}
              </h3>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <UrgencyBadge urgency={report.urgency} />
              <CategoryBadge name={report.category.name} />
            </div>
          </div>
        </div>

        <div className="flex items-center justify-between text-body-sm text-on-surface-variant pt-2.5 border-t border-outline-variant/25">
          <span className="inline-flex items-center gap-1.5 truncate max-w-[62%]">
            <MapPin className="h-3.5 w-3.5 shrink-0 text-primary/70" />
            <span className="truncate">{report.district ?? report.address ?? 'Gresik'}</span>
          </span>
          <span className="inline-flex items-center gap-3 shrink-0">
            <span className="inline-flex items-center gap-1 font-medium text-on-surface">
              <ThumbsUp className="h-3.5 w-3.5 text-primary/70" />
              {report.supportCount}
            </span>
            <span className="text-outline">{formatRelativeTime(report.createdAt)}</span>
          </span>
        </div>
      </Card>
    </Link>
  );
}
