import { ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsOptional,
  IsString,
  IsUrl,
  Matches,
  MaxLength,
  MinLength,
} from 'class-validator';

export class UpdateProfileDto {
  @ApiPropertyOptional({ example: 'Ruslan Developer' })
  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(80)
  fullName?: string;

  @ApiPropertyOptional({ example: 'ruslan_dev' })
  @IsOptional()
  @IsString()
  @MinLength(3)
  @MaxLength(32)
  @Matches(/^[a-zA-Z0-9_.-]+$/, {
    message:
      'Username may only contain letters, numbers, underscores, dots, and hyphens',
  })
  username?: string;

  @ApiPropertyOptional({
    example: 'https://api.dicebear.com/9.x/initials/svg?seed=RD',
    nullable: true,
  })
  @IsOptional()
  @IsUrl({ require_tld: false })
  avatarUrl?: string | null;
}
