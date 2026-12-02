import { Module, Global } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { StorageService } from './storage.service';

@Global()
@Module({
  providers: [
    {
      provide: StorageService,
      useFactory: (configService: ConfigService) => {
        const endpoint = configService.get<string>('STORAGE_ENDPOINT');
        const bucket = configService.get<string>('STORAGE_BUCKET');
        const accessKey = configService.get<string>('STORAGE_ACCESS_KEY');
        const secretKey = configService.get<string>('STORAGE_SECRET_KEY');

        if (!endpoint || !bucket || !accessKey || !secretKey) {
          throw new Error(
            'S3-compatible storage configuration is incomplete. Set STORAGE_ENDPOINT, STORAGE_BUCKET, STORAGE_ACCESS_KEY and STORAGE_SECRET_KEY.',
          );
        }

        return new StorageService({
          endpoint,
          region: configService.get<string>('STORAGE_REGION', 'us-east-1'),
          bucket,
          accessKey,
          secretKey,
          pathStyle: configService.get<boolean>('STORAGE_PATH_STYLE', true),
          signedUrlExpirationSeconds: configService.get<number>(
            'STORAGE_SIGNED_URL_EXPIRATION_SECONDS',
            900,
          ),
          service: configService.get<string>('STORAGE_SERVICE', 's3'),
        });
      },
      inject: [ConfigService],
    },
  ],
  exports: [StorageService],
})
export class StorageModule {}
