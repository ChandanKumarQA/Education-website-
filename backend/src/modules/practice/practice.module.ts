import { Module } from '@nestjs/common';
import { PracticeController } from './practice.controller';
import { PracticeAdminController } from './practice-admin.controller';

@Module({
  controllers: [PracticeController, PracticeAdminController],
})
export class PracticeModule {}
