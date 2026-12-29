import { Module } from '@nestjs/common';
import { AdminController } from './admin.controller';
import { AdminFinanceController } from './admin-finance.controller';
import { AdminAccessController } from './admin-access.controller';
import { AdminPreparenaController } from './admin-preparena.controller';
import { TeacherController } from '../teacher/teacher.controller';
import { StudentController } from '../student/student.controller';
import { CourseContentController } from '../student/course-content.controller';
import { LiveClassroomController } from '../live/live-classroom.controller';
import { TestSeriesMarketplaceController } from '../tests/test-series-marketplace.controller';
import { CourseAccessService } from '../../common/course-access.service';

@Module({
  controllers: [
    AdminController,
    AdminFinanceController,
    AdminAccessController,
    AdminPreparenaController,
    TeacherController,
    StudentController,
    CourseContentController,
    LiveClassroomController,
    TestSeriesMarketplaceController,
  ],
  providers: [CourseAccessService],
})
export class AdminModule {}
