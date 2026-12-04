# DevOps & Deployment: LaporWarga

## 1. Lingkungan
| Lingkungan | Tujuan | Database | Catatan |
|---|---|---|---|
| Lokal | Pengembangan | MySQL lokal/Docker | OTP mode konsol, Gemini asli atau mock |
| Staging | Uji + UAT | MySQL terpisah | Data demo Gresik, HTTPS |
| Produksi | Pilot/rilis | MySQL terkelola/VPS + cadangan | Rahasia asli, pemantauan aktif |

## 2. Docker

### `server/Dockerfile`
```dockerfile
FROM node:20-alpine AS build
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
RUN npx prisma generate && npm run build

FROM node:20-alpine
WORKDIR /app
ENV NODE_ENV=production
COPY package*.json ./
RUN npm ci --omit=dev
COPY --from=build /app/dist ./dist
COPY --from=build /app/prisma ./prisma
COPY --from=build /app/node_modules/.prisma ./node_modules/.prisma
RUN mkdir -p /app/uploads && chown -R node:node /app
USER node
EXPOSE 4000
CMD ["sh", "-c", "npx prisma migrate deploy && node dist/server.js"]
```

### `web/Dockerfile`
```dockerfile
FROM node:20-alpine AS build
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
ARG VITE_API_URL=/api/v1
ENV VITE_API_URL=$VITE_API_URL
RUN npm run build

FROM nginx:1.27-alpine
COPY --from=build /app/dist /usr/share/nginx/html
COPY nginx.conf /etc/nginx/conf.d/default.conf
EXPOSE 80
```

### `web/nginx.conf`
```nginx
server {
  listen 80;
  server_name _;
  root /usr/share/nginx/html;
  index index.html;
  client_max_body_size 26M;

  gzip on;
  gzip_vary on;
  gzip_min_length 1024;
  gzip_types text/plain text/css application/javascript application/json image/svg+xml application/manifest+json;

  add_header Content-Security-Policy "default-src 'self'; img-src 'self' data: blob: https://*.tile.openstreetmap.org; script-src 'self'; style-src 'self' 'unsafe-inline'; connect-src 'self'; frame-ancestors 'none';" always;
  add_header X-Content-Type-Options "nosniff" always;
  add_header Referrer-Policy "strict-origin-when-cross-origin" always;
  add_header Permissions-Policy "camera=(self), geolocation=(self)" always;

  location /api/ {
    proxy_pass http://server:4000/api/;
    proxy_http_version 1.1;
    proxy_set_header Host $host;
    proxy_set_header X-Real-IP $remote_addr;
    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    proxy_set_header X-Forwarded-Proto $scheme;
    proxy_read_timeout 30s;
  }

  location /uploads/ {
    proxy_pass http://server:4000/uploads/;
    expires 7d;
    add_header Cache-Control "public" always;
  }

  location = /sw.js {
    expires -1;
    add_header Cache-Control "no-cache, no-store, must-revalidate" always;
  }

  location = /index.html {
    expires -1;
    add_header Cache-Control "no-cache, no-store, must-revalidate" always;
  }

  location /assets/ {
    expires 1y;
    add_header Cache-Control "public, immutable" always;
  }

  location / {
    try_files $uri $uri/ /index.html;
  }
}
```

### `docker-compose.yml`
```yaml
services:
  db:
    image: mysql:8.4
    restart: unless-stopped
    environment:
      MYSQL_ROOT_PASSWORD: ${DB_ROOT_PASSWORD}
      MYSQL_DATABASE: laporwarga
    volumes:
      - dbdata:/var/lib/mysql
    healthcheck:
      test: ["CMD", "mysqladmin", "ping", "-h", "localhost", "-p${DB_ROOT_PASSWORD}"]
      interval: 10s
      timeout: 5s
      retries: 10

  server:
    build: ./server
    restart: unless-stopped
    env_file: .env
    environment:
      DATABASE_URL: mysql://root:${DB_ROOT_PASSWORD}@db:3306/laporwarga
    depends_on:
      db:
        condition: service_healthy
    volumes:
      - uploads:/app/uploads

  web:
    build: ./web
    restart: unless-stopped
    ports:
      - "80:80"
    depends_on:
      - server

volumes:
  dbdata:
  uploads:
```
> HTTPS: letakkan Caddy/Traefik atau Nginx + Certbot di depan `web`, atau gunakan layanan hosting yang menyediakan TLS otomatis.

## 3. CI/CD (GitHub Actions)

`.github/workflows/ci.yml`
```yaml
name: CI
on:
  push:
    branches: [main, develop]
  pull_request:

jobs:
  test:
    runs-on: ubuntu-latest
    services:
      mysql:
        image: mysql:8.4
        env:
          MYSQL_ROOT_PASSWORD: root
          MYSQL_DATABASE: laporwarga_test
        ports: ["3306:3306"]
        options: >-
          --health-cmd="mysqladmin ping -h localhost -proot"
          --health-interval=10s --health-timeout=5s --health-retries=10
    env:
      DATABASE_URL: mysql://root:root@127.0.0.1:3306/laporwarga_test
      JWT_ACCESS_SECRET: test-access
      JWT_REFRESH_SECRET: test-refresh
      GEMINI_API_KEY: dummy
      GEMINI_MODEL: dummy
      OTP_PROVIDER: console
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: 20
          cache: npm
      - run: npm ci
      - run: npx prisma migrate deploy --schema server/prisma/schema.prisma
      - run: npm run lint
      - run: npm run typecheck
      - run: npm run test --workspace server
      - run: npm run test --workspace web
      - run: npm audit --audit-level=high
```
Tambahan (opsional): job `e2e` dengan Playwright, job `deploy` yang memicu build + push image ke server saat merge ke `main`.

