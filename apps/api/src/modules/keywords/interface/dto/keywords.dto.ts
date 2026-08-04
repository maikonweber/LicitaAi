import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsBoolean, IsOptional, IsString, Length, MaxLength, MinLength } from 'class-validator';

export class CriarKeywordDto {
  @ApiProperty({ example: 'tecnologia' })
  @IsString()
  @MinLength(2)
  @MaxLength(80)
  keyword!: string;

  @ApiPropertyOptional({ example: 'SP' })
  @IsOptional()
  @IsString()
  @Length(2, 2)
  uf?: string;
}

export class AtualizarKeywordDto {
  @ApiPropertyOptional({ example: 'software' })
  @IsOptional()
  @IsString()
  @MinLength(2)
  @MaxLength(80)
  keyword?: string;

  @ApiPropertyOptional({ example: 'RJ', nullable: true })
  @IsOptional()
  @IsString()
  @Length(2, 2)
  uf?: string | null;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  active?: boolean;
}
