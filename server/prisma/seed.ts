import { AiStatus, PhotoKind, PrismaClient, ReportStatus, Role, Urgency } from '@prisma/client';
import bcrypt from 'bcrypt';
import { env } from '../src/config/env.js';
import { calculateSlaDueAt } from '../src/utils/sla.js';
import { formatTicketCode } from '../src/utils/ticket.js';

const prisma = new PrismaClient();

const DEPARTMENTS_SEED = [
  {
    code: 'PUPR',
    name: 'Dinas Pekerjaan Umum dan Penataan Ruang',
    description: 'Menangani jalan rusak, jembatan, dan infrastruktur jalan umum Kabupaten Gresik.',
  },
  {
    code: 'DLH',
    name: 'Dinas Lingkungan Hidup',
    description: 'Menangani persampahan, kebersihan lingkungan, dan pemangkasan pohon rawan.',
  },
  {
    code: 'PSDA',
    name: 'Dinas PU Sumber Daya Air',
    description: 'Menangani banjir, genangan, saluran air, dan drainase wilayah.',
  },
  {
    code: 'DISHUB',
    name: 'Dinas Perhubungan',
    description: 'Menangani penerangan jalan umum (PJU) dan fasilitas keselamatan lalu lintas.',
  },
  {
    code: 'ADMIN-KOTA',
    name: 'Admin Pusat (triase manual)',
    description: 'Unit triase pusat untuk laporan fasilitas umum dan kategori lainnya.',
  },
] as const;

const CATEGORIES_SEED = [
  { slug: 'jalan-rusak', name: 'Jalan Rusak & Berlubang', icon: 'construction', deptCode: 'PUPR' },
  { slug: 'sampah', name: 'Sampah & Kebersihan', icon: 'trash-2', deptCode: 'DLH' },
  { slug: 'banjir', name: 'Banjir & Genangan', icon: 'waves', deptCode: 'PSDA' },
  { slug: 'drainase', name: 'Drainase & Saluran', icon: 'droplets', deptCode: 'PSDA' },
  { slug: 'pju-mati', name: 'Lampu Jalan Mati', icon: 'lightbulb-off', deptCode: 'DISHUB' },
  { slug: 'pohon', name: 'Pohon Tumbang/Rawan', icon: 'trees', deptCode: 'DLH' },
  { slug: 'fasum', name: 'Fasilitas Umum Rusak', icon: 'building-2', deptCode: 'ADMIN-KOTA' },
  { slug: 'lainnya', name: 'Lainnya', icon: 'more-horizontal', deptCode: 'ADMIN-KOTA' },
] as const;

const SETTINGS_SEED: Record<string, string> = {
  ai_confidence_threshold: '0.60',
  sla_kritis_hours: '24',
  sla_tinggi_hours: '48',
  sla_sedang_hours: '120',
  sla_rendah_hours: '336',
  max_reports_per_day: '10',
  max_photos_per_report: '3',
  default_region_center: '-7.1550,112.6570',
};

const GRESIK_LOCATIONS = [
  { district: 'Kebomas', village: 'Randuagung', street: 'Jl. Dr. Wahidin Sudirohusodo', lat: -7.1674, lng: 112.6251 },
  { district: 'Kebomas', village: 'Sidomoro', street: 'Jl. Veteran', lat: -7.1712, lng: 112.6415 },
  { district: 'Gresik', village: 'Bedilan', street: 'Jl. KH. Kholil', lat: -7.1538, lng: 112.6562 },
  { district: 'Gresik', village: 'Sukorame', street: 'Jl. Raden Santri', lat: -7.1592, lng: 112.6484 },
  { district: 'Manyar', village: 'Suci', street: 'Jl. Raya Manyar', lat: -7.1335, lng: 112.6178 },
  { district: 'Manyar', village: 'Pongangan', street: 'Jl. Kalimantan', lat: -7.1456, lng: 112.6095 },
  { district: 'Cerme', village: 'Cerme Kidul', street: 'Jl. Raya Cerme', lat: -7.2165, lng: 112.5673 },
  { district: 'Driyorejo', village: 'Cangkir', street: 'Jl. Raya Driyorejo', lat: -7.3452, lng: 112.6154 },
] as const;

