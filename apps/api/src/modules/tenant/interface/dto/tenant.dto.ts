import { ApiProperty } from '@nestjs/swagger';
import { IsEmail, IsIn, IsString } from 'class-validator';

export class InviteUserDto {
  @ApiProperty()
  @IsEmail()
  email!: string;

  @ApiProperty({ enum: ['ADMIN', 'MANAGER', 'ANALYST', 'USER'] })
  @IsString()
  @IsIn(['ADMIN', 'MANAGER', 'ANALYST', 'USER'])
  role!: string;
}
