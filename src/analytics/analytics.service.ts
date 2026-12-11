import { Injectable } from '@nestjs/common';
import { TaskPriority, TaskStatus } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { QueryAnalyticsDto } from './dto/query-analytics.dto.js';

const ALL_STATUSES: TaskStatus[] = [
  TaskStatus.TODO,
  TaskStatus.IN_PROGRESS,
  TaskStatus.IN_REVIEW,
  TaskStatus.DONE,
  TaskStatus.BLOCKED,
];

const ALL_PRIORITIES: TaskPriority[] = [
  TaskPriority.LOW,
  TaskPriority.MEDIUM,
  TaskPriority.HIGH,
  TaskPriority.CRITICAL,
];

@Injectable()
export class AnalyticsService {
  constructor(private readonly prisma: PrismaService) {}

  async getDashboard(userId: string, query: QueryAnalyticsDto) {
    const projectFilter = query.projectId ? { id: query.projectId } : {};
    const taskFilter = query.projectId ? { projectId: query.projectId } : {};

    const [projects, tasks, unreadNotifications] = await Promise.all([
      this.prisma.project.findMany({
        where: projectFilter,
        select: {
          id: true,
          code: true,
          name: true,
          status: true,
          budget: true,
        },
        orderBy: { createdAt: 'asc' },
      }),
      this.prisma.task.findMany({
        where: taskFilter,
        select: {
          id: true,
          projectId: true,
          title: true,
          status: true,
          priority: true,
          estimatedHours: true,
          loggedHours: true,
          cost: true,
          dueDate: true,
          createdAt: true,
          updatedAt: true,
          project: {
            select: {
              id: true,
              code: true,
              name: true,
            },
          },
        },
        orderBy: { updatedAt: 'desc' },
      }),
      this.prisma.notification.count({
        where: { userId, isRead: false },
      }),
    ]);

    const totalProjects = projects.length;
    const activeProjects = projects.filter((p) => p.status === 'ACTIVE').length;
    const completedProjects = projects.filter(
      (p) => p.status === 'COMPLETED',
    ).length;

    const totalTasks = tasks.length;
    const completedTasks = tasks.filter((t) => t.status === 'DONE').length;
    const inProgressTasks = tasks.filter(
      (t) => t.status === 'IN_PROGRESS' || t.status === 'IN_REVIEW',
    ).length;
    const blockedTasks = tasks.filter((t) => t.status === 'BLOCKED').length;

    const completionRate =
      totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0;

    const totalBudget = Number(
      projects.reduce((sum, p) => sum + p.budget, 0).toFixed(2),
    );
    const totalSpent = Number(
      tasks.reduce((sum, t) => sum + t.cost, 0).toFixed(2),
    );
    const budgetUtilization =
      totalBudget > 0 ? Math.round((totalSpent / totalBudget) * 100) : 0;

    const totalEstimatedHours = Number(
      tasks.reduce((sum, t) => sum + t.estimatedHours, 0).toFixed(1),
    );
    const totalLoggedHours = Number(
      tasks.reduce((sum, t) => sum + t.loggedHours, 0).toFixed(1),
    );

    const statusCounts = new Map<TaskStatus, number>(
      ALL_STATUSES.map((s) => [s, 0]),
    );
    const priorityCounts = new Map<TaskPriority, number>(
      ALL_PRIORITIES.map((p) => [p, 0]),
    );

    for (const task of tasks) {
      statusCounts.set(task.status, (statusCounts.get(task.status) ?? 0) + 1);
      priorityCounts.set(
        task.priority,
        (priorityCounts.get(task.priority) ?? 0) + 1,
      );
    }

    const tasksByStatus = ALL_STATUSES.map((status) => ({
      status,
      count: statusCounts.get(status) ?? 0,
    }));

    const tasksByPriority = ALL_PRIORITIES.map((priority) => ({
      priority,
      count: priorityCounts.get(priority) ?? 0,
    }));

    const budgetByProject = projects.map((project) => {
      const projectTasks = tasks.filter((t) => t.projectId === project.id);
      const taskCount = projectTasks.length;
      const completedTaskCount = projectTasks.filter(
        (t) => t.status === 'DONE',
      ).length;
      const spent = Number(
        projectTasks.reduce((sum, t) => sum + t.cost, 0).toFixed(2),
      );
      const progress =
        taskCount > 0 ? Math.round((completedTaskCount / taskCount) * 100) : 0;

      return {
        projectId: project.id,
        code: project.code,
        name: project.name,
        status: project.status,
        budget: project.budget,
        spent,
        taskCount,
        completedTaskCount,
        progress,
      };
    });

    // Build continuous 14-day activity timeline for Line/Area visualization
    const days = 14;
    const timelineMap = new Map<
      string,
      {
        date: string;
        created: number;
        completed: number;
        hoursLogged: number;
        cost: number;
      }
    >();

    const today = new Date();
    today.setUTCHours(0, 0, 0, 0);

    for (let offset = days - 1; offset >= 0; offset--) {
      const d = new Date(today);
      d.setUTCDate(today.getUTCDate() - offset);
      const key = d.toISOString().slice(0, 10);
      timelineMap.set(key, {
        date: key,
        created: 0,
        completed: 0,
        hoursLogged: 0,
        cost: 0,
      });
    }

    for (const task of tasks) {
      const createdKey = task.createdAt.toISOString().slice(0, 10);
      const bucket = timelineMap.get(createdKey);
      if (bucket) {
        bucket.created += 1;
        if (task.status === 'DONE') {
          bucket.completed += 1;
        }
        bucket.hoursLogged = Number(
          (bucket.hoursLogged + task.loggedHours).toFixed(1),
        );
        bucket.cost = Number((bucket.cost + task.cost).toFixed(2));
      }
    }

    const activityTimeline = Array.from(timelineMap.values());
    const recentTasks = tasks.slice(0, 6);

    return {
      summary: {
        totalProjects,
        activeProjects,
        completedProjects,
        totalTasks,
        completedTasks,
        inProgressTasks,
        blockedTasks,
        completionRate,
        totalBudget,
        totalSpent,
        budgetUtilization,
        totalEstimatedHours,
        totalLoggedHours,
        unreadNotifications,
      },
      tasksByStatus,
      tasksByPriority,
      budgetByProject,
      activityTimeline,
      recentTasks,
    };
  }
}
