import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { TenantKeywordOrmEntity } from '@licitamais/database';
import { KeywordsController } from './interface/keywords.controller';
import { KeywordsService } from './application/keywords.service';

@Module({
  imports: [TypeOrmModule.forFeature([TenantKeywordOrmEntity])],
  controllers: [KeywordsController],
  providers: [KeywordsService],
  exports: [KeywordsService],
})
export class KeywordsModule {}
