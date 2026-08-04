import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import { IsInt, IsNumber, IsOptional, IsString, Max, Min } from 'class-validator';

function toStringArray(value: unknown): string[] | undefined {
  if (value == null || value === '') return undefined;
  if (Array.isArray(value)) return value.map(String);
  return [String(value)];
}

export class BuscarLicitacoesDto {
  @ApiPropertyOptional({ description: 'Busca no objeto da licitação' })
  @IsOptional()
  @IsString()
  q?: string;

  @ApiPropertyOptional({ type: [String] })
  @IsOptional()
  @Transform(({ value }) => toStringArray(value))
  @IsString({ each: true })
  uf?: string[];

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  municipio?: string;

  @ApiPropertyOptional({ example: 'Pregão' })
  @IsOptional()
  @IsString()
  modalidade?: string;

  @ApiPropertyOptional({ example: 'Divulgada no PNCP' })
  @IsOptional()
  @IsString()
  situacao?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  valorMin?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  valorMax?: number;

  @ApiPropertyOptional({ description: 'Publicação a partir de (YYYY-MM-DD)' })
  @IsOptional()
  @IsString()
  publicadaDe?: string;

  @ApiPropertyOptional({ description: 'Publicação até (YYYY-MM-DD)' })
  @IsOptional()
  @IsString()
  publicadaAte?: string;

  @ApiPropertyOptional()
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

export class BuscaSemanticaDto {
  @ApiPropertyOptional()
  @IsString()
  q!: string;

  @ApiPropertyOptional({ type: [String] })
  @IsOptional()
  @IsString({ each: true })
  uf?: string[];

  @ApiPropertyOptional({ default: 20 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(50)
  limit?: number;
}
