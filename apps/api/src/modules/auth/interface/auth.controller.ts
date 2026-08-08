import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  UnauthorizedException,
  UseGuards,
} from '@nestjs/common';
import { CommandBus } from '@nestjs/cqrs';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Public, CurrentUser, JwtPayload } from '../../../common/decorators/auth.decorators';
import { JwtAuthGuard } from '../../../common/guards/jwt-auth.guard';
import {
  RegisterDto,
  LoginDto,
  AuthResponseDto,
  RefreshDto,
  LogoutDto,
  VerifyEmailDto,
  ResendVerificationDto,
  ForgotPasswordDto,
  ResetPasswordDto,
  MfaVerifyLoginDto,
  MfaConfirmDto,
  MfaDisableDto,
  MfaRequiredDto,
  MfaSetupDto,
  CreateApiKeyDto,
  ApiKeyCreatedDto,
  ApiKeyListItemDto,
} from './dto/auth.dto';
import { RegisterCommand } from '../application/commands/register.handler';
import { LoginCommand } from '../application/commands/login.handler';
import { AuthService } from '../application/auth.service';

@ApiTags('Auth')
@Controller('auth')
export class AuthController {
  constructor(
    private readonly commandBus: CommandBus,
    private readonly auth: AuthService,
  ) {}

  @Public()
  @Post('register')
  @ApiOperation({ summary: 'Cadastro + criação de organização' })
  async register(@Body() dto: RegisterDto): Promise<AuthResponseDto> {
    try {
      return await this.commandBus.execute(
        new RegisterCommand(dto.email, dto.password, dto.name, dto.orgName),
      );
    } catch (e) {
      throw new UnauthorizedException((e as Error).message);
    }
  }

  @Public()
  @Post('login')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Login (retorna MFA pendente se habilitado)' })
  async login(@Body() dto: LoginDto): Promise<AuthResponseDto | MfaRequiredDto> {
    try {
      return await this.commandBus.execute(new LoginCommand(dto.email, dto.password));
    } catch (e) {
      throw new UnauthorizedException((e as Error).message);
    }
  }

  @Public()
  @Post('refresh')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Renovar access token (rotação de refresh token)' })
  refresh(@Body() dto: RefreshDto): Promise<AuthResponseDto> {
    return this.auth.refresh(dto.refreshToken);
  }

  @Public()
  @Post('logout')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Logout — revoga família de refresh tokens' })
  logout(@Body() dto: LogoutDto) {
    return this.auth.logout(dto.refreshToken);
  }

  @Public()
  @Post('verify-email')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Confirmar e-mail' })
  verifyEmail(@Body() dto: VerifyEmailDto) {
    return this.auth.verifyEmail(dto.token);
  }

  @Public()
  @Post('resend-verification')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Reenviar e-mail de verificação' })
  resendVerification(@Body() dto: ResendVerificationDto) {
    return this.auth.resendVerification(dto.email);
  }

  @Public()
  @Post('forgot-password')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Solicitar reset de senha' })
  forgotPassword(@Body() dto: ForgotPasswordDto) {
    return this.auth.forgotPassword(dto.email);
  }

  @Public()
  @Post('reset-password')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Redefinir senha com token' })
  resetPassword(@Body() dto: ResetPasswordDto) {
    return this.auth.resetPassword(dto.token, dto.password);
  }

  @Public()
  @Post('mfa/verify')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Concluir login com código MFA' })
  verifyMfaLogin(@Body() dto: MfaVerifyLoginDto): Promise<AuthResponseDto> {
    return this.auth.verifyMfaLogin(dto.mfaToken, dto.code);
  }

  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @Post('mfa/enable')
  @ApiOperation({ summary: 'Iniciar configuração MFA (TOTP)' })
  enableMfa(@CurrentUser() user: { sub: string }): Promise<MfaSetupDto> {
    return this.auth.enableMfa(user.sub);
  }

  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @Post('mfa/confirm')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Confirmar e ativar MFA' })
  confirmMfa(@CurrentUser() user: { sub: string }, @Body() dto: MfaConfirmDto) {
    return this.auth.confirmMfa(user.sub, dto.code);
  }

  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @Post('mfa/disable')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Desativar MFA' })
  disableMfa(@CurrentUser() user: { sub: string }, @Body() dto: MfaDisableDto) {
    return this.auth.disableMfa(user.sub, dto.code, dto.password);
  }

  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @Get('api-keys')
  @ApiOperation({ summary: 'Listar API keys (Authorization MCP) do usuário' })
  listApiKeys(@CurrentUser() user: JwtPayload): Promise<ApiKeyListItemDto[]> {
    return this.auth.listApiKeys(user);
  }

  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @Post('api-keys')
  @ApiOperation({ summary: 'Gerar Authorization MCP (token exibido uma vez)' })
  createApiKey(
    @CurrentUser() user: JwtPayload,
    @Body() dto: CreateApiKeyDto,
  ): Promise<ApiKeyCreatedDto> {
    return this.auth.createApiKey(user, dto);
  }

  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @Delete('api-keys/:id')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Revogar API key' })
  revokeApiKey(
    @CurrentUser() user: JwtPayload,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.auth.revokeApiKey(user, id);
  }
}
