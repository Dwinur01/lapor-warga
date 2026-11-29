import crypto from 'node:crypto';
import type { Role } from '@prisma/client';
import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import { prisma } from '../../config/db.js';
import { env } from '../../config/env.js';
import { AppError } from '../../utils/response.js';
import type { AdminLoginInput, OtpVerifyInput, UpdateMeInput } from './auth.schema.js';
import { createOtpProvider, type OtpProvider } from './otp.provider.js';

const OTP_TTL_MS = 5 * 60 * 1000; // 5 menit
const OTP_RESEND_COOLDOWN_MS = 60 * 1000; // 60 detik
const OTP_MAX_ATTEMPTS = 5;
const ACCESS_TOKEN_TTL = '15m';
const REFRESH_TOKEN_TTL_MS = 30 * 24 * 60 * 60 * 1000; // 30 hari

export interface PublicUserDto {
  id: string;
  name: string;
  phone: string | null;
  email: string | null;
  avatarUrl: string | null;
  role: Role;
  departmentId: number | null;
}

export interface AuthSessionResult {
  accessToken: string;
  refreshToken: string;
  user: PublicUserDto;
}

function hashToken(rawToken: string): string {
  return crypto.createHash('sha256').update(rawToken).digest('hex');
}

function signAccessToken(user: { id: string; role: Role; departmentId: number | null }): string {
  return jwt.sign(
    {
      sub: user.id,
      role: user.role,
      departmentId: user.departmentId,
    },
    env.JWT_ACCESS_SECRET,
    { expiresIn: ACCESS_TOKEN_TTL },
  );
}

function toPublicUserDto(user: {
  id: string;
  name: string;
  phone: string | null;
  email: string | null;
  avatarUrl: string | null;
  role: Role;
  departmentId: number | null;
}): PublicUserDto {
  return {
    id: user.id,
    name: user.name,
    phone: user.phone,
    email: user.email,
    avatarUrl: user.avatarUrl,
    role: user.role,
    departmentId: user.departmentId,
  };
}

async function issueSession(user: PublicUserDto): Promise<AuthSessionResult> {
  const accessToken = signAccessToken(user);
  const rawRefreshToken = crypto.randomBytes(48).toString('hex');
  const tokenHash = hashToken(rawRefreshToken);
  const expiresAt = new Date(Date.now() + REFRESH_TOKEN_TTL_MS);

  await prisma.refreshToken.create({
    data: {
      userId: user.id,
      tokenHash,
      expiresAt,
    },
  });

  return {
    accessToken,
    refreshToken: rawRefreshToken,
    user,
  };
}

export class AuthService {
  constructor(private readonly otpProvider: OtpProvider = createOtpProvider()) {}