const REPORT_TEMPLATES = [
  {
    slug: 'jalan-rusak',
    title: 'Jalan berlubang cukup dalam di jalur utama',
    description: 'Permukaan aspal terkelupas dan berlubang, membahayakan pengendara motor saat malam.',
    urgency: Urgency.TINGGI,
    aiReason: 'Lubang pada jalur aktif kendaraan berpotensi menyebabkan kecelakaan lalu lintas.',
  },
  {
    slug: 'sampah',
    title: 'Tumpukan sampah menumpuk di pinggir jalan',
    description: 'Sampah rumah tangga menumpuk beberapa hari dan menimbulkan bau tidak sedap.',
    urgency: Urgency.SEDANG,
    aiReason: 'Penumpukan sampah di ruang publik mengganggu kebersihan dan berisiko menyumbat saluran.',
  },
  {
    slug: 'banjir',
    title: 'Genangan air menutup sebagian badan jalan',
    description: 'Air menggenang tinggi setelah hujan deras sehingga kendaraan melambat.',
    urgency: Urgency.KRITIS,
    aiReason: 'Genangan tinggi pada akses utama menghambat mobilitas dan berisiko merusak kendaraan.',
  },
  {
    slug: 'drainase',
    title: 'Saluran drainase tersumbat lumpur dan sampah',
    description: 'Air selokan meluap ke trotoar karena saluran penuh sedimen.',
    urgency: Urgency.TINGGI,
    aiReason: 'Saluran tersumbat memicu luapan air ke permukaan jalan dan area pemukiman.',
  },
  {
    slug: 'pju-mati',
    title: 'Lampu penerangan jalan umum padam total',
    description: 'Beberapa tiang PJU mati sejak tiga hari lalu sehingga jalanan gelap gulita.',
    urgency: Urgency.TINGGI,
    aiReason: 'Jalan gelap tanpa penerangan meningkatkan risiko kecelakaan dan kerawanan malam hari.',
  },
  {
    slug: 'pohon',
    title: 'Dahan pohon besar miring ke arah kabel listrik',
    description: 'Pohon tua di tepi jalan condong dan rawan tumbang saat angin kencang.',
    urgency: Urgency.KRITIS,
    aiReason: 'Pohon miring ke arah jaringan listrik dan jalan raya berisiko fatal jika roboh.',
  },
  {
    slug: 'fasum',
    title: 'Bangku taman dan pagar pembatas rusak',
    description: 'Fasilitas taman lingkungan patah dan membahayakan anak-anak yang bermain.',
    urgency: Urgency.RENDAH,
    aiReason: 'Kerusakan fasilitas taman bersifat lokal namun perlu perbaikan agar aman digunakan.',
  },
  {
    slug: 'lainnya',
    title: 'Penutup bak kontrol trotoar hilang',
    description: 'Lubang utilitas di trotoar terbuka tanpa pengaman bagi pejalan kaki.',
    urgency: Urgency.SEDANG,
    aiReason: 'Lubang terbuka di jalur pejalan kaki berisiko menyebabkan warga terperosok.',
  },
] as const;

const STATUS_SEQUENCE: ReportStatus[] = [
  ReportStatus.BARU,
  ReportStatus.DIVERIFIKASI,
  ReportStatus.DIPROSES,
  ReportStatus.SELESAI,
  ReportStatus.DITOLAK,
];

