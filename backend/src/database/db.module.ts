import { Global, Module } from '@nestjs/common';
import { DbService } from './db.service';
import { CacheService } from '../common/cache.service';
import { RbacService } from '../common/rbac.service';
import { EntitlementService } from '../common/entitlement.service';

@Global()
@Module({
  providers: [DbService, CacheService, RbacService, EntitlementService],
  exports: [DbService, CacheService, RbacService, EntitlementService],
})
export class DbModule {}
