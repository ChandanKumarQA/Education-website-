import { Module } from '@nestjs/common';
import { CmsAdminController } from './cms-admin.controller';
import { StudentVideoController } from './student-video.controller';
import { VideoStorageService } from './video-storage.service';

@Module({
  controllers: [CmsAdminController, StudentVideoController],
  providers: [VideoStorageService],
  exports: [VideoStorageService],
})
export class CmsModule {}
