import { Module } from '@nestjs/common';
import { PublicController } from './public.controller';
import { PublicAdminController } from './public-admin.controller';

@Module({
  controllers: [PublicController, PublicAdminController],
})
export class PublicModule {}
