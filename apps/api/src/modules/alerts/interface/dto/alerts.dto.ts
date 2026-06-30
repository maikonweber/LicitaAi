import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsArray, IsBoolean, IsIn, IsObject, IsOptional, IsString } from 'class-validator';

export class CriarAlertaDto {
  @ApiProperty()
  @IsString()
  name!: string;

  @ApiProperty({ example: { keywords: ['software'], uf: ['SP'] } })
  @IsObject()
  criteria!: Record<string, unknown>;

  @ApiProperty({ example: ['EMAIL'] })
  @IsArray()
  @IsIn(['EMAIL', 'WHATSAPP', 'TELEGRAM', 'PUSH'], { each: true })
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
  @IsIn(['EMAIL', 'WHATSAPP', 'TELEGRAM', 'PUSH'], { each: true })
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
