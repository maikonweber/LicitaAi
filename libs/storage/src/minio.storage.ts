import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  S3Client,
  PutObjectCommand,
  GetObjectCommand,
  HeadBucketCommand,
  CreateBucketCommand,
  DeleteObjectCommand,
} from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { Readable } from 'stream';

@Injectable()
export class MinioStorageService {
  private readonly logger = new Logger(MinioStorageService.name);
  private readonly client: S3Client;
  private readonly bucket: string;
  private readonly signedTtlSec: number;
  private readonly gcsMode: boolean;
  private bucketReady = false;

  constructor(config: ConfigService) {
    const gcpKey = config.get<string>('GCP_SERVICE_ACCOUNT_ACCESS_KEY')?.trim();
    const gcpSecret = config.get<string>('GCP_SERVICE_ACCOUNT_SECRET')?.trim();
    const gcpBucket = config.get<string>('GCP_BUCKET_NAME')?.trim();
    this.gcsMode = Boolean(gcpKey && gcpSecret && gcpBucket);
    this.signedTtlSec = config.get<number>('GCP_SIGNED_URL_TTL_SEC') ?? 604800;

    if (this.gcsMode) {
      const endpoint =
        config.get<string>('GCP_STORAGE_BASE_URL') ?? 'https://storage.googleapis.com';
      this.bucket = gcpBucket!;
      this.client = new S3Client({
        region: 'auto',
        endpoint,
        credentials: {
          accessKeyId: gcpKey!,
          secretAccessKey: gcpSecret!,
        },
        forcePathStyle: true,
        requestChecksumCalculation: 'WHEN_REQUIRED',
        responseChecksumValidation: 'WHEN_REQUIRED',
      });
      this.logger.log(`Storage: GCS HMAC bucket=${this.bucket}`);
    } else {
      const endpoint = config.get<string>('S3_ENDPOINT') ?? 'http://localhost:9000';
      this.bucket = config.get<string>('S3_BUCKET') ?? 'licitamais';
      this.client = new S3Client({
        endpoint,
        region: config.get<string>('S3_REGION') ?? 'us-east-1',
        credentials: {
          accessKeyId: config.get<string>('S3_ACCESS_KEY') ?? 'minio',
          secretAccessKey: config.get<string>('S3_SECRET_KEY') ?? 'minio12345',
        },
        forcePathStyle: true,
      });
      this.logger.log(`Storage: S3/MinIO endpoint=${endpoint} bucket=${this.bucket}`);
    }
  }

  isGcs(): boolean {
    return this.gcsMode;
  }

  async ensureBucket(): Promise<void> {
    if (this.bucketReady || this.gcsMode) {
      this.bucketReady = true;
      return;
    }
    try {
      await this.client.send(new HeadBucketCommand({ Bucket: this.bucket }));
    } catch {
      await this.client.send(new CreateBucketCommand({ Bucket: this.bucket }));
      this.logger.log(`Bucket ${this.bucket} criado`);
    }
    this.bucketReady = true;
  }

  async upload(key: string, body: Buffer, contentType: string): Promise<string> {
    await this.ensureBucket();
    await this.client.send(
      new PutObjectCommand({
        Bucket: this.bucket,
        Key: key,
        Body: body,
        ContentType: contentType,
      }),
    );
    return key;
  }

  async download(key: string): Promise<Buffer> {
    const res = await this.client.send(
      new GetObjectCommand({
        Bucket: this.bucket,
        Key: key,
      }),
    );
    return this.streamToBuffer(res.Body as Readable);
  }

  async getSignedDownloadUrl(key: string, expiresInSec?: number): Promise<string> {
    const command = new GetObjectCommand({ Bucket: this.bucket, Key: key });
    return getSignedUrl(this.client, command, {
      expiresIn: expiresInSec ?? this.signedTtlSec,
    });
  }

  async deleteObject(key: string): Promise<void> {
    await this.client.send(
      new DeleteObjectCommand({ Bucket: this.bucket, Key: key }),
    );
  }

  tenantKey(tenantId: string, filename: string): string {
    return `tenants/${tenantId}/documents/${filename}`;
  }

  private streamToBuffer(stream: Readable): Promise<Buffer> {
    return new Promise((resolve, reject) => {
      const chunks: Buffer[] = [];
      stream.on('data', (c) => chunks.push(Buffer.from(c)));
      stream.on('end', () => resolve(Buffer.concat(chunks)));
      stream.on('error', reject);
    });
  }
}
