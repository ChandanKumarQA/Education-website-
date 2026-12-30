import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { DbModule } from './database/db.module';
import { AuthModule } from './modules/auth/auth.module';
import { CoursesModule } from './modules/courses/courses.module';
import { PaymentsModule } from './modules/payments/payments.module';
import { AdminModule } from './modules/admin/admin.module';
import { PlatformModule } from './modules/platform/platform.module';
import { TestsModule } from './modules/tests/tests.module';
import { PassModule } from './modules/pass/pass.module';
import { CatalogueModule } from './modules/catalogue/catalogue.module';
import { EngagementModule } from './modules/engagement/engagement.module';
import { CmsModule } from './modules/cms/cms.module';
import { EngineeringModule } from './modules/engineering/engineering.module';
import { ExamSelectionModule } from './modules/exam-selection/exam-selection.module';
import { PublicModule } from './modules/public/public.module';
import { PracticeModule } from './modules/practice/practice.module';
import { EcosystemModule } from './modules/ecosystem/ecosystem.module';

@Module({
  imports: [
    ThrottlerModule.forRoot([{ ttl: 60000, limit: 180 }]),
    DbModule,
    AuthModule,
    CoursesModule,
    PaymentsModule,
    PassModule,
    CatalogueModule,
    EngagementModule,
    CmsModule,
    EngineeringModule,
    ExamSelectionModule,
    PublicModule,
    PracticeModule,
    EcosystemModule,
    TestsModule,
    AdminModule,
    PlatformModule,
  ],
  providers: [{ provide: APP_GUARD, useClass: ThrottlerGuard }],
})
export class AppModule {}
