import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString, IsUUID } from 'class-validator';

export class CreateSessionDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  licitacaoId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  title?: string;
}

export class AskDto {
  @ApiProperty({ example: 'Quais documentos de habilitação são exigidos?' })
  @IsString()
  question!: string;
}
