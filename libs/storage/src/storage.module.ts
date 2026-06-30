import { Global, Module } from '@nestjs/common';
import { MinioStorageService } from './minio.storage';

@Global()
@Module({
  providers: [MinioStorageService],
  exports: [MinioStorageService],
})
export class StorageModule {}
