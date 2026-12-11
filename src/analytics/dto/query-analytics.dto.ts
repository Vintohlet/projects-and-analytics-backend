import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsUUID } from 'class-validator';

export class QueryAnalyticsDto {
  @ApiPropertyOptional({
    format: 'uuid',
    description: 'Optional project ID to filter analytics to a single project',
  })
  @IsOptional()
  @IsUUID()
  projectId?: string;
}
