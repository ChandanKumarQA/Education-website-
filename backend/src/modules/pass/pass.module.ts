import { Module } from '@nestjs/common';
import { PassController } from './pass.controller';
import { PassAdminController } from './pass-admin.controller';
import { PassService } from './pass.service';

@Module({
  controllers: [PassController, PassAdminController],
  providers: [PassService],
  exports: [PassService],
})
export class PassModule {}
