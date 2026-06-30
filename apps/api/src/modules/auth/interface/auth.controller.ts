import {
  Body,
  Controller,
  HttpCode,
  HttpStatus,
  Post,
  UnauthorizedException,
} from '@nestjs/common';
import { CommandBus } from '@nestjs/cqrs';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { Public } from '../../../common/decorators/auth.decorators';
import { RegisterDto, LoginDto, AuthResponseDto, RefreshDto, LogoutDto } from './dto/auth.dto';
import { RegisterCommand } from '../application/commands/register.handler';
import { LoginCommand } from '../application/commands/login.handler';
import { AuthService } from '../application/auth.service';

@ApiTags('Auth')
@Controller({ path: 'auth', version: '1' })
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
  @ApiOperation({ summary: 'Login' })
  async login(@Body() dto: LoginDto): Promise<AuthResponseDto> {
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
}