async function main() {
  console.log('Memulai seed database LaporWarga...');
  const passwordHashDefault = await bcrypt.hash('Password123!', 12);
  const superAdminHash = await bcrypt.hash(env.SEED_SUPERADMIN_PASSWORD, 12);

  // 1. Departments
  const departmentByCode = new Map<string, number>();
  for (const dept of DEPARTMENTS_SEED) {
    const saved = await prisma.department.upsert({
      where: { code: dept.code },
      update: { name: dept.name, description: dept.description, isActive: true },
      create: {
        code: dept.code,
        name: dept.name,
        description: dept.description,
      },
    });
    departmentByCode.set(dept.code, saved.id);
  }

  // 2. Categories + routing
  const categoryBySlug = new Map<string, { id: number; departmentId: number | null }>();
  for (const cat of CATEGORIES_SEED) {
    const deptId = departmentByCode.get(cat.deptCode) ?? null;
    const saved = await prisma.category.upsert({
      where: { slug: cat.slug },
      update: { name: cat.name, icon: cat.icon, departmentId: deptId, isActive: true },
      create: {
        slug: cat.slug,
        name: cat.name,
        icon: cat.icon,
        departmentId: deptId,
      },
    });
    categoryBySlug.set(cat.slug, { id: saved.id, departmentId: saved.departmentId });
  }

  // 3. Settings
  for (const [key, value] of Object.entries(SETTINGS_SEED)) {
    await prisma.setting.upsert({
      where: { key },
      update: { value },
      create: { key, value },
    });
  }

  // 4. Super Admin
  await prisma.user.upsert({
    where: { email: env.SEED_SUPERADMIN_EMAIL },
    update: {
      name: 'Super Admin Gresik',
      role: Role.SUPER_ADMIN,
      passwordHash: superAdminHash,
      isActive: true,
    },
    create: {
      name: 'Super Admin Gresik',
      email: env.SEED_SUPERADMIN_EMAIL,
      role: Role.SUPER_ADMIN,
      passwordHash: superAdminHash,
      consentAt: new Date(),
    },
  });

  if (env.NODE_ENV === 'production') {
    console.log('Mode production: akun demo dan laporan contoh tidak dibuat.');
    return;
  }

  // 5. Admin + 2 Officer per dinas
  const adminByDept = new Map<number, string>();
  const officersByDept = new Map<number, string[]>();

  for (const dept of DEPARTMENTS_SEED) {
    const deptId = departmentByCode.get(dept.code);
    if (!deptId) continue;

    const slugCode = dept.code.toLowerCase();
    const admin = await prisma.user.upsert({
      where: { email: `admin.${slugCode}@laporwarga.local` },
      update: {
        name: `Admin ${dept.code}`,
        role: Role.ADMIN,
        departmentId: deptId,
        passwordHash: passwordHashDefault,
        isActive: true,
      },
      create: {
        name: `Admin ${dept.code}`,
        email: `admin.${slugCode}@laporwarga.local`,
        role: Role.ADMIN,
        departmentId: deptId,
        passwordHash: passwordHashDefault,
        consentAt: new Date(),
      },
    });
    adminByDept.set(deptId, admin.id);

    const officerIds: string[] = [];
    for (let idx = 1; idx <= 2; idx++) {
      const officer = await prisma.user.upsert({
        where: { email: `petugas${idx}.${slugCode}@laporwarga.local` },
        update: {
          name: `Petugas ${idx} ${dept.code}`,
          role: Role.OFFICER,
          departmentId: deptId,
          passwordHash: passwordHashDefault,
          isActive: true,
        },
        create: {
          name: `Petugas ${idx} ${dept.code}`,
          email: `petugas${idx}.${slugCode}@laporwarga.local`,
          role: Role.OFFICER,
          departmentId: deptId,
          passwordHash: passwordHashDefault,
          consentAt: new Date(),
        },
      });
      officerIds.push(officer.id);
    }
    officersByDept.set(deptId, officerIds);
  }

  // 6. 5 Citizens
  const citizenNames = [
    'Budi Santoso',
    'Siti Aminah',
    'Ahmad Fauzi',
    'Dewi Lestari',
    'Rizky Pratama',
  ];
  const citizenIds: string[] = [];

  for (let i = 0; i < citizenNames.length; i++) {
    const phone = `+628123456000${i + 1}`;
    const name = citizenNames[i] ?? `Warga ${i + 1}`;
    const citizen = await prisma.user.upsert({
      where: { phone },
      update: { name, role: Role.CITIZEN, isActive: true },
      create: {
        name,
        phone,
        role: Role.CITIZEN,
        consentAt: new Date(),
      },
    });
    citizenIds.push(citizen.id);
  }

  // 7. 40 Sample Reports (idempotent: skip if reports already seeded)
  const existingCount = await prisma.report.count();
  if (existingCount > 0) {
    console.log(`Melewati seed laporan karena sudah ada ${existingCount} laporan.`);
    return;
  }

  const now = new Date();
  const year = now.getFullYear();

  for (let i = 0; i < 40; i++) {
    const template = REPORT_TEMPLATES[i % REPORT_TEMPLATES.length]!;
    const location = GRESIK_LOCATIONS[i % GRESIK_LOCATIONS.length]!;
    const status = STATUS_SEQUENCE[i % STATUS_SEQUENCE.length]!;
    const category = categoryBySlug.get(template.slug)!;
    const reporterId = citizenIds[i % citizenIds.length]!;

    const createdAt = new Date(now.getTime() - (40 - i) * 6 * 60 * 60 * 1000);
    const slaDueAt = calculateSlaDueAt(createdAt, template.urgency, SETTINGS_SEED);
    const ticketCode = formatTicketCode(year, i + 1);

    const latOffset = ((i % 5) - 2) * 0.0018;
    const lngOffset = (((i * 3) % 5) - 2) * 0.0018;

    const deptId = category.departmentId;
    const adminId = deptId ? adminByDept.get(deptId) : undefined;
    const officerList = deptId ? officersByDept.get(deptId) ?? [] : [];
    const assigneeId =
      status === ReportStatus.DIPROSES || status === ReportStatus.SELESAI
        ? officerList[i % officerList.length]
        : undefined;

    const resolvedAt =
      status === ReportStatus.SELESAI
        ? new Date(createdAt.getTime() + 18 * 60 * 60 * 1000)
        : null;

    const aiCorrected = i % 7 === 0;
    const aiUrgency = aiCorrected ? Urgency.SEDANG : template.urgency;

    const statusLogsData: Array<{
      fromStatus: ReportStatus | null;
      toStatus: ReportStatus;
      note: string;
      actorId: string | null;
      createdAt: Date;
    }> = [
      {
        fromStatus: null,
        toStatus: ReportStatus.BARU,
        note: 'Laporan dikirim oleh warga.',
        actorId: reporterId,
        createdAt,
      },
    ];

    if (
      status === ReportStatus.DIVERIFIKASI ||
      status === ReportStatus.DIPROSES ||
      status === ReportStatus.SELESAI
    ) {
      statusLogsData.push({
        fromStatus: ReportStatus.BARU,
        toStatus: ReportStatus.DIVERIFIKASI,
        note: 'Laporan diverifikasi oleh admin dinas.',
        actorId: adminId ?? null,
        createdAt: new Date(createdAt.getTime() + 2 * 60 * 60 * 1000),
      });
    }

    if (status === ReportStatus.DIPROSES || status === ReportStatus.SELESAI) {
      statusLogsData.push({
        fromStatus: ReportStatus.DIVERIFIKASI,
        toStatus: ReportStatus.DIPROSES,
        note: 'Petugas lapangan ditugaskan untuk penanganan.',
        actorId: adminId ?? null,
        createdAt: new Date(createdAt.getTime() + 4 * 60 * 60 * 1000),
      });
    }

    if (status === ReportStatus.SELESAI) {
      statusLogsData.push({
        fromStatus: ReportStatus.DIPROSES,
        toStatus: ReportStatus.SELESAI,
        note: 'Penanganan selesai dan bukti telah diunggah.',
        actorId: assigneeId ?? adminId ?? null,
        createdAt: resolvedAt!,
      });
    }

    if (status === ReportStatus.DITOLAK) {
      statusLogsData.push({
        fromStatus: ReportStatus.BARU,
        toStatus: ReportStatus.DITOLAK,
        note: 'Laporan duplikat atau lokasi berada di luar kewenangan.',
        actorId: adminId ?? null,
        createdAt: new Date(createdAt.getTime() + 3 * 60 * 60 * 1000),
      });
    }

    const photosData: Array<{ url: string; kind: PhotoKind; sortOrder: number }> = [
      {
        url: `/uploads/placeholders/${template.slug}.jpg`,
        kind: PhotoKind.REPORT,
        sortOrder: 0,
      },
    ];

    if (status === ReportStatus.SELESAI) {
      photosData.push({
        url: `/uploads/placeholders/${template.slug}-proof.jpg`,
        kind: PhotoKind.PROOF,
        sortOrder: 0,
      });
    }

    await prisma.report.create({
      data: {
        ticketCode,
        reporterId,
        isAnonymous: i % 5 === 0,
        title: `${template.title} (${location.village})`,
        description: template.description,
        latitude: Number((location.lat + latOffset).toFixed(7)),
        longitude: Number((location.lng + lngOffset).toFixed(7)),
        address: `${location.street}, Desa/Kel. ${location.village}, Kec. ${location.district}, Gresik`,
        district: location.district,
        village: location.village,
        categoryId: category.id,
        urgency: template.urgency,
        departmentId: deptId,
        assigneeId: assigneeId ?? null,
        status,
        rejectReason:
          status === ReportStatus.DITOLAK
            ? 'Lokasi sudah tercakup pada laporan lain yang sedang diproses.'
            : null,
        slaDueAt,
        resolvedAt,
        aiStatus: AiStatus.SUCCESS,
        aiCategoryId: category.id,
        aiUrgency,
        aiConfidence: 0.88,
        aiReason: template.aiReason,
        aiSummary: template.title,
        aiCorrected,
        supportCount: (i * 3) % 15,
        createdAt,
        photos: {
          create: photosData,
        },
        statusLogs: {
          create: statusLogsData,
        },
      },
    });
  }

  console.log('Seed database LaporWarga selesai (5 dinas, 8 kategori, 40 laporan).');
}

main()
  .catch((err) => {
    console.error('Gagal melakukan seed:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
