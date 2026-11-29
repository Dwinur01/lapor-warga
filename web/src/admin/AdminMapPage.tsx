import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { LeafletMap } from '../components/map/LeafletMap';
import { Card, Select, Skeleton } from '../components/ui';
import { apiFetch } from '../lib/api';
import { GRESIK_CENTER } from '../lib/geo';
import type { Category, Urgency } from '../types/api';
import { AdminLayout } from './AdminLayout';

interface MapPoint {
  id: string;
  ticketCode: string;
  title: string;
  latitude: number;
  longitude: number;
  urgency: Urgency;
  status: string;
  category: { name: string };
}

export function AdminMapPage() {
  const navigate = useNavigate();
  const [categoryId, setCategoryId] = useState('');
  const [urgency, setUrgency] = useState('');

  const categoriesQuery = useQuery({
    queryKey: ['categories'],
    queryFn: () => apiFetch<Category[]>('/categories'),
  });

  const mapQuery = useQuery({
    queryKey: ['admin', 'map', categoryId, urgency],
    queryFn: () => {
      const params = new URLSearchParams({
        ...(categoryId ? { categoryId } : {}),
        ...(urgency ? { urgency } : {}),
      });
      return apiFetch<MapPoint[]>(`/admin/map?${params.toString()}`);
    },
  });

  return (
    <AdminLayout title="Peta Sebaran Laporan">
      <div className="flex flex-col gap-4">
        <Card className="flex items-center gap-4">
          <div className="w-56">
            <Select
              placeholder="Semua Kategori"
              value={categoryId}
              onChange={(e) => setCategoryId(e.target.value)}
              options={categoriesQuery.data?.map((c) => ({ value: c.id, label: c.name })) ?? []}
            />
          </div>
          <div className="w-48">
            <Select
              placeholder="Semua Urgensi"
              value={urgency}
              onChange={(e) => setUrgency(e.target.value)}
              options={[
                { value: 'KRITIS', label: 'Kritis' },
                { value: 'TINGGI', label: 'Tinggi' },
                { value: 'SEDANG', label: 'Sedang' },
                { value: 'RENDAH', label: 'Rendah' },
              ]}
            />
          </div>
          <span className="text-body-sm text-on-surface-variant ml-auto">
            Menampilkan {mapQuery.data?.length ?? 0} titik laporan
          </span>
        </Card>

        {mapQuery.isLoading ? (
          <Skeleton className="h-[540px] w-full" />
        ) : (
          <LeafletMap
            center={GRESIK_CENTER}
            zoom={12}
            markers={mapQuery.data ?? []}
            onMarkerClick={(id) => navigate(`/admin/reports/${id}`)}
            className="h-[540px] w-full rounded-DEFAULT overflow-hidden border border-outline-variant/40"
          />
        )}
      </div>
    </AdminLayout>
  );
}
