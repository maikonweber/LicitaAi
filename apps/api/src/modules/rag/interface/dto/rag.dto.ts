import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsArray,
  IsInt,
  IsOptional,
  IsString,
  IsUrl,
  IsUUID,
  Max,
  Min,
  ValidateNested,
} from 'class-validator';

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
