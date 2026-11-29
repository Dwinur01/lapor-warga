import { expect, test } from '@playwright/test';

const TINY_PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
  'base64',
);

test.use({ viewport: { width: 1440, height: 900 } });

test('Flow 2: Login Admin -> Dashboard -> Detail -> Koreksi -> Tugaskan -> Diproses -> Bukti -> Selesai', async ({
  page,
}) => {
  let currentStatus = 'BARU';
  const photos = [{ id: 'p-1', url: '/uploads/reports/sample.jpg', kind: 'REPORT', sortOrder: 0 }];

  await page.route('**/api/v1/auth/admin/login', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        success: true,
        data: {
          accessToken: 'mock-admin-token',
          user: {
            id: 'admin-1',
            name: 'Admin PUPR',
            phone: null,
            email: 'admin.pupr@laporwarga.local',
            avatarUrl: null,
            role: 'ADMIN',
            departmentId: 1,
          },
        },
      }),
    }),
  );

  await page.route('**/api/v1/admin/dashboard*', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        success: true,
        data: {
          cards: { total: 40, baru: 8, diproses: 12, selesai: 15 },
          trend: [{ date: '2026-11-28', count: 5 }],
          byCategory: [{ name: 'Jalan Rusak', count: 20 }],
          urgentReports: [
            {
              id: 'rep-1',
              ticketCode: 'LW-2026-000001',
              title: 'Jalan berlubang Jl. Veteran',
              urgency: 'TINGGI',
              status: 'BARU',
              category: { name: 'Jalan Rusak' },
            },
          ],
          recentReports: [],
          avgTimeByDepartment: [{ code: 'PUPR', name: 'Dinas PUPR', avgHours: 14.5 }],
          mapPoints: [],
        },
      }),
    }),
  );

  await page.route('**/api/v1/categories', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        success: true,
        data: [{ id: 1, slug: 'jalan-rusak', name: 'Jalan Rusak & Berlubang', icon: 'construction', departmentId: 1 }],
      }),
    }),
  );

  await page.route('**/api/v1/departments', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        success: true,
        data: [{ id: 1, code: 'PUPR', name: 'Dinas PUPR', description: null }],
      }),
    }),
  );

  await page.route('**/api/v1/admin/officers', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        success: true,
        data: [{ id: 'off-1', name: 'Petugas 1 PUPR', departmentId: 1 }],
      }),
    }),
  );

  await page.route('**/api/v1/admin/reports/rep-1', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        success: true,
        data: {
          id: 'rep-1',
          ticketCode: 'LW-2026-000001',
          title: 'Jalan berlubang Jl. Veteran',
          description: 'Lubang di jalur utama',
          address: 'Jl. Veteran, Gresik',
          urgency: 'TINGGI',
          status: currentStatus,
          slaDueAt: new Date(Date.now() + 48 * 3600_000).toISOString(),
          categoryId: 1,
          departmentId: 1,
          assigneeId: null,
          aiStatus: 'SUCCESS',
          aiConfidence: 0.9,
          aiReason: 'Lubang di jalur aktif.',
          aiCorrected: false,
          reporter: { name: 'Budi', phone: '+6281234560001' },
          photos,
          statusLogs: [],
          comments: [],
        },
      }),
    }),
  );

  await page.route('**/api/v1/admin/reports/rep-1/ai-correction', (route) =>
    route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ success: true, data: {} }) }),
  );
  await page.route('**/api/v1/admin/reports/rep-1/assign', (route) =>
    route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ success: true, data: {} }) }),
  );
  await page.route('**/api/v1/admin/reports/rep-1/proof', (route) => {
    photos.push({ id: 'p-2', url: '/uploads/proofs/done.jpg', kind: 'PROOF', sortOrder: 0 });
    return route.fulfill({ status: 201, contentType: 'application/json', body: JSON.stringify({ success: true, data: photos }) });
  });
  await page.route('**/api/v1/admin/reports/rep-1/status', async (route) => {
    const body = route.request().postDataJSON() as { status: string };
    currentStatus = body.status;
    return route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ success: true, data: { id: 'rep-1', status: currentStatus } }),
    });
  });

  // 1. Login admin
  await page.goto('/admin/masuk');
  await page.getByLabel('Email Dinas').fill('admin.pupr@laporwarga.local');
  await page.getByLabel('Kata Sandi').fill('Password123!');
  await page.getByRole('button', { name: 'Masuk ke Dashboard' }).click();
  await expect(page).toHaveURL(/\/admin\/dashboard/);

  // 2. Buka detail laporan urgent
  await page.getByText('LW-2026-000001').click();
  await expect(page).toHaveURL(/\/admin\/reports\/rep-1/);

  // 3. Koreksi AI & Penugasan
  await page.getByRole('button', { name: 'Simpan Koreksi AI' }).click();
  await page.getByRole('button', { name: 'Simpan Penugasan' }).click();

  // 4. Ubah status -> Diproses -> Bukti -> Selesai
  await page.getByLabel('Status Baru').selectOption('DIPROSES');
  await page.getByRole('button', { name: 'Perbarui Status' }).click();

  await page.getByTestId('admin-proof-input').setInputFiles({
    name: 'bukti.png',
    mimeType: 'image/png',
    buffer: TINY_PNG,
  });

  await page.getByLabel('Status Baru').selectOption('SELESAI');
  await page.getByRole('button', { name: 'Perbarui Status' }).click();
  await expect(page.getByText('Status laporan diperbarui')).toBeVisible();
});
