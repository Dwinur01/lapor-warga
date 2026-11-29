import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { LeafletMap } from '../components/map/LeafletMap';
import { Card, Select, Skeleton, StatusBadge, UrgencyBadge } from '../components/ui';
import { apiFetch } from '../lib/api';
import { GRESIK_CENTER } from '../lib/geo';
import type { ReportStatus, Urgency } from '../types/api';
import { AdminLayout } from './AdminLayout';

interface DashboardData {
  cards: { total: number; baru: number; diproses: number; selesai: number };
  trend: Array<{ date: string; count: number }>;
  byCategory: Array<{ name: string; count: number }>;
  urgentReports: Array<{
    id: string;
    ticketCode: string;
    title: string;
    urgency: Urgency;
    status: ReportStatus;
    category: { name: string };
  }>;
  recentReports: Array<{
    id: string;
    ticketCode: string;
    title: string;
    urgency: Urgency;
    status: ReportStatus;
    category: { name: string };
    department: { code: string; name: string } | null;
  }>;
  avgTimeByDepartment: Array<{ code: string; name: string; avgHours: number }>;
  mapPoints: Array<{
    id: string;
    title: string;
    latitude: number;
    longitude: number;
    urgency: Urgency;
  }>;
}

const PIE_COLORS = ['#0037b0', '#4b41e1', '#00496b', '#1d4ed8', '#645efb', '#00628d', '#2151da', '#747686'];

export function AdminDashboardPage() {
  const [range, setRange] = useState<'7d' | '30d' | '90d'>('30d');

  const query = useQuery({
    queryKey: ['admin', 'dashboard', range],
    queryFn: () => apiFetch<DashboardData>(`/admin/dashboard?range=${range}`),
  });

  const d = query.data;

  return (
    <AdminLayout title="Dashboard">
      <div className="flex flex-col gap-6">
        <div className="flex items-center justify-between">
          <h2 className="text-headline-sm text-on-surface">Ringkasan Penanganan Wilayah Gresik</h2>
          <div className="w-44">
            <Select
              value={range}
              onChange={(e) => setRange(e.target.value as '7d' | '30d' | '90d')}
              options={[
                { value: '7d', label: '7 Hari Terakhir' },
                { value: '30d', label: '30 Hari Terakhir' },
                { value: '90d', label: '90 Hari Terakhir' },
              ]}
            />
          </div>
        </div>

        {query.isLoading ? (
          <div className="grid grid-cols-4 gap-4">
            <Skeleton className="h-24" />
            <Skeleton className="h-24" />
            <Skeleton className="h-24" />
            <Skeleton className="h-24" />
          </div>
        ) : (
          <div className="grid grid-cols-4 gap-4">
            <Card>
              <p className="text-body-sm text-on-surface-variant">Total Laporan</p>
              <p className="text-headline-lg text-on-surface font-bold mt-1">{d?.cards.total ?? 0}</p>
            </Card>
            <Card>
              <p className="text-body-sm text-on-surface-variant">Laporan Baru</p>
              <p className="text-headline-lg text-primary font-bold mt-1">{d?.cards.baru ?? 0}</p>
            </Card>
            <Card>
              <p className="text-body-sm text-on-surface-variant">Sedang Diproses</p>
              <p className="text-headline-lg text-tertiary font-bold mt-1">
                {d?.cards.diproses ?? 0}
              </p>
            </Card>
            <Card>
              <p className="text-body-sm text-on-surface-variant">Selesai</p>
              <p className="text-headline-lg text-urgency-rendah-text font-bold mt-1">
                {d?.cards.selesai ?? 0}
              </p>
            </Card>
          </div>
        )}

        <div className="grid grid-cols-12 gap-5">
          <Card className="col-span-8">
            <h3 className="text-label-lg text-on-surface mb-4">Tren Laporan Masuk</h3>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={d?.trend ?? []}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="date" tick={{ fontSize: 11 }} />
                  <YAxis allowDecimals={false} />
                  <Tooltip />
                  <Line type="monotone" dataKey="count" stroke="#0037b0" strokeWidth={2} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </Card>

          <Card className="col-span-4">
            <h3 className="text-label-lg text-on-surface mb-4">Per Kategori</h3>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={(d?.byCategory ?? []).filter((c) => c.count > 0)}
                    dataKey="count"
                    nameKey="name"
                    innerRadius={45}
                    outerRadius={80}
                  >
                    {(d?.byCategory ?? []).map((entry, idx) => (
                      <Cell key={entry.name} fill={PIE_COLORS[idx % PIE_COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip />
                </PieChart>
              </ResponsiveContainer>
            </div>
          </Card>
        </div>

        <div className="grid grid-cols-12 gap-5">
          <Card className="col-span-7">
            <h3 className="text-label-lg text-on-surface mb-3">Peta Sebaran Laporan</h3>
            <LeafletMap
              center={GRESIK_CENTER}
              zoom={12}
              markers={d?.mapPoints ?? []}
              className="h-64 w-full rounded-[12px] overflow-hidden"
            />
          </Card>

          <Card className="col-span-5">
            <h3 className="text-label-lg text-on-surface mb-3">Laporan Urgent (Kritis / Tinggi)</h3>
            <div className="flex flex-col gap-2.5">
              {d?.urgentReports.map((r) => (
                <Link
                  key={r.id}
                  to={`/admin/reports/${r.id}`}
                  className="p-3 rounded-[12px] bg-surface-container-low hover:bg-surface-container flex items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <p className="text-label-sm text-outline">{r.ticketCode}</p>
                    <p className="text-label-md text-on-surface truncate">{r.title}</p>
                  </div>
                  <UrgencyBadge urgency={r.urgency} />
                </Link>
              ))}
              {(!d?.urgentReports || d.urgentReports.length === 0) && (
                <p className="text-body-sm text-on-surface-variant">Tidak ada laporan urgent terbuka.</p>
              )}
            </div>
          </Card>
        </div>

        <div className="grid grid-cols-12 gap-5">
          <Card className="col-span-5">
            <h3 className="text-label-lg text-on-surface mb-4">Rata-rata Waktu Selesai per Dinas (Jam)</h3>
            <div className="h-60">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={d?.avgTimeByDepartment ?? []}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="code" />
                  <YAxis />
                  <Tooltip />
                  <Bar dataKey="avgHours" fill="#1d4ed8" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </Card>

          <Card className="col-span-7 overflow-x-auto">
            <h3 className="text-label-lg text-on-surface mb-3">Laporan Terbaru</h3>
            <table className="w-full text-left text-body-sm">
              <thead>
                <tr className="border-b border-outline-variant/40 text-on-surface-variant">
                  <th className="py-2 pr-3">Tiket</th>
                  <th className="py-2 pr-3">Judul</th>
                  <th className="py-2 pr-3">Urgensi</th>
                  <th className="py-2">Status</th>
                </tr>
              </thead>
              <tbody>
                {d?.recentReports.map((r) => (
                  <tr key={r.id} className="border-b border-outline-variant/20">
                    <td className="py-2.5 pr-3 font-semibold text-primary">
                      <Link to={`/admin/reports/${r.id}`}>{r.ticketCode}</Link>
                    </td>
                    <td className="py-2.5 pr-3 max-w-[220px] truncate">{r.title}</td>
                    <td className="py-2.5 pr-3">
                      <UrgencyBadge urgency={r.urgency} />
                    </td>
                    <td className="py-2.5">
                      <StatusBadge status={r.status} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Card>
        </div>
      </div>
    </AdminLayout>
  );
}
