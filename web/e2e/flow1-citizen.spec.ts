import { expect, test } from '@playwright/test';

const TINY_PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
  'base64',
);

test('Flow 1: Login OTP -> Buat Laporan (AI Mock) -> Lihat Detail di viewport 375px', async ({
  page,
}) => {
  await page.route('**/api/v1/auth/otp/request', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ success: true, data: { message: 'OTP dikirim', expiresInSeconds: 300 } }),
    }),
  );

  await page.route('**/api/v1/auth/otp/verify', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        success: true,
        data: {
          accessToken: 'mock-access-token',
          user: {
            id: 'citizen-1',
            name: 'Budi Santoso',
            phone: '+6281234567890',
            email: null,
            avatarUrl: null,
            role: 'CITIZEN',
            departmentId: null,
          },
        },
      }),
    }),
  );

  await page.route('**/api/v1/stats/region', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        success: true,
        data: { total: 40, incoming: 10, inProgress: 15, completed: 15 },
      }),
    }),
  );

  await page.route('**/api/v1/notifications/unread-count', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ success: true, data: { count: 1 } }),
    }),
  );

  await page.route('**/api/v1/reports/public*', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ success: true, data: [], meta: { page: 1, limit: 5, total: 0 } }),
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

  await page.route('**/api/v1/reports/analyze', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        success: true,
        data: {
          draftId: '11111111-1111-4111-8111-111111111111',
          ai: {
            status: 'SUCCESS',
            isProblem: true,
            category: { id: 1, slug: 'jalan-rusak', name: 'Jalan Rusak & Berlubang' },
            urgency: 'TINGGI',
            confidence: 0.92,
            reason: 'Lubang besar di jalur utama membahayakan pengendara.',
            title: 'Jalan berlubang besar di Jl. Veteran',
            summary: 'Terdapat lubang besar di permukaan aspal.',
            department: { id: 1, name: 'Dinas PUPR' },
            needsManualCategory: false,
          },
        },
      }),
    }),
  );

  const createdReport = {
    id: 'rep-e2e-1',
    ticketCode: 'LW-2026-000099',
    title: 'Jalan berlubang besar di Jl. Veteran',
    description: 'Membahayakan pengendara',
    latitude: -7.155,
    longitude: 112.657,
    address: 'Jl. Veteran, Gresik',
    district: 'Kebomas',
    village: 'Sidomoro',
    urgency: 'TINGGI',
    status: 'BARU',
    slaDueAt: new Date(Date.now() + 48 * 3600_000).toISOString(),
    isAnonymous: false,
    supportCount: 0,
    hasSupported: false,
    createdAt: new Date().toISOString(),
    category: { id: 1, slug: 'jalan-rusak', name: 'Jalan Rusak & Berlubang', icon: 'construction' },
    department: { id: 1, code: 'PUPR', name: 'Dinas PUPR' },
    reporter: { name: 'Budi Santoso', avatarUrl: null },
    photos: [],
    statusLogs: [
      {
        id: 'log-1',
        fromStatus: null,
        toStatus: 'BARU',
        note: 'Laporan dikirim oleh warga.',
        createdAt: new Date().toISOString(),
        actor: { name: 'Budi Santoso', role: 'CITIZEN' },
      },
    ],
  };

  await page.route('**/api/v1/reports', (route) => {
    if (route.request().method() === 'POST') {
      return route.fulfill({
        status: 201,
        contentType: 'application/json',
        body: JSON.stringify({ success: true, data: createdReport }),
      });
    }
    return route.continue();
  });

  await page.route('**/api/v1/reports/rep-e2e-1', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ success: true, data: createdReport }),
    }),
  );

  await page.route('**/api/v1/reports/rep-e2e-1/comments', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ success: true, data: [] }),
    }),
  );

  // 1. Onboarding -> Masuk
  await page.goto('/');
  await page.getByRole('button', { name: 'Lewati' }).click();
  await expect(page).toHaveURL(/\/masuk/);

  // 2. Login OTP
  await page.getByLabel('Nomor HP').fill('081234567890');
  await page.getByRole('button', { name: 'Kirim Kode OTP' }).click();
  await page.getByLabel('Kode OTP (6 digit)').fill('123456');
  await page.getByRole('button', { name: 'Verifikasi & Masuk' }).click();
  await expect(page).toHaveURL(/\/beranda/);

  // 3. Buat Laporan Langkah 1 -> 2 -> 3
  await page.getByRole('link', { name: 'Buat Laporan Sekarang' }).click();
  await expect(page).toHaveURL(/\/lapor/);

  await page.getByTestId('photo-upload-input').setInputFiles({
    name: 'lubang.png',
    mimeType: 'image/png',
    buffer: TINY_PNG,
  });
  await page.getByRole('button', { name: /Lanjut ke Lokasi/ }).click();

  await page.getByRole('button', { name: '+ Membahayakan pengendara' }).click();
  await page.getByRole('button', { name: 'Analisis Foto dengan AI' }).click();

  // 4. Konfirmasi hasil AI & kirim
  await expect(page.getByText('Jalan berlubang besar di Jl. Veteran')).toBeVisible();
  await page.getByRole('button', { name: 'Kirim Laporan Sekarang' }).click();

  // 5. Sukses + tiket -> Detail laporan
  await expect(page).toHaveURL(/\/lapor\/sukses/);
  await expect(page.getByText('LW-2026-000099')).toBeVisible();

  await page.getByRole('link', { name: 'Lihat Detail & Pelacakan' }).click();
  await expect(page).toHaveURL(/\/laporan\/rep-e2e-1/);
  await expect(page.getByText('Riwayat Penanganan')).toBeVisible();
});
