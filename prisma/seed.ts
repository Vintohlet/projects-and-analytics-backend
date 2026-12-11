import 'dotenv/config';
import { PrismaPg } from '@prisma/adapter-pg';
import bcrypt from 'bcryptjs';
import {
  NotificationType,
  PrismaClient,
  ProjectStatus,
  Role,
  TaskPriority,
  TaskStatus,
} from '../src/generated/prisma/client.js';

const connectionString = process.env.DATABASE_URL;
if (!connectionString) {
  throw new Error('DATABASE_URL is not set in environment');
}

const adapter = new PrismaPg({ connectionString });
const prisma = new PrismaClient({ adapter });

function daysAgo(days: number): Date {
  const date = new Date();
  date.setUTCDate(date.getUTCDate() - days);
  date.setUTCHours(10, 0, 0, 0);
  return date;
}

function daysFromNow(days: number): Date {
  const date = new Date();
  date.setUTCDate(date.getUTCDate() + days);
  date.setUTCHours(18, 0, 0, 0);
  return date;
}

async function main() {
  const demoEmail = 'demo@nexus.dev';
  const demoUsername = 'demo';
  const demoPassword = 'Password123!';
  const passwordHash = await bcrypt.hash(demoPassword, 10);

  const user = await prisma.user.upsert({
    where: { email: demoEmail },
    update: {
      username: demoUsername,
      fullName: 'Ruslan Demo',
      passwordHash,
      role: Role.ADMIN,
    },
    create: {
      email: demoEmail,
      username: demoUsername,
      fullName: 'Ruslan Demo',
      passwordHash,
      role: Role.ADMIN,
      avatarUrl: 'https://api.dicebear.com/9.x/initials/svg?seed=RD',
      settings: {
        theme: 'light',
        language: 'en',
        emailNotifications: true,
        compactMode: false,
      },
    },
  });

  const projectDefinitions = [
    {
      code: 'PRJ-WEB',
      name: 'Customer Analytics Portal',
      description:
        'Modular executive analytics SPA with KPI cards, interactive charts, and real-time reporting.',
      status: ProjectStatus.ACTIVE,
      budget: 48000,
      startDate: daysAgo(40),
      endDate: daysFromNow(45),
      isPublic: true,
    },
    {
      code: 'PRJ-MOB',
      name: 'Mobile Companion App',
      description:
        'Cross-platform workspace companion for task updates, push alerts, and time tracking.',
      status: ProjectStatus.ACTIVE,
      budget: 35000,
      startDate: daysAgo(28),
      endDate: daysFromNow(60),
      isPublic: true,
    },
    {
      code: 'PRJ-DAT',
      name: 'Telemetry & Metrics Pipeline',
      description:
        'Event ingestion and aggregation service feeding dashboard visualization widgets.',
      status: ProjectStatus.PLANNING,
      budget: 28000,
      startDate: daysAgo(10),
      endDate: daysFromNow(90),
      isPublic: false,
    },
    {
      code: 'PRJ-DSG',
      name: 'Core Design System Refresh',
      description:
        'Unified design tokens, light/dark themes, and accessible shared UI primitives.',
      status: ProjectStatus.COMPLETED,
      budget: 22000,
      startDate: daysAgo(75),
      endDate: daysAgo(5),
      isPublic: true,
    },
  ];

  const projectsByCode = new Map<string, string>();

  for (const def of projectDefinitions) {
    const project = await prisma.project.upsert({
      where: { code: def.code },
      update: {
        name: def.name,
        description: def.description,
        status: def.status,
        budget: def.budget,
        startDate: def.startDate,
        endDate: def.endDate,
        isPublic: def.isPublic,
        ownerId: user.id,
      },
      create: {
        ...def,
        ownerId: user.id,
      },
    });
    projectsByCode.set(project.code, project.id);
  }

  const seededProjectIds = Array.from(projectsByCode.values());

  // Make seeding idempotent by refreshing tasks and notifications for seeded entities
  await prisma.task.deleteMany({
    where: { projectId: { in: seededProjectIds } },
  });
  await prisma.notification.deleteMany({
    where: { userId: user.id },
  });

  const taskSeedData: Array<{
    projectCode: string;
    title: string;
    description: string;
    status: TaskStatus;
    priority: TaskPriority;
    estimatedHours: number;
    loggedHours: number;
    cost: number;
    tags: string[];
    createdDaysAgo: number;
    dueInDays: number;
  }> = [
    // PRJ-WEB (9 tasks)
    {
      projectCode: 'PRJ-WEB',
      title: 'Design feature-based frontend architecture',
      description: 'Structure auth, dashboard, projects, tasks, and notifications modules.',
      status: TaskStatus.DONE,
      priority: TaskPriority.HIGH,
      estimatedHours: 16,
      loggedHours: 15,
      cost: 2400,
      tags: ['architecture', 'frontend'],
      createdDaysAgo: 13,
      dueInDays: -8,
    },
    {
      projectCode: 'PRJ-WEB',
      title: 'Implement JWT authentication & session hydration',
      description: 'Connect login, registration, and GET /users/me bootstrap flow.',
      status: TaskStatus.DONE,
      priority: TaskPriority.CRITICAL,
      estimatedHours: 20,
      loggedHours: 22,
      cost: 3520,
      tags: ['auth', 'security'],
      createdDaysAgo: 12,
      dueInDays: -6,
    },
    {
      projectCode: 'PRJ-WEB',
      title: 'Build KPI summary stat cards',
      description: 'Render total projects, completion rate, budget utilization, and logged hours.',
      status: TaskStatus.DONE,
      priority: TaskPriority.MEDIUM,
      estimatedHours: 10,
      loggedHours: 9.5,
      cost: 1520,
      tags: ['dashboard', 'ui'],
      createdDaysAgo: 10,
      dueInDays: -4,
    },
    {
      projectCode: 'PRJ-WEB',
      title: 'Create task distribution donut chart',
      description: 'Visualize task counts grouped by workflow status with interactive tooltips.',
      status: TaskStatus.DONE,
      priority: TaskPriority.MEDIUM,
      estimatedHours: 12,
      loggedHours: 11,
      cost: 1760,
      tags: ['charts', 'analytics'],
      createdDaysAgo: 8,
      dueInDays: -2,
    },
    {
      projectCode: 'PRJ-WEB',
      title: 'Build 14-day activity trend area chart',
      description: 'Plot daily created vs completed tasks and logged hours.',
      status: TaskStatus.IN_REVIEW,
      priority: TaskPriority.HIGH,
      estimatedHours: 14,
      loggedHours: 12.5,
      cost: 2000,
      tags: ['charts', 'visualization'],
      createdDaysAgo: 6,
      dueInDays: 2,
    },
    {
      projectCode: 'PRJ-WEB',
      title: 'Implement project budget vs spent bar chart',
      description: 'Compare allocated project budgets against actual task costs.',
      status: TaskStatus.IN_PROGRESS,
      priority: TaskPriority.HIGH,
      estimatedHours: 14,
      loggedHours: 8,
      cost: 1280,
      tags: ['analytics', 'finance'],
      createdDaysAgo: 4,
      dueInDays: 5,
    },
    {
      projectCode: 'PRJ-WEB',
      title: 'Add project filter selector on dashboard',
      description: 'Allow slicing all dashboard widgets by individual project.',
      status: TaskStatus.IN_PROGRESS,
      priority: TaskPriority.MEDIUM,
      estimatedHours: 8,
      loggedHours: 4.5,
      cost: 720,
      tags: ['dashboard', 'filters'],
      createdDaysAgo: 3,
      dueInDays: 6,
    },
    {
      projectCode: 'PRJ-WEB',
      title: 'Connect notification drawer & unread counter',
      description: 'Sync unread badge across navbar and notifications panel.',
      status: TaskStatus.TODO,
      priority: TaskPriority.MEDIUM,
      estimatedHours: 10,
      loggedHours: 0,
      cost: 0,
      tags: ['notifications', 'state'],
      createdDaysAgo: 2,
      dueInDays: 9,
    },
    {
      projectCode: 'PRJ-WEB',
      title: 'Export dashboard report to CSV/PDF',
      description: 'Blocked pending final report template sign-off.',
      status: TaskStatus.BLOCKED,
      priority: TaskPriority.LOW,
      estimatedHours: 12,
      loggedHours: 2,
      cost: 320,
      tags: ['export', 'reporting'],
      createdDaysAgo: 1,
      dueInDays: 14,
    },

    // PRJ-MOB (7 tasks)
    {
      projectCode: 'PRJ-MOB',
      title: 'Configure REST API client & token storage',
      description: 'Set up secure token persistence and automatic 401 handling.',
      status: TaskStatus.DONE,
      priority: TaskPriority.CRITICAL,
      estimatedHours: 14,
      loggedHours: 14,
      cost: 2100,
      tags: ['mobile', 'api'],
      createdDaysAgo: 11,
      dueInDays: -5,
    },
    {
      projectCode: 'PRJ-MOB',
      title: 'Build quick task status switcher',
      description: 'Allow updating task status directly from mobile list cards.',
      status: TaskStatus.DONE,
      priority: TaskPriority.HIGH,
      estimatedHours: 12,
      loggedHours: 10.5,
      cost: 1575,
      tags: ['mobile', 'tasks'],
      createdDaysAgo: 9,
      dueInDays: -3,
    },
    {
      projectCode: 'PRJ-MOB',
      title: 'Implement offline queue for time logging',
      description: 'Cache logged hours locally and synchronize when back online.',
      status: TaskStatus.IN_PROGRESS,
      priority: TaskPriority.HIGH,
      estimatedHours: 18,
      loggedHours: 9,
      cost: 1350,
      tags: ['offline', 'sync'],
      createdDaysAgo: 5,
      dueInDays: 7,
    },
    {
      projectCode: 'PRJ-MOB',
      title: 'Design compact mobile dashboard summary',
      description: 'Adapt KPI metrics and sparklines for small viewports.',
      status: TaskStatus.IN_REVIEW,
      priority: TaskPriority.MEDIUM,
      estimatedHours: 10,
      loggedHours: 9,
      cost: 1350,
      tags: ['mobile', 'ui'],
      createdDaysAgo: 4,
      dueInDays: 3,
    },
    {
      projectCode: 'PRJ-MOB',
      title: 'Integrate user profile & theme preferences',
      description: 'Reflect light/dark theme settings stored in /users/me/settings.',
      status: TaskStatus.TODO,
      priority: TaskPriority.LOW,
      estimatedHours: 8,
      loggedHours: 0,
      cost: 0,
      tags: ['settings', 'theme'],
      createdDaysAgo: 2,
      dueInDays: 12,
    },
    {
      projectCode: 'PRJ-MOB',
      title: 'Resolve iOS push certificate issue',
      description: 'Waiting on Apple developer portal team provisioning.',
      status: TaskStatus.BLOCKED,
      priority: TaskPriority.CRITICAL,
      estimatedHours: 6,
      loggedHours: 3,
      cost: 450,
      tags: ['ios', 'notifications'],
      createdDaysAgo: 1,
      dueInDays: 4,
    },
    {
      projectCode: 'PRJ-MOB',
      title: 'Add pull-to-refresh on projects list',
      description: 'Trigger fresh API query and display subtle loading indicator.',
      status: TaskStatus.TODO,
      priority: TaskPriority.LOW,
      estimatedHours: 4,
      loggedHours: 0,
      cost: 0,
      tags: ['ux', 'mobile'],
      createdDaysAgo: 0,
      dueInDays: 15,
    },

    // PRJ-DAT (5 tasks)
    {
      projectCode: 'PRJ-DAT',
      title: 'Define event schema for dashboard telemetry',
      description: 'Specify JSON payload contract for task and budget events.',
      status: TaskStatus.DONE,
      priority: TaskPriority.HIGH,
      estimatedHours: 12,
      loggedHours: 11,
      cost: 1870,
      tags: ['data', 'schema'],
      createdDaysAgo: 7,
      dueInDays: -1,
    },
    {
      projectCode: 'PRJ-DAT',
      title: 'Prototype PostgreSQL aggregation queries',
      description: 'Benchmark grouped status and timeline queries under load.',
      status: TaskStatus.IN_PROGRESS,
      priority: TaskPriority.HIGH,
      estimatedHours: 16,
      loggedHours: 7,
      cost: 1190,
      tags: ['postgres', 'performance'],
      createdDaysAgo: 5,
      dueInDays: 8,
    },
    {
      projectCode: 'PRJ-DAT',
      title: 'Configure automated daily metrics snapshot',
      description: 'Schedule nightly rollup of completed tasks and spend.',
      status: TaskStatus.TODO,
      priority: TaskPriority.MEDIUM,
      estimatedHours: 14,
      loggedHours: 0,
      cost: 0,
      tags: ['backend', 'cron'],
      createdDaysAgo: 3,
      dueInDays: 16,
    },
    {
      projectCode: 'PRJ-DAT',
      title: 'Set up anomaly alerting thresholds',
      description: 'Emit warning notification when project spend exceeds 85% of budget.',
      status: TaskStatus.TODO,
      priority: TaskPriority.MEDIUM,
      estimatedHours: 10,
      loggedHours: 0,
      cost: 0,
      tags: ['alerts', 'analytics'],
      createdDaysAgo: 1,
      dueInDays: 20,
    },
    {
      projectCode: 'PRJ-DAT',
      title: 'Document OpenAPI contracts for analytics',
      description: 'Keep Swagger docs synchronized with frontend TypeScript types.',
      status: TaskStatus.IN_REVIEW,
      priority: TaskPriority.LOW,
      estimatedHours: 6,
      loggedHours: 5.5,
      cost: 880,
      tags: ['docs', 'openapi'],
      createdDaysAgo: 0,
      dueInDays: 5,
    },

    // PRJ-DSG (5 tasks — all completed)
    {
      projectCode: 'PRJ-DSG',
      title: 'Audit existing color & typography scales',
      description: 'Consolidate palette into semantic surface, text, and accent tokens.',
      status: TaskStatus.DONE,
      priority: TaskPriority.MEDIUM,
      estimatedHours: 12,
      loggedHours: 12,
      cost: 1680,
      tags: ['design-system', 'tokens'],
      createdDaysAgo: 13,
      dueInDays: -10,
    },
    {
      projectCode: 'PRJ-DSG',
      title: 'Create accessible Button, Input, and Modal components',
      description: 'Ensure full keyboard navigation and ARIA attributes.',
      status: TaskStatus.DONE,
      priority: TaskPriority.HIGH,
      estimatedHours: 24,
      loggedHours: 26,
      cost: 3640,
      tags: ['ui', 'accessibility'],
      createdDaysAgo: 11,
      dueInDays: -7,
    },
    {
      projectCode: 'PRJ-DSG',
      title: 'Implement light and dark CSS custom properties',
      description: 'Support seamless theme switching with zero layout shift.',
      status: TaskStatus.DONE,
      priority: TaskPriority.HIGH,
      estimatedHours: 14,
      loggedHours: 13,
      cost: 1820,
      tags: ['theming', 'css'],
      createdDaysAgo: 9,
      dueInDays: -5,
    },
    {
      projectCode: 'PRJ-DSG',
      title: 'Build responsive chart wrapper & legend kit',
      description: 'Standardize chart spacing, tooltips, and empty/error states.',
      status: TaskStatus.DONE,
      priority: TaskPriority.MEDIUM,
      estimatedHours: 16,
      loggedHours: 15,
      cost: 2100,
      tags: ['charts', 'ui'],
      createdDaysAgo: 7,
      dueInDays: -4,
    },
    {
      projectCode: 'PRJ-DSG',
      title: 'Publish component usage documentation',
      description: 'Add guidelines and visual examples for engineering teams.',
      status: TaskStatus.DONE,
      priority: TaskPriority.LOW,
      estimatedHours: 8,
      loggedHours: 8,
      cost: 1120,
      tags: ['docs', 'design-system'],
      createdDaysAgo: 6,
      dueInDays: -3,
    },
  ];

  await prisma.task.createMany({
    data: taskSeedData.map((item) => ({
      projectId: projectsByCode.get(item.projectCode)!,
      assigneeId: user.id,
      title: item.title,
      description: item.description,
      status: item.status,
      priority: item.priority,
      estimatedHours: item.estimatedHours,
      loggedHours: item.loggedHours,
      cost: item.cost,
      tags: item.tags,
      createdAt: daysAgo(item.createdDaysAgo),
      updatedAt: daysAgo(Math.max(0, item.createdDaysAgo - 1)),
      dueDate: daysFromNow(item.dueInDays),
    })),
  });

  await prisma.notification.createMany({
    data: [
      {
        userId: user.id,
        type: NotificationType.SUCCESS,
        title: 'Project PRJ-DSG completed',
        message:
          'All 5 tasks in "Core Design System Refresh" have been marked as DONE.',
        isRead: true,
        createdAt: daysAgo(5),
      },
      {
        userId: user.id,
        type: NotificationType.INFO,
        title: 'Weekly analytics snapshot ready',
        message:
          'Dashboard metrics for 4 projects and 26 tasks have been updated.',
        isRead: true,
        createdAt: daysAgo(3),
      },
      {
        userId: user.id,
        type: NotificationType.WARNING,
        title: 'Task blocked in PRJ-MOB',
        message:
          '"Resolve iOS push certificate issue" is flagged as CRITICAL and BLOCKED.',
        isRead: false,
        createdAt: daysAgo(1),
      },
      {
        userId: user.id,
        type: NotificationType.INFO,
        title: 'Review requested on PRJ-WEB',
        message:
          '"Build 14-day activity trend area chart" is ready in IN_REVIEW.',
        isRead: false,
        createdAt: daysAgo(1),
      },
      {
        userId: user.id,
        type: NotificationType.SUCCESS,
        title: 'Budget tracking active',
        message:
          'Customer Analytics Portal spend is currently well within its $48,000 budget.',
        isRead: false,
        createdAt: daysAgo(0),
      },
      {
        userId: user.id,
        type: NotificationType.WARNING,
        title: 'Pending report template in PRJ-WEB',
        message:
          '"Export dashboard report to CSV/PDF" requires confirmation before work resumes.',
        isRead: false,
        createdAt: daysAgo(0),
      },
    ],
  });

  console.log('Seed completed successfully:');
  console.log(`- User: ${demoEmail} (username: ${demoUsername}, password: ${demoPassword})`);
  console.log(`- Projects: ${projectDefinitions.length}`);
  console.log(`- Tasks: ${taskSeedData.length}`);
  console.log('- Notifications: 6');
}

main()
  .catch((error) => {
    console.error('Seed failed:', error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
