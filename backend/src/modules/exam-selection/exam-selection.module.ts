import { Module } from '@nestjs/common';
import { ExamSelectionController } from './exam-selection.controller';
import { ExamSelectionAdminController } from './exam-selection-admin.controller';

@Module({
  controllers: [ExamSelectionController, ExamSelectionAdminController],
})
export class ExamSelectionModule {}
