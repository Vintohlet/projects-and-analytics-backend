import 'dotenv/config';
import { PrismaPg } from '@prisma/adapter-pg';
import {
  PrismaClient,
  TaskPriority,
  TaskStatus,
} from '../src/generated/prisma/client.js';

const connectionString = process.env.DATABASE_URL;
if (!connectionString) {
  throw new Error('DATABASE_URL is not set in environment');
}

const adapter = new PrismaPg({ connectionString });
const prisma = new PrismaClient({ adapter });

const TARGET_TOTAL_TASKS = 2500;

const ACTIONS = [
  'Optimize',
  'Implement',
  'Refactor',
  'Audit',
  'Benchmark',
  'Configure',
  'Migrate',
  'Validate',
  'Instrument',
  'Stabilize',
  'Automate',
  'Document',
];

const SUBJECTS = [
  'telemetry ingestion queue',
  'analytics KPI aggregation',
  'JWT token refresh guard',
  'chart rendering pipeline',
  'PostgreSQL composite index',
  'design token stylesheet',
  'responsive table layout',
  'notification batch worker',
  'project budget calculator',
  'client cache invalidation',
  'CSV report exporter',
  'API payload validation',
  'mobile sync adapter',
  'permission policy middleware',
];

const TAG_POOL = [
  'frontend',
  'backend',
  'analytics',
  'performance',
  'postgres',
  'charts',
  'security',
  'ui',
  'api',
  'testing',
  'infra',
  'design-system',
];

const STATUSES: TaskStatus[] = [
  TaskStatus.TODO,
  TaskStatus.IN_PROGRESS,
  TaskStatus.IN_REVIEW,
  TaskStatus.DONE,
  TaskStatus.BLOCKED,
];

const PRIORITIES: TaskPriority[] = [
  TaskPriority.LOW,
  TaskPriority.MEDIUM,
  TaskPriority.HIGH,
  TaskPriority.CRITICAL,
];

function seededRand(seed: number): number {
  const x = Math.sin(seed * 9301 + 49297) * 233280;
  return x - Math.floor(x);
}

async function main() {
  const user = await prisma.user.findUnique({
    where: { email: 'demo@nexus.dev' },
    select: { id: true },
  });

  if (!user) {
    throw new Error(
      'Demo user not found. Please run "npm run prisma:seed" first.',
    );
  }

  const projects = await prisma.project.findMany({
    select: { id: true, code: true },
    orderBy: { code: 'asc' },
  });

  if (projects.length === 0) {
    throw new Error(
      'No projects found. Please run "npm run prisma:seed" first.',
    );
  }

  const existingCount = await prisma.task.count();
  if (existingCount >= TARGET_TOTAL_TASKS) {
    console.log(
      `Database already contains ${existingCount} tasks (>= ${TARGET_TOTAL_TASKS}). Skipping bulk insert.`,
    );
    return;
  }

  const needed = TARGET_TOTAL_TASKS - existingCount;
  const now = Date.now();
  const records = [];

  for (let i = 0; i < needed; i++) {
    const seq = existingCount + i + 1;
    const r1 = seededRand(seq * 1.1);
    const r2 = seededRand(seq * 2.3);
    const r3 = seededRand(seq * 3.7);
    const r4 = seededRand(seq * 5.3);

    const project = projects[i % projects.length];
    const action = ACTIONS[Math.floor(r1 * ACTIONS.length)];
    const subject = SUBJECTS[Math.floor(r2 * SUBJECTS.length)];

    // Weighted realistic status distribution
    let status: TaskStatus;
    if (r3 < 0.42) status = TaskStatus.DONE;
    else if (r3 < 0.64) status = TaskStatus.IN_PROGRESS;
    else if (r3 < 0.78) status = TaskStatus.TODO;
    else if (r3 < 0.91) status = TaskStatus.IN_REVIEW;
    else status = TaskStatus.BLOCKED;

    // Weighted priority distribution
    let priority: TaskPriority;
    if (r4 < 0.25) priority = TaskPriority.LOW;
    else if (r4 < 0.65) priority = TaskPriority.MEDIUM;
    else if (r4 < 0.88) priority = TaskPriority.HIGH;
    else priority = TaskPriority.CRITICAL;

    const estimatedHours = Math.round((2 + r1 * 28) * 2) / 2;
    const progressFactor =
      status === TaskStatus.DONE
        ? 0.85 + r2 * 0.3
        : status === TaskStatus.TODO
          ? 0
          : 0.2 + r2 * 0.65;
    const loggedHours = Math.round(estimatedHours * progressFactor * 2) / 2;
    const hourlyRate = 65 + Math.floor(r3 * 75);
    const cost = Math.round(loggedHours * hourlyRate);

    const tagA = TAG_POOL[Math.floor(r1 * TAG_POOL.length)];
    const tagB = TAG_POOL[Math.floor((r2 * 7 + 3) % TAG_POOL.length)];
    const tags = tagA === tagB ? [tagA] : [tagA, tagB];

    const createdOffsetDays = Math.floor(r4 * 60);
    const dueOffsetDays = Math.floor(r2 * 45) - 10;
    const createdAt = new Date(now - createdOffsetDays * 86_400_000);
    const dueDate = new Date(now + dueOffsetDays * 86_400_000);

    records.push({
      projectId: project.id,
      assigneeId: user.id,
      title: `[#${1000 + seq}] ${action} ${subject}`,
      description: `Dataset record #${seq} for ${project.code} performance benchmarking and operational tracking.`,
      status: STATUSES.includes(status) ? status : TaskStatus.TODO,
      priority: PRIORITIES.includes(priority) ? priority : TaskPriority.MEDIUM,
      estimatedHours,
      loggedHours,
      cost,
      tags,
      createdAt,
      updatedAt: createdAt,
      dueDate,
    });
  }

  const batchSize = 500;
  for (let offset = 0; offset < records.length; offset += batchSize) {
    await prisma.task.createMany({
      data: records.slice(offset, offset + batchSize),
    });
  }

  const finalCount = await prisma.task.count();
  console.log(
    `Ledger seed complete: inserted ${records.length} tasks (total in DB: ${finalCount}).`,
  );
}

main()
  .catch((error) => {
    console.error('Ledger seed failed:', error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
