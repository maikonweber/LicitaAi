import { Global, Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { PassportModule } from '@nestjs/passport';
import { ConfigService } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { CqrsModule } from '@nestjs/cqrs';
import { Env } from '@licitamais/config';
import { UserOrmEntity, TenantOrmEntity, MembershipOrmEntity, SubscriptionOrmEntity, ApiKeyOrmEntity } from '@licitamais/database';
import { AuthController } from './interface/auth.controller';
import { AuthService } from './application/auth.service';
import { JwtStrategy } from './infrastructure/jwt.strategy';
import { RegisterHandler } from './application/commands/register.handler';
import { LoginHandler } from './application/commands/login.handler';
import { RefreshTokenStore } from './infrastructure/refresh-token.store';
import { AuthTokenStore } from './infrastructure/auth-token.store';
import { MailService } from './infrastructure/mail.service';

@Global()
@Module({
  imports: [
    CqrsModule,
    PassportModule.register({ defaultStrategy: 'jwt' }),
    JwtModule.registerAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService<Env, true>) => ({
        secret: config.get('JWT_SECRET'),
        signOptions: { expiresIn: config.get('JWT_ACCESS_TTL') },
      }),
    }),
    TypeOrmModule.forFeature([
      UserOrmEntity,
      TenantOrmEntity,
      MembershipOrmEntity,
      SubscriptionOrmEntity,
      ApiKeyOrmEntity,
    ]),
  ],
  controllers: [AuthController],
  providers: [AuthService, JwtStrategy, RefreshTokenStore, AuthTokenStore, MailService, RegisterHandler, LoginHandler],
  exports: [AuthService, JwtModule],
})
export class AuthModule {}
