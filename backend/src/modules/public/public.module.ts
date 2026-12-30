import { Module } from '@nestjs/common';
import { PublicController } from './public.controller';
import { PublicAdminController } from './public-admin.controller';
import { SeoController } from './seo.controller';
import { SeoAdminController } from './seo-admin.controller';

@Module({
  controllers: [PublicController, PublicAdminController, SeoController, SeoAdminController],
})
export class PublicModule {}
