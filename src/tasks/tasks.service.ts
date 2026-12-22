import { Injectable, NotFoundException } from '@nestjs/common';
import type { Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { CreateTaskDto } from './dto/create-task.dto.js';
import { QueryTasksDto } from './dto/query-tasks.dto.js';
import { UpdateTaskDto } from './dto/update-task.dto.js';

const TASK_INCLUDE = {
  project: {
    select: {
      id: true,
      code: true,
      name: true,
    },
  },
  assignee: {
    select: {
      id: true,
      fullName: true,
      username: true,
      avatarUrl: true,
    },
  },
} as const;

@Injectable()
export class TasksService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll(query: QueryTasksDto) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const search = query.search?.trim();

    const where: Prisma.TaskWhereInput = {
      ...(query.projectId ? { projectId: query.projectId } : {}),
      ...(query.status ? { status: query.status } : {}),
      ...(query.priority ? { priority: query.priority } : {}),
      ...(search
        ? {
            OR: [
              { title: { contains: search, mode: 'insensitive' } },
              { description: { contains: search, mode: 'insensitive' } },
            ],
          }
        : {}),
    };

    const [items, total] = await Promise.all([
      this.prisma.task.findMany({
        where,
        include: TASK_INCLUDE,
        orderBy: [{ updatedAt: 'desc' }, { createdAt: 'desc' }],
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.prisma.task.count({ where }),
    ]);

    return {
      items,
      meta: {
        total,
        page,
        limit,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
    };
  }

  async findLedger(limit = 2500) {
    const safeLimit = Math.min(Math.max(1, limit), 5000);

    const [items, total] = await Promise.all([
      this.prisma.task.findMany({
        select: {
          id: true,
          projectId: true,
          title: true,
          status: true,
          priority: true,
          estimatedHours: true,
          loggedHours: true,
          cost: true,
          tags: true,
          dueDate: true,
          createdAt: true,
          project: {
            select: {
              id: true,
              code: true,
              name: true,
            },
          },
          assignee: {
            select: {
              id: true,
              fullName: true,
              username: true,
            },
          },
        },
        orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
        take: safeLimit,
      }),
      this.prisma.task.count(),
    ]);

    return {
      items,
      meta: {
        total,
        returned: items.length,
      },
    };
  }

  async findOne(id: string) {
    const task = await this.prisma.task.findUnique({
      where: { id },
      include: TASK_INCLUDE,
    });

    if (!task) {
      throw new NotFoundException(`Task "${id}" not found`);
    }

    return task;
  }

  async create(userId: string, dto: CreateTaskDto) {
    const project = await this.prisma.project.findUnique({
      where: { id: dto.projectId },
      select: { id: true, code: true },
    });

    if (!project) {
      throw new NotFoundException(`Project "${dto.projectId}" not found`);
    }

    const task = await this.prisma.task.create({
      data: {
        projectId: dto.projectId,
        assigneeId: dto.assigneeId ?? userId,
        title: dto.title.trim(),
        description: dto.description?.trim(),
        status: dto.status ?? 'TODO',
        priority: dto.priority ?? 'MEDIUM',
        estimatedHours: dto.estimatedHours ?? 0,
        loggedHours: dto.loggedHours ?? 0,
        cost: dto.cost ?? 0,
        tags: dto.tags ?? [],
        dueDate: dto.dueDate ? new Date(dto.dueDate) : null,
      },
      include: TASK_INCLUDE,
    });

    await this.prisma.notification.create({
      data: {
        userId,
        type: 'INFO',
        title: `New task in ${project.code}`,
        message: `Task "${task.title}" was created with ${task.priority} priority.`,
      },
    });

    return task;
  }

  async update(id: string, userId: string, dto: UpdateTaskDto) {
    const existing = await this.prisma.task.findUnique({
      where: { id },
      select: { id: true, title: true, status: true },
    });

    if (!existing) {
      throw new NotFoundException(`Task "${id}" not found`);
    }

    const updated = await this.prisma.task.update({
      where: { id },
      data: {
        ...(dto.assigneeId !== undefined ? { assigneeId: dto.assigneeId } : {}),
        ...(dto.title !== undefined ? { title: dto.title.trim() } : {}),
        ...(dto.description !== undefined
          ? { description: dto.description?.trim() ?? null }
          : {}),
        ...(dto.status !== undefined ? { status: dto.status } : {}),
        ...(dto.priority !== undefined ? { priority: dto.priority } : {}),
        ...(dto.estimatedHours !== undefined
          ? { estimatedHours: dto.estimatedHours }
          : {}),
        ...(dto.loggedHours !== undefined
          ? { loggedHours: dto.loggedHours }
          : {}),
        ...(dto.cost !== undefined ? { cost: dto.cost } : {}),
        ...(dto.tags !== undefined ? { tags: dto.tags } : {}),
        ...(dto.dueDate !== undefined
          ? { dueDate: dto.dueDate ? new Date(dto.dueDate) : null }
          : {}),
      },
      include: TASK_INCLUDE,
    });

    if (dto.status && dto.status !== existing.status) {
      await this.prisma.notification.create({
        data: {
          userId,
          type:
            dto.status === 'DONE'
              ? 'SUCCESS'
              : dto.status === 'BLOCKED'
                ? 'WARNING'
                : 'INFO',
          title:
            dto.status === 'DONE'
              ? 'Task completed'
              : `Task status changed to ${dto.status}`,
          message: `"${updated.title}" moved from ${existing.status} to ${dto.status}.`,
        },
      });
    }

    return updated;
  }

  async remove(id: string) {
    const existing = await this.prisma.task.findUnique({
      where: { id },
      select: { id: true },
    });

    if (!existing) {
      throw new NotFoundException(`Task "${id}" not found`);
    }

    await this.prisma.task.delete({ where: { id } });
    return { deleted: true, id };
  }
}
