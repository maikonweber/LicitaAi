import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Env } from '@licitamais/config';
import { PncpClient } from './pncp.client';

@Module({
  providers: [
    {
      provide: PncpClient,
      inject: [ConfigService],
      useFactory: (config: ConfigService<Env, true>) =>
        new PncpClient(config.get('PNCP_BASE_URL')),
    },
  ],
  exports: [PncpClient],
})
export class PncpModule {}
