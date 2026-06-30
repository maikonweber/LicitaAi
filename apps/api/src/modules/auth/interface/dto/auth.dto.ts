import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsEmail, IsOptional, IsString, MinLength } from 'class-validator';

export class RegisterDto {
  @ApiProperty({ example: 'marina@empresa.com' })
  @IsEmail()
  email!: string;

  @ApiProperty({ minLength: 8 })
  @IsString()
  @MinLength(8)
  password!: string;

  @ApiProperty({ example: 'Marina Silva' })
  @IsString()
  name!: string;

  @ApiProperty({ example: 'Empresa TI Ltda' })
  @IsString()
  orgName!: string;
}

export class LoginDto {
  @ApiProperty()
  @IsEmail()
  email!: string;

  @ApiProperty()
  @IsString()
  password!: string;
}

export class RefreshDto {
  @ApiProperty()
  @IsString()
  refreshToken!: string;
}

export class LogoutDto {
  @ApiProperty()
  @IsString()
  refreshToken!: string;
}

export class VerifyEmailDto {
  @ApiProperty()
  @IsString()
  token!: string;
}

export class ResendVerificationDto {
  @ApiProperty()
  @IsEmail()
  email!: string;
}

export class ForgotPasswordDto {
  @ApiProperty()
  @IsEmail()
  email!: string;
}

export class ResetPasswordDto {
  @ApiProperty()
  @IsString()
  token!: string;

  @ApiProperty({ minLength: 8 })
  @IsString()
  @MinLength(8)
  password!: string;
}

export class MfaVerifyLoginDto {
  @ApiProperty()
  @IsString()
  mfaToken!: string;

  @ApiProperty()
  @IsString()
  code!: string;
}

export class MfaConfirmDto {
  @ApiProperty()
  @IsString()
  code!: string;
}

export class MfaDisableDto {
  @ApiProperty()
  @IsString()
  code!: string;

  @ApiProperty()
  @IsString()
  password!: string;
}

export class AuthResponseDto {
  @ApiProperty()
  accessToken!: string;

  @ApiProperty()
  refreshToken!: string;

  @ApiProperty()
  user!: {
    id: string;
    email: string;
    name?: string;
    tenantId: string;
    role: string;
  };
}

export class MfaRequiredDto {
  @ApiProperty()
  mfaRequired!: true;

  @ApiProperty()
  mfaToken!: string;
}

export class MfaSetupDto {
  @ApiProperty()
  secret!: string;

  @ApiProperty()
  otpauthUrl!: string;
}
