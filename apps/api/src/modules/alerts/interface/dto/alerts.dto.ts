import { ApiProperty } from '@nestjs/swagger';
import { IsArray, IsIn, IsObject, IsString } from 'class-validator';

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
}
