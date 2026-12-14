import { Body, Controller, Post } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { IsEmail, IsOptional, IsString, Matches, MinLength } from 'class-validator';
import { AuthService } from './auth.service';

class RegisterDto {
  @IsEmail() email: string;
  @IsString() @MinLength(8) password: string;
  @IsString() @MinLength(2) fullName: string;
  @IsOptional() @Matches(/^\+?[0-9]{10,13}$/) mobile?: string;
}
class LoginDto { @IsEmail() email: string; @IsString() password: string; }
class OtpReqDto { @Matches(/^\+?[0-9]{10,13}$/) mobile: string; }
class OtpVerifyDto { @Matches(/^\+?[0-9]{10,13}$/) mobile: string; @IsString() code: string; @IsOptional() @IsString() fullName?: string; }
class RefreshDto { @IsString() refreshToken: string; }

@Controller('auth')
@Throttle({ default: { ttl: 60000, limit: 10 } })
export class AuthController {
  constructor(private s: AuthService) {}
  @Post('register') register(@Body() d: RegisterDto) { return this.s.register(d); }
  @Post('login') login(@Body() d: LoginDto) { return this.s.login(d.email, d.password); }
  @Post('otp/request') otpReq(@Body() d: OtpReqDto) { return this.s.requestOtp(d.mobile); }
  @Post('otp/verify') otpVerify(@Body() d: OtpVerifyDto) { return this.s.verifyOtp(d.mobile, d.code, d.fullName); }
  @Post('refresh') refresh(@Body() d: RefreshDto) { return this.s.refresh(d.refreshToken); }
}