## 4. Variabel Lingkungan Produksi
Gunakan `.env.example` sebagai dasar. Aturan:
- Rahasia JWT >= 32 karakter acak (`openssl rand -hex 32`).
- Jangan mengomit `.env`; simpan di manajer rahasia platform hosting.
- `CLIENT_ORIGIN` diisi domain produksi persis.
- `NODE_ENV=production` (tanpa stack trace ke klien).

## 5. Cadangan & Pemulihan

`scripts/backup.sh`
```bash
#!/usr/bin/env bash
set -euo pipefail
STAMP=$(date +%Y%m%d-%H%M)
mkdir -p /backups
docker compose exec -T db sh -c 'mysqldump -u root -p"$MYSQL_ROOT_PASSWORD" --single-transaction laporwarga' \
  | gzip > /backups/db-$STAMP.sql.gz
tar -czf /backups/uploads-$STAMP.tar.gz -C /var/lib/docker/volumes/<proyek>_uploads/_data .
find /backups -type f -mtime +14 -delete
```
Jadwalkan via cron (`0 2 * * *`), salin ke penyimpanan lain (cloud/drive).

**Uji pemulihan** minimal sekali sebelum rilis:
```bash
gunzip -c db-YYYYMMDD-HHMM.sql.gz | docker compose exec -T db sh -c 'mysql -u root -p"$MYSQL_ROOT_PASSWORD" laporwarga'
```

## 6. Pemantauan
| Yang dipantau | Alat | Ambang peringatan |
|---|---|---|
| Uptime `/health` | UptimeRobot/Better Stack | Down > 2 menit |
| Error rate | Sentry/log | > 2% permintaan 5xx |
| Latensi API | log/metrik | p95 > 800 ms |
| Kegagalan Gemini | log AI | > 20% dalam 15 menit |
| Disk uploads | cron + notifikasi | > 80% |
| Cadangan | cek berkas terbaru | Tidak ada dalam 26 jam |

## 7. Runbook Insiden Umum

| Gejala | Langkah |
|---|---|
| Analisis AI gagal semua | Cek kuota/kunci Gemini dan status layanan; aplikasi otomatis memakai mode manual; informasikan banner status |
| Login OTP tidak masuk | Cek penyedia OTP/saldo; sementara aktifkan login alternatif (email/Google) |
| API lambat | Cek koneksi DB, query lambat (`EXPLAIN`), indeks, ukuran respons peta; naikkan cache dashboard |
| Disk penuh | Hapus draf lama, kompres/arsip foto lama, pindah ke penyimpanan objek |
| Kebocoran rahasia | Rotasi kunci segera, cabut semua refresh token, tinjau log akses, ikuti prosedur insiden (doc 09) |

## 8. Daftar Periksa Go-Live
- [ ] Domain + HTTPS + HSTS aktif
- [ ] `.env` produksi terisi, rahasia unik
- [ ] `prisma migrate deploy` sukses, seed hanya data master (tanpa data demo)
- [ ] Akun SUPER_ADMIN pertama dibuat, password awal diganti
- [ ] Cadangan terjadwal dan pemulihan teruji
- [ ] Pemantauan uptime aktif
- [ ] Halaman Kebijakan Privasi/Syarat tampil
- [ ] Uji end-to-end di staging lulus
- [ ] Rencana rollback: image versi sebelumnya + cadangan DB sebelum migrasi


---

## Cara Kerja Sistem: dari yang Paling Sepele sampai yang Paling Penting
_Bagian ini menjelaskan cara kerja sistem dari sudut pandang dokumen ini, diurutkan dari hal terkecil sampai yang paling menentukan. Versi lengkap lintas-lapisan ada di `00-CARA-KERJA-SISTEM.md`._

1. **Nginx** mengompres dan men-cache berkas statis serta meneruskan `/api` ke server.
2. **`.env` produksi** menyimpan semua rahasia di luar kode; `NODE_ENV=production` menyembunyikan detail error dari pengguna.
3. **Healthcheck** `/health` dan pemeriksaan DB di compose memastikan layanan hanya dianggap siap bila benar-benar siap.
4. **Dockerfile bertahap** (build lalu runtime) menghasilkan image kecil dan berjalan sebagai user non-root.
5. **docker-compose** menyalakan database, server, dan web dalam urutan yang benar, dengan volume agar data dan foto bertahan.
6. **Migrasi otomatis** (`prisma migrate deploy`) saat server mulai menjaga skema selalu sesuai versi kode.
7. **CI GitHub Actions** menjalankan lint, typecheck, tes, dan audit dependensi pada setiap perubahan; kode rusak tidak masuk `main`.
8. **Cadangan harian + uji pemulihan:** cadangan yang belum pernah dipulihkan belum bisa dianggap cadangan.
9. **Pemantauan dan peringatan** (uptime, error rate, kegagalan Gemini, disk) membuat masalah diketahui sebelum warga mengeluh.
10. **Paling penting, keberlangsungan layanan:** runbook insiden, rencana rollback, dan checklist go-live memastikan sistem tetap tersedia dan dapat dipulihkan. Layanan publik yang sering mati kehilangan kepercayaan.
