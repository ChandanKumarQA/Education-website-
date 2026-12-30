import { Module } from '@nestjs/common';
import { EngineeringController } from './engineering.controller';
import { EngineeringAdminController } from './engineering-admin.controller';

@Module({
  controllers: [EngineeringController, EngineeringAdminController],
})
export class EngineeringModule {}
