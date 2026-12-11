import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import bcrypt from 'bcryptjs';
import type { Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { ChangePasswordDto } from './dto/change-password.dto.js';
import { UpdateProfileDto } from './dto/update-profile.dto.js';
import { UpdateSettingsDto } from './dto/update-settings.dto.js';

const USER_PROFILE_SELECT = {
  id: true,
  email: true,
  username: true,
  fullName: true,
  role: true,
  avatarUrl: true,
  settings: true,
  createdAt: true,
  updatedAt: true,
  _count: {
    select: {
      ownedProjects: true,
      assignedTasks: true,
    },
  },
} as const;

@Injectable()
export class UsersService {
  constructor(private readonly prisma: PrismaService) {}

  async getMe(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: USER_PROFILE_SELECT,
    });

    if (!user) {
      throw new NotFoundException('User not found');
    }

    const unreadNotifications = await this.prisma.notification.count({
      where: { userId, isRead: false },
    });

    return {
      ...user,
      unreadNotifications,
    };
  }

  async updateProfile(userId: string, dto: UpdateProfileDto) {
    const normalizedUsername = dto.username?.trim().toLowerCase();

    if (normalizedUsername) {
      const existing = await this.prisma.user.findFirst({
        where: {
          username: normalizedUsername,
          NOT: { id: userId },
        },
        select: { id: true },
      });

      if (existing) {
        throw new ConflictException('Username is already taken');
      }
    }

    return this.prisma.user.update({
      where: { id: userId },
      data: {
        ...(dto.fullName !== undefined ? { fullName: dto.fullName.trim() } : {}),
        ...(normalizedUsername !== undefined
          ? { username: normalizedUsername }
          : {}),
        ...(dto.avatarUrl !== undefined ? { avatarUrl: dto.avatarUrl } : {}),
      },
      select: USER_PROFILE_SELECT,
    });
  }

  async updateSettings(userId: string, dto: UpdateSettingsDto) {
    const current = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { settings: true },
    });

    if (!current) {
      throw new NotFoundException('User not found');
    }

    const existingSettings =
      typeof current.settings === 'object' &&
      current.settings !== null &&
      !Array.isArray(current.settings)
        ? (current.settings as Record<string, unknown>)
        : {};

    const mergedSettings: Prisma.InputJsonObject = {
      ...existingSettings,
      ...(dto.theme !== undefined ? { theme: dto.theme } : {}),
      ...(dto.language !== undefined ? { language: dto.language } : {}),
      ...(dto.emailNotifications !== undefined
        ? { emailNotifications: dto.emailNotifications }
        : {}),
      ...(dto.compactMode !== undefined
        ? { compactMode: dto.compactMode }
        : {}),
    };

    return this.prisma.user.update({
      where: { id: userId },
      data: { settings: mergedSettings },
      select: USER_PROFILE_SELECT,
    });
  }

  async changePassword(userId: string, dto: ChangePasswordDto) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, passwordHash: true },
    });

    if (!user) {
      throw new NotFoundException('User not found');
    }

    const valid = await bcrypt.compare(dto.currentPassword, user.passwordHash);
    if (!valid) {
      throw new BadRequestException('Current password is incorrect');
    }

    const passwordHash = await bcrypt.hash(dto.newPassword, 10);
    await this.prisma.user.update({
      where: { id: userId },
      data: { passwordHash },
    });

    return { message: 'Password updated successfully' };
  }
}
