import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsEmail, IsIn, IsOptional, IsString, ValidateIf } from 'class-validator';

export class InviteUserDto {
  @ApiProperty()
  @IsEmail()
  email!: string;

  @ApiProperty({ enum: ['ADMIN', 'MANAGER', 'ANALYST', 'USER'] })
  @IsString()
  @IsIn(['ADMIN', 'MANAGER', 'ANALYST', 'USER'])
  role!: string;
}

export class UpdateNotificationSettingsDto {
  @ApiPropertyOptional({
    description: 'URL do webhook Discord. Envie string vazia ou null para remover.',
    example: 'https://discord.com/api/webhooks/123/abc',
    nullable: true,
  })
  @IsOptional()
  @ValidateIf((_, value) => value !== null && value !== '')
  @IsString()
  discordWebhookUrl?: string | null;
}
