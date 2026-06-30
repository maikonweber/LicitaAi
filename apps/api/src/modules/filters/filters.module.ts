import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { FilterOrmEntity } from '@licitamais/database';
import { FiltersController } from './interface/filters.controller';
import { FiltersService } from './application/filters.service';

@Module({
  imports: [TypeOrmModule.forFeature([FilterOrmEntity])],
  controllers: [FiltersController],
  providers: [FiltersService],
})
export class FiltersModule {}