  async requestOtp(phone: string): Promise<{ message: string; expiresInSeconds: number }> {
    const now = new Date();
    const recentOtp = await prisma.otpCode.findFirst({
      where: {
        phone,
        createdAt: {
          gte: new Date(now.getTime() - OTP_RESEND_COOLDOWN_MS),
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    if (recentOtp) {
      throw new AppError(
        429,
        'RATE_LIMITED',
        'Tunggu 60 detik sebelum meminta kode OTP kembali',
      );
    }

    const code = String(crypto.randomInt(100000, 1000000));
    const codeHash = await bcrypt.hash(code, 10);
    const expiresAt = new Date(now.getTime() + OTP_TTL_MS);

    await prisma.otpCode.create({
      data: {
        phone,
        codeHash,
        expiresAt,
      },
    });

    await this.otpProvider.sendOtp(phone, code);

    return {
      message: 'Kode OTP telah dikirim',
      expiresInSeconds: OTP_TTL_MS / 1000,
    };
  }

  async verifyOtp(input: OtpVerifyInput): Promise<AuthSessionResult> {
    const now = new Date();
    const otpRecord = await prisma.otpCode.findFirst({
      where: {
        phone: input.phone,
        usedAt: null,
      },
      orderBy: { createdAt: 'desc' },
    });

    if (!otpRecord) {
      throw new AppError(400, 'VALIDATION_ERROR', 'Kode OTP tidak ditemukan atau sudah digunakan');
    }

    if (otpRecord.expiresAt.getTime() < now.getTime()) {
      throw new AppError(400, 'VALIDATION_ERROR', 'Kode OTP sudah kedaluwarsa');
    }

    if (otpRecord.attempts >= OTP_MAX_ATTEMPTS) {
      throw new AppError(
        429,
        'RATE_LIMITED',
        'Terlalu banyak percobaan OTP salah. Silakan minta kode baru.',
      );
    }

    const isMatch = await bcrypt.compare(input.code, otpRecord.codeHash);
    if (!isMatch) {
      await prisma.otpCode.update({
        where: { id: otpRecord.id },
        data: { attempts: { increment: 1 } },
      });
      throw new AppError(400, 'VALIDATION_ERROR', 'Kode OTP tidak valid');
    }

    let user = await prisma.user.findUnique({
      where: { phone: input.phone },
    });

    if (!user) {
      if (!input.name) {
        throw new AppError(400, 'VALIDATION_ERROR', 'Nama wajib diisi untuk pendaftaran baru', [
          { field: 'name', message: 'Nama wajib diisi' },
        ]);
      }

      user = await prisma.$transaction(async (tx) => {
        await tx.otpCode.update({
          where: { id: otpRecord.id },
          data: { usedAt: now },
        });
        return tx.user.create({
          data: {
            phone: input.phone,
            name: input.name!,
            role: 'CITIZEN',
            consentAt: now,
          },
        });
      });
    } else {
      if (!user.isActive) {
        throw new AppError(403, 'FORBIDDEN', 'Akun Anda sedang dinonaktifkan');
      }
      await prisma.otpCode.update({
        where: { id: otpRecord.id },
        data: { usedAt: now },
      });
    }

    return issueSession(toPublicUserDto(user));
  }

  async adminLogin(input: AdminLoginInput): Promise<AuthSessionResult> {
    const user = await prisma.user.findUnique({
      where: { email: input.email },
    });

    if (!user || !user.passwordHash) {
      throw new AppError(401, 'UNAUTHORIZED', 'Email atau kata sandi salah');
    }

    if (user.role === 'CITIZEN') {
      throw new AppError(403, 'FORBIDDEN', 'Akun warga harus masuk melalui OTP');
    }

    if (!user.isActive) {
      throw new AppError(403, 'FORBIDDEN', 'Akun Anda sedang dinonaktifkan');
    }

    const validPassword = await bcrypt.compare(input.password, user.passwordHash);
    if (!validPassword) {
      throw new AppError(401, 'UNAUTHORIZED', 'Email atau kata sandi salah');
    }

    return issueSession(toPublicUserDto(user));
  }

  async refreshSession(rawRefreshToken: string | undefined): Promise<AuthSessionResult> {
    if (!rawRefreshToken) {
      throw new AppError(401, 'UNAUTHORIZED', 'Refresh token tidak ditemukan');
    }

    const tokenHash = hashToken(rawRefreshToken);
    const existing = await prisma.refreshToken.findUnique({
      where: { tokenHash },
      include: { user: true },
    });

    const now = new Date();
    if (!existing || existing.revokedAt !== null || existing.expiresAt.getTime() < now.getTime()) {
      throw new AppError(401, 'UNAUTHORIZED', 'Refresh token tidak valid atau kedaluwarsa');
    }

    if (!existing.user.isActive) {
      throw new AppError(403, 'FORBIDDEN', 'Akun Anda sedang dinonaktifkan');
    }

    const newRawRefreshToken = crypto.randomBytes(48).toString('hex');
    const newTokenHash = hashToken(newRawRefreshToken);
    const newExpiresAt = new Date(now.getTime() + REFRESH_TOKEN_TTL_MS);

    await prisma.$transaction([
      prisma.refreshToken.update({
        where: { id: existing.id },
        data: { revokedAt: now },
      }),
      prisma.refreshToken.create({
        data: {
          userId: existing.user.id,
          tokenHash: newTokenHash,
          expiresAt: newExpiresAt,
        },
      }),
    ]);

    const userDto = toPublicUserDto(existing.user);
    return {
      accessToken: signAccessToken(userDto),
      refreshToken: newRawRefreshToken,
      user: userDto,
    };
  }

  async logout(rawRefreshToken: string | undefined): Promise<void> {
    if (!rawRefreshToken) {
      return;
    }

    const tokenHash = hashToken(rawRefreshToken);
    await prisma.refreshToken.updateMany({
      where: { tokenHash, revokedAt: null },
      data: { revokedAt: new Date() },
    });
  }

  async getMe(userId: string): Promise<PublicUserDto> {
    const user = await prisma.user.findUnique({
      where: { id: userId },
    });

    if (!user || !user.isActive) {
      throw new AppError(404, 'NOT_FOUND', 'Pengguna tidak ditemukan');
    }

    return toPublicUserDto(user);
  }

  async updateMe(userId: string, input: UpdateMeInput): Promise<PublicUserDto> {
    const user = await prisma.user.update({
      where: { id: userId },
      data: {
        ...(input.name !== undefined ? { name: input.name } : {}),
        ...(input.avatarUrl !== undefined ? { avatarUrl: input.avatarUrl } : {}),
      },
    });

    return toPublicUserDto(user);
  }

  async deleteMe(userId: string): Promise<void> {
    const now = new Date();
    await prisma.$transaction([
      prisma.user.update({
        where: { id: userId },
        data: {
          name: 'Pengguna Dihapus',
          phone: null,
          email: null,
          passwordHash: null,
          googleId: null,
          avatarUrl: null,
          isActive: false,
        },
      }),
      prisma.refreshToken.updateMany({
        where: { userId, revokedAt: null },
        data: { revokedAt: now },
      }),
    ]);
  }
}

export const authService = new AuthService();
