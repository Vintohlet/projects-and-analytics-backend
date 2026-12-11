import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../auth/decorators/current-user.decorator.js';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import type { AuthenticatedUser } from '../auth/interfaces/jwt-payload.interface.js';
import { AnalyticsService } from './analytics.service.js';
import { QueryAnalyticsDto } from './dto/query-analytics.dto.js';

@ApiTags('Analytics')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('analytics')
export class AnalyticsController {
  constructor(private readonly analyticsService: AnalyticsService) {}

  @Get('dashboard')
  @ApiOperation({
    summary:
      'Get KPI summary, task distributions, project budgets, and 14-day timeline for charts',
  })
  getDashboard(
    @CurrentUser() user: AuthenticatedUser,
    @Query() query: QueryAnalyticsDto,
  ) {
    return this.analyticsService.getDashboard(user.id, query);
  }
}
