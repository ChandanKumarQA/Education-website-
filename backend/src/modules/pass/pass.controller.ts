import {
  Body,
  Controller,
  Get,
  Headers,
  Param,
  ParseUUIDPipe,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import { IsBoolean, IsOptional, IsString, IsUUID, MinLength } from 'class-validator';
import { AuthGuard, AuthUser, CurrentUser } from '../../common/auth';
import { PassService } from './pass.service';

class ValidateCouponDto {
  @IsString() code: string;
  @IsUUID() planVersionId: string;
  @IsOptional() @IsString() channel?: string;
}

class CreatePassOrderDto {
  @IsUUID() planVersionId: string;
  @IsOptional() @IsString() couponCode?: string;
  @IsOptional() @IsBoolean() applyWallet?: boolean;
  @IsOptional() @IsString() idempotencyKey?: string;
  @IsOptional() @IsString() channel?: string;
}

class VerifyRazorpayDto {
  @IsUUID() orderId: string;
  @IsString() razorpayOrderId: string;
  @IsString() razorpayPaymentId: string;
  @IsString() razorpaySignature: string;
}

class RefundRequestDto {
  @IsUUID() orderId: string;
  @IsString() @MinLength(5) reason: string;
}

class ActivationCodeDto {
  @IsString() @MinLength(6) code: string;
}

@Controller()
export class PassController {
  constructor(private pass: PassService) {}

  @Get('pass/plans')
  plans() {
    return this.pass.listPlans();
  }

  @Get('pass/me')
  @UseGuards(AuthGuard)
  myStatus(@CurrentUser() u: AuthUser) {
    return this.pass.getMyStatus(u.id);
  }

  @Post('pass/coupons/validate')
  @UseGuards(AuthGuard)
  validateCoupon(@CurrentUser() u: AuthUser, @Body() d: ValidateCouponDto) {
    return this.pass.validateCouponForPlan(u.id, d.code, d.planVersionId, d.channel || 'web');
  }

  @Post('pass/orders')
  @UseGuards(AuthGuard)
  createOrder(@CurrentUser() u: AuthUser, @Body() d: CreatePassOrderDto) {
    return this.pass.createOrder(u.id, d);
  }

  @Post('pass/payments/verify')
  @UseGuards(AuthGuard)
  verifyPayment(@CurrentUser() u: AuthUser, @Body() d: VerifyRazorpayDto) {
    return this.pass.verifyRazorpayCheckout(u.id, d);
  }

  @Post('pass/webhooks/razorpay')
  webhook(
    @Req() req: any,
    @Headers('x-razorpay-signature') sig: string,
    @Headers('x-razorpay-event-id') eventId: string,
    @Body() body: any,
  ) {
    const raw = req.rawBody ? req.rawBody.toString('utf8') : JSON.stringify(body);
    return this.pass.handleRazorpayWebhook(raw, sig || '', eventId || `evt_${Date.now()}`, body);
  }

  @Post('pass/store/apple/verify')
  @UseGuards(AuthGuard)
  verifyApple() {
    return this.pass.verifyStoreReceipt('apple');
  }

  @Post('pass/store/google/verify')
  @UseGuards(AuthGuard)
  verifyGoogle() {
    return this.pass.verifyStoreReceipt('google');
  }

  @Get('pass/transactions')
  @UseGuards(AuthGuard)
  transactions(@CurrentUser() u: AuthUser) {
    return this.pass.transactions(u.id);
  }

  @Get('pass/invoices/:id')
  @UseGuards(AuthGuard)
  invoice(@CurrentUser() u: AuthUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.pass.getInvoice(u.id, u.role, id);
  }

  @Post('pass/subscriptions/cancel')
  @UseGuards(AuthGuard)
  cancel(@CurrentUser() u: AuthUser) {
    return this.pass.cancelAutoRenew(u.id);
  }

  @Post('pass/refunds/request')
  @UseGuards(AuthGuard)
  refundReq(@CurrentUser() u: AuthUser, @Body() d: RefundRequestDto) {
    return this.pass.requestRefund(u.id, d.orderId, d.reason);
  }

  @Post('activate/preview')
  @UseGuards(AuthGuard)
  previewCode(@CurrentUser() u: AuthUser, @Body() d: ActivationCodeDto) {
    return this.pass.previewActivationCode(u.id, d.code);
  }

  @Post('activate/redeem')
  @UseGuards(AuthGuard)
  redeemCode(@CurrentUser() u: AuthUser, @Body() d: ActivationCodeDto) {
    return this.pass.redeemActivationCode(u.id, d.code);
  }

  @Get('activate/history')
  @UseGuards(AuthGuard)
  activationHistory(@CurrentUser() u: AuthUser) {
    return this.pass.activationHistory(u.id);
  }
}
