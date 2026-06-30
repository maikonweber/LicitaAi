import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsInt, IsOptional, IsString, IsUUID, Max, Min } from 'class-validator';

export class IngestTextDto {
  @ApiProperty()
  @IsString()
  nome!: string;

  @ApiProperty({ description: 'Texto extraído do PDF (OCR)' })
  @IsString()
  text!: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  licitacaoId?: string;
}

export class SearchDto {
  @ApiProperty()
  @IsString()
  q!: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  licitacaoId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  documentId?: string;

  @ApiPropertyOptional({ default: 8 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(20)
  topK?: number;
}
