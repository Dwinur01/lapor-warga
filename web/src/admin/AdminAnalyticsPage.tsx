import { useQuery } from '@tanstack/react-query';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Card, Skeleton } from '../components/ui';
import { apiFetch } from '../lib/api';
import { AdminLayout } from './AdminLayout';

interface AnalyticsData {
  kpi: {
    total: number;
    completedCount: number;
    completionRate: number;
    avgResolutionHours: number;
    aiAccuracy: number;
  };
  byDistrict: Array<{ district: string; count: number }>;
  departmentPerformance: Array<{
    id: number;
    code: string;
    name: string;
    total: number;
    completed: number;
    slaRate: number;
  }>;
}

export function AdminAnalyticsPage() {
  const query = useQuery({
    queryKey: ['admin', 'analytics'],
    queryFn: () => apiFetch<AnalyticsData>('/admin/analytics'),
  });

  const d = query.data;

  return (
    <AdminLayout title="Analitik & Kinerja">
      {query.isLoading ? (
        <Skeleton className="h-96 w-full" />
      ) : (
        <div className="flex flex-col gap-6">
          <div className="grid grid-cols-4 gap-4">
            <Card>
              <p className="text-body-sm text-on-surface-variant">Total Laporan</p>
              <p className="text-headline-lg font-bold mt-1">{d?.kpi.total ?? 0}</p>
            </Card>
            <Card>
              <p className="text-body-sm text-on-surface-variant">Tingkat Penyelesaian</p>
              <p className="text-headline-lg font-bold text-urgency-rendah-text mt-1">
                {d?.kpi.completionRate ?? 0}%
              </p>
            </Card>
            <Card>
              <p className="text-body-sm text-on-surface-variant">Rata-rata Waktu Selesai</p>
              <p className="text-headline-lg font-bold text-primary mt-1">
                {d?.kpi.avgResolutionHours ?? 0} jam
              </p>
            </Card>
            <Card variant="ai">
              <p className="text-body-sm text-on-secondary-fixed-variant">Akurasi Triase AI</p>
              <p className="text-headline-lg font-bold text-secondary mt-1">
                {d?.kpi.aiAccuracy ?? 0}%
              </p>
            </Card>
          </div>

          <div className="grid grid-cols-12 gap-5">
            <Card className="col-span-6">
              <h3 className="text-label-lg text-on-surface mb-4">Laporan per Kecamatan (Area Rawan)</h3>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={d?.byDistrict ?? []}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="district" />
                    <YAxis allowDecimals={false} />
                    <Tooltip />
                    <Bar dataKey="count" fill="#0037b0" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </Card>

            <Card className="col-span-6 overflow-x-auto">
              <h3 className="text-label-lg text-on-surface mb-4">Kinerja Dinas</h3>
              <table className="w-full text-left text-body-sm">
                <thead>
                  <tr className="border-b border-outline-variant/40 text-on-surface-variant">
                    <th className="py-2 pr-3">Dinas</th>
                    <th className="py-2 pr-3">Total</th>
                    <th className="py-2 pr-3">Selesai</th>
                    <th className="py-2">Kepatuhan SLA</th>
                  </tr>
                </thead>
                <tbody>
                  {d?.departmentPerformance.map((dept) => (
                    <tr key={dept.id} className="border-b border-outline-variant/20">
                      <td className="py-2.5 pr-3 font-semibold">{dept.name}</td>
                      <td className="py-2.5 pr-3">{dept.total}</td>
                      <td className="py-2.5 pr-3">{dept.completed}</td>
                      <td className="py-2.5 font-semibold text-primary">{dept.slaRate}%</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </Card>
          </div>
        </div>
      )}
    </AdminLayout>
  );
}
