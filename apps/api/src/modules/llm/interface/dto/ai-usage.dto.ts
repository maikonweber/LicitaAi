import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsInt, IsOptional, IsString, Max, Min } from 'class-validator';

export class ListAiUsageDto {
  @ApiPropertyOptional({ description: "Filtrar por feature (ex.: 'resumo', 'chat')" })
  @IsOptional()
  @IsString()
  feature?: string;

  @ApiPropertyOptional({ description: 'Cursor opaco (id do último item da página anterior)' })
  @IsOptional()
  @IsString()
  cursor?: string;

  @ApiPropertyOptional({ default: 20 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;
}
