import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { CitizenShell } from '../../components/layout/CitizenShell';
import { LeafletMap } from '../../components/map/LeafletMap';
import { EmptyState, ReportCard, ReportCardSkeleton, Select } from '../../components/ui';
import { apiFetch } from '../../lib/api';
import { GRESIK_CENTER } from '../../lib/geo';
import type { Category, ReportItem } from '../../types/api';

export function PublicMapPage() {
  const navigate = useNavigate();
  const [categoryId, setCategoryId] = useState('');

  const categoriesQuery = useQuery({
    queryKey: ['categories'],
    queryFn: () => apiFetch<Category[]>('/categories'),
  });

  const reportsQuery = useQuery({
    queryKey: ['reports', 'public', 'map', categoryId],
    queryFn: () => {
      const q = categoryId ? `&categoryId=${categoryId}` : '';
      return apiFetch<ReportItem[]>(`/reports/public?limit=50${q}`);
    },
  });

  const markers =
    reportsQuery.data?.map((r) => ({
      id: r.id,
      latitude: r.latitude,
      longitude: r.longitude,
      title: r.title,
      urgency: r.urgency,
      categoryName: r.category.name,
    })) ?? [];

  return (
    <CitizenShell>
      <header className="px-5 py-4 bg-surface-container-lowest border-b border-outline-variant/30 flex flex-col gap-3">
        <h1 className="text-headline-md text-on-surface">Peta Laporan Gresik</h1>
        <Select
          placeholder="Semua Kategori"
          options={categoriesQuery.data?.map((c) => ({ value: c.id, label: c.name })) ?? []}
          value={categoryId}
          onChange={(e) => setCategoryId(e.target.value)}
        />
      </header>

      <div className="p-5 flex flex-col gap-4">
        <LeafletMap
          center={GRESIK_CENTER}
          zoom={12}
          markers={markers}
          onMarkerClick={(id) => navigate(`/laporan/${id}`)}
          className="h-72 w-full rounded-DEFAULT overflow-hidden border border-outline-variant/40"
        />

        <div className="flex items-center justify-between text-label-md text-on-surface-variant">
          <span>Laporan di sekitar Gresik</span>
          <span>{reportsQuery.data?.length ?? 0} laporan</span>
        </div>

        <div className="flex flex-col gap-3">
          {reportsQuery.isLoading && (
            <>
              <ReportCardSkeleton />
              <ReportCardSkeleton />
            </>
          )}

          {reportsQuery.data && reportsQuery.data.length === 0 && (
            <EmptyState
              title="Tidak ada laporan"
              description="Belum ada laporan publik untuk filter kategori ini."
            />
          )}

          {reportsQuery.data?.map((r) => <ReportCard key={r.id} report={r} />)}
        </div>
      </div>
    </CitizenShell>
  );
}
