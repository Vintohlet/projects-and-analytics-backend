import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { CreateProjectDto } from './dto/create-project.dto.js';
import { QueryProjectsDto } from './dto/query-projects.dto.js';
import { UpdateProjectDto } from './dto/update-project.dto.js';

const OWNER_SELECT = {
  id: true,
  fullName: true,
  username: true,
  avatarUrl: true,
} as const;

@Injectable()
export class ProjectsService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll(query: QueryProjectsDto) {
    const search = query.search?.trim();
    const where: Prisma.ProjectWhereInput = {
      ...(query.status ? { status: query.status } : {}),
      ...(search
        ? {
            OR: [
              { name: { contains: search, mode: 'insensitive' } },
              { code: { contains: search, mode: 'insensitive' } },
              { description: { contains: search, mode: 'insensitive' } },
            ],
          }
        : {}),
    };

    const projects = await this.prisma.project.findMany({
      where,
      include: {
        owner: { select: OWNER_SELECT },
        tasks: {
          select: {
            status: true,
            cost: true,
            estimatedHours: true,
            loggedHours: true,
          },
        },
      },
      orderBy: { updatedAt: 'desc' },
    });

    const items = projects.map(({ tasks, ...project }) => {
      const taskCount = tasks.length;
      const completedTaskCount = tasks.filter((t) => t.status === 'DONE').length;
      const spent = Number(
        tasks.reduce((sum, task) => sum + task.cost, 0).toFixed(2),
      );
      const totalLoggedHours = Number(
        tasks.reduce((sum, task) => sum + task.loggedHours, 0).toFixed(1),
      );
      const progress =
        taskCount > 0 ? Math.round((completedTaskCount / taskCount) * 100) : 0;

      return {
        ...project,
        stats: {
          taskCount,
          completedTaskCount,
          spent,
          totalLoggedHours,
          progress,
        },
      };
    });

    return {
      items,
      meta: {
        total: items.length,
      },
    };
  }

  async findOne(id: string) {
    const project = await this.prisma.project.findUnique({
      where: { id },
      include: {
        owner: { select: OWNER_SELECT },
        tasks: {
          include: {
            assignee: { select: OWNER_SELECT },
          },
          orderBy: { createdAt: 'desc' },
        },
      },
    });

    if (!project) {
      throw new NotFoundException(`Project "${id}" not found`);
    }

    const taskCount = project.tasks.length;
    const completedTaskCount = project.tasks.filter(
      (t) => t.status === 'DONE',
    ).length;
    const spent = Number(
      project.tasks.reduce((sum, task) => sum + task.cost, 0).toFixed(2),
    );
    const totalLoggedHours = Number(
      project.tasks.reduce((sum, task) => sum + task.loggedHours, 0).toFixed(1),
    );
    const progress =
      taskCount > 0 ? Math.round((completedTaskCount / taskCount) * 100) : 0;

    return {
      ...project,
      stats: {
        taskCount,
        completedTaskCount,
        spent,
        totalLoggedHours,
        progress,
      },
    };
  }

  async create(userId: string, dto: CreateProjectDto) {
    const normalizedCode = dto.code.trim().toUpperCase();

    const existing = await this.prisma.project.findUnique({
      where: { code: normalizedCode },
      select: { id: true },
    });

    if (existing) {
      throw new ConflictException(
        `Project with code "${normalizedCode}" already exists`,
      );
    }

    const project = await this.prisma.project.create({
      data: {
        code: normalizedCode,
        name: dto.name.trim(),
        description: dto.description?.trim(),
        status: dto.status ?? 'PLANNING',
        budget: dto.budget ?? 0,
        startDate: dto.startDate ? new Date(dto.startDate) : null,
        endDate: dto.endDate ? new Date(dto.endDate) : null,
        isPublic: dto.isPublic ?? false,
        ownerId: userId,
      },
      include: {
        owner: { select: OWNER_SELECT },
      },
    });

    await this.prisma.notification.create({
      data: {
        userId,
        type: 'SUCCESS',
        title: `Project ${project.code} created`,
        message: `Project "${project.name}" has been added to your workspace.`,
      },
    });

    return {
      ...project,
      stats: {
        taskCount: 0,
        completedTaskCount: 0,
        spent: 0,
        totalLoggedHours: 0,
        progress: 0,
      },
    };
  }

  async update(id: string, userId: string, dto: UpdateProjectDto) {
    const existing = await this.prisma.project.findUnique({
      where: { id },
      select: { id: true, code: true, name: true, status: true },
    });

    if (!existing) {
      throw new NotFoundException(`Project "${id}" not found`);
    }

    const updated = await this.prisma.project.update({
      where: { id },
      data: {
        ...(dto.name !== undefined ? { name: dto.name.trim() } : {}),
        ...(dto.description !== undefined
          ? { description: dto.description?.trim() ?? null }
          : {}),
        ...(dto.status !== undefined ? { status: dto.status } : {}),
        ...(dto.budget !== undefined ? { budget: dto.budget } : {}),
        ...(dto.startDate !== undefined
          ? { startDate: dto.startDate ? new Date(dto.startDate) : null }
          : {}),
        ...(dto.endDate !== undefined
          ? { endDate: dto.endDate ? new Date(dto.endDate) : null }
          : {}),
        ...(dto.isPublic !== undefined ? { isPublic: dto.isPublic } : {}),
      },
      include: {
        owner: { select: OWNER_SELECT },
      },
    });

    if (dto.status && dto.status !== existing.status) {
      await this.prisma.notification.create({
        data: {
          userId,
          type: dto.status === 'COMPLETED' ? 'SUCCESS' : 'INFO',
          title: `Project ${updated.code} status updated`,
          message: `Project "${updated.name}" moved from ${existing.status} to ${dto.status}.`,
        },
      });
    }

    return updated;
  }

  async remove(id: string, userId: string) {
    const existing = await this.prisma.project.findUnique({
      where: { id },
      select: { id: true, code: true, name: true },
    });

    if (!existing) {
      throw new NotFoundException(`Project "${id}" not found`);
    }

    await this.prisma.project.delete({ where: { id } });

    await this.prisma.notification.create({
      data: {
        userId,
        type: 'WARNING',
        title: `Project ${existing.code} deleted`,
        message: `Project "${existing.name}" and its associated tasks were removed.`,
      },
    });

    return { deleted: true, id };
  }
}
