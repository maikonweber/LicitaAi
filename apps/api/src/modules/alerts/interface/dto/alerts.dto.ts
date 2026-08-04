import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsArray, IsBoolean, IsIn, IsObject, IsOptional, IsString } from 'class-validator';
import { ALERT_CHANNELS } from '../../domain/alert-channels';

export class CriarAlertaDto {
  @ApiProperty()
  @IsString()
  name!: string;

  @ApiProperty({ example: { keywords: ['software'], uf: ['SP'] } })
  @IsObject()
  criteria!: Record<string, unknown>;

  @ApiProperty({ example: ['EMAIL', 'DISCORD'] })
  @IsArray()
  @IsIn([...ALERT_CHANNELS], { each: true })
  channels!: string[];

  @ApiPropertyOptional({ example: 'REALTIME' })
  @IsOptional()
  @IsString()
  mode?: string;
}

export class AtualizarAlertaDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  name?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsObject()
  criteria?: Record<string, unknown>;

  @ApiPropertyOptional()
  @IsOptional()
  @IsArray()
  @IsIn([...ALERT_CHANNELS], { each: true })
  channels?: string[];

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  mode?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  active?: boolean;
}
