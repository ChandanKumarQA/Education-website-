import { Body, Controller, Delete, Get, Param, ParseUUIDPipe, Post, Req, UseGuards } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { IsEmail, IsOptional, IsString, Matches, MinLength } from 'class-validator';
import { AuthGuard, AuthUser, CurrentUser } from '../../common/auth';
import { AuthService, DeviceMeta } from './auth.service';

class DeviceDto implements DeviceMeta {
  @IsOptional() @IsString() deviceKey?: string;
  @IsOptional() @IsString() platform?: 'web' | 'android' | 'ios';
  @IsOptional() @IsString() deviceName?: string;
}

class RegisterDto extends DeviceDto {
  @IsEmail() email: string;
  @IsString() @MinLength(8) password: string;
  @IsString() @MinLength(2) fullName: string;
  @IsOptional() @Matches(/^\+?[0-9]{10,13}$/) mobile?: string;
  @IsOptional() @IsString() referralCode?: string;
}

class LoginDto extends DeviceDto {
  @IsEmail() email: string;
  @IsString() password: string;
}

class OtpReqDto {
  @Matches(/^\+?[0-9]{10,13}$/) mobile: string;
}

class OtpVerifyDto extends DeviceDto {
  @Matches(/^\+?[0-9]{10,13}$/) mobile: string;
  @IsString() code: string;
  @IsOptional() @IsString() fullName?: string;
}

class RefreshDto {
  @IsString() refreshToken: string;
}

class LogoutDto {
  @IsOptional() @IsString() refreshToken?: string;
}

class ForgotDto {
  @IsEmail() email: string;
}

class GoogleDto extends DeviceDto {
  @IsString() idToken: string;
}

class ResetDto {
  @IsString() token: string;
  @IsString() @MinLength(8) newPassword: string;
}

class DeleteReqDto {
  @IsOptional() @IsString() reason?: string;
}

@Controller('auth')
@Throttle({ default: { ttl: 60000, limit: 15 } })
export class AuthController {
  constructor(private s: AuthService) {}

  @Post('register')
  register(@Body() d: RegisterDto) {
    return this.s.register({
      email: d.email,
      password: d.password,
      fullName: d.fullName,
      mobile: d.mobile,
      referralCode: d.referralCode,
      device: { deviceKey: d.deviceKey, platform: d.platform, deviceName: d.deviceName },
    });
  }

  @Post('login')
  login(@Body() d: LoginDto, @Req() req: any) {
    return this.s.login(d.email, d.password, req.ip, {
      deviceKey: d.deviceKey,
      platform: d.platform,
      deviceName: d.deviceName,
    });
  }

  @Post('otp/request')
  otpReq(@Body() d: OtpReqDto) {
    return this.s.requestOtp(d.mobile);
  }

  @Post('otp/verify')
  otpVerify(@Body() d: OtpVerifyDto) {
    return this.s.verifyOtp(d.mobile, d.code, d.fullName, {
      deviceKey: d.deviceKey,
      platform: d.platform,
      deviceName: d.deviceName,
    });
  }

  @Post('refresh')
  refresh(@Body() d: RefreshDto) {
    return this.s.refresh(d.refreshToken);
  }

  @Post('logout')
  logout(@Body() d: LogoutDto) {
    return this.s.logout(d.refreshToken);
  }

  @Post('logout-all')
  @UseGuards(AuthGuard)
  logoutAll(@CurrentUser() u: AuthUser) {
    return this.s.logoutAll(u.id);
  }

  @Post('forgot-password')
  forgot(@Body() d: ForgotDto) {
    return this.s.forgotPassword(d.email);
  }

  @Post('reset-password')
  reset(@Body() d: ResetDto) {
    return this.s.resetPassword(d.token, d.newPassword);
  }

  @Get('providers')
  providers() {
    return this.s.getProviders();
  }

  @Post('oauth/google')
  google(@Body() d: GoogleDto) {
    return this.s.verifyGoogleLogin(d?.idToken, {
      deviceKey: d?.deviceKey,
      platform: d?.platform,
      deviceName: d?.deviceName,
    });
  }

  @Post('oauth/apple')
  apple() {
    return this.s.oauthNotConfigured('apple');
  }

  @Get('devices')
  @UseGuards(AuthGuard)
  devices(@CurrentUser() u: AuthUser) {
    return this.s.listDevices(u.id);
  }

  @Delete('devices/:id')
  @UseGuards(AuthGuard)
  revokeDevice(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() u: AuthUser) {
    return this.s.revokeDevice(u.id, id);
  }

  @Post('delete-account')
  @UseGuards(AuthGuard)
  requestDelete(@CurrentUser() u: AuthUser, @Body() d: DeleteReqDto) {
    return this.s.requestAccountDeletion(u.id, d.reason);
  }

  @Post('cancel-delete')
  @UseGuards(AuthGuard)
  cancelDelete(@CurrentUser() u: AuthUser) {
    return this.s.cancelAccountDeletion(u.id);
  }
}
