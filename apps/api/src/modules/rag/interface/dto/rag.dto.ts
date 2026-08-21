import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsArray,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  IsUrl,
  IsUUID,
  Max,
  Min,
  ValidateNested,
} from 'class-validator';

export const DOCUMENTO_STATUSES = ['PENDING', 'PROCESSING', 'INDEXED', 'FAILED'] as const;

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

export class IndexUrlDto {
  @ApiProperty({ description: 'URL do PDF (ex.: arquivo PNCP)' })
  @IsUrl({ require_tld: false })
  url!: string;

  @ApiProperty()
  @IsString()
  nome!: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  licitacaoId?: string;

  @ApiPropertyOptional({ description: 'ID estável do documento no PNCP' })
  @IsOptional()
  @IsString()
  pncpDocId?: string;
}

export class IndexPncpDocItemDto {
  @ApiProperty()
  @IsString()
  nome!: string;

  @ApiProperty()
  @IsUrl({ require_tld: false })
  url!: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  pncpDocId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  tipo?: string;
}

export class IndexPncpBatchDto {
  @ApiProperty()
  @IsUUID()
  licitacaoId!: string;

  @ApiProperty({ type: [IndexPncpDocItemDto] })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => IndexPncpDocItemDto)
  documentos!: IndexPncpDocItemDto[];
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

export class ListDocumentsDto {
  @ApiPropertyOptional({ enum: DOCUMENTO_STATUSES, description: 'Filtrar por status de indexação' })
  @IsOptional()
  @IsIn(DOCUMENTO_STATUSES)
  status?: (typeof DOCUMENTO_STATUSES)[number];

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
