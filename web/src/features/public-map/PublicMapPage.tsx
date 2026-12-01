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
      <header className="px-5 md:px-6 py-4 bg-surface-container-lowest md:bg-transparent border-b border-outline-variant/30 md:border-b-0 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <h1 className="text-headline-md text-on-surface">Peta Laporan Gresik</h1>
        <div className="w-full sm:w-64">
          <Select
            placeholder="Semua Kategori"
            options={categoriesQuery.data?.map((c) => ({ value: c.id, label: c.name })) ?? []}
            value={categoryId}
            onChange={(e) => setCategoryId(e.target.value)}
          />
        </div>
      </header>

      <div className="p-5 md:px-6 md:pt-2 grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <div className="lg:col-span-7 lg:sticky lg:top-20">
          <LeafletMap
            center={GRESIK_CENTER}
            zoom={12}
            markers={markers}
            onMarkerClick={(id) => navigate(`/laporan/${id}`)}
            className="h-72 md:h-96 lg:h-[calc(100vh-12rem)] w-full rounded-DEFAULT overflow-hidden border border-outline-variant/40"
          />
        </div>

        <div className="lg:col-span-5 flex flex-col gap-3">
          <div className="flex items-center justify-between text-label-md text-on-surface-variant">
            <span>Laporan di sekitar Gresik</span>
            <span>{reportsQuery.data?.length ?? 0} laporan</span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-1 gap-3">
            {reportsQuery.isLoading && (
              <>
                <ReportCardSkeleton />
                <ReportCardSkeleton />
              </>
            )}

            {reportsQuery.data && reportsQuery.data.length === 0 && (
              <div className="md:col-span-2 lg:col-span-1">
                <EmptyState
                  title="Tidak ada laporan"
                  description="Belum ada laporan publik untuk filter kategori ini."
                />
              </div>
            )}

            {reportsQuery.data?.map((r) => <ReportCard key={r.id} report={r} />)}
          </div>
        </div>
      </div>
    </CitizenShell>
  );
}
