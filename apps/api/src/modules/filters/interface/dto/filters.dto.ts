import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsObject, IsOptional, IsString } from 'class-validator';

export class CriarFiltroDto {
  @ApiProperty({ example: 'SP — TI acima de 100k' })
  @IsString()
  name!: string;

  @ApiProperty({ example: { q: 'software', uf: ['SP'], valorMin: 100000 } })
  @IsObject()
  criteria!: Record<string, unknown>;
}

export class AtualizarFiltroDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  name?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsObject()
  criteria?: Record<string, unknown>;
}
