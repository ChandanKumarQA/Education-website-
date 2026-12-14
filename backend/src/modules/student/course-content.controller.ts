import { Controller, Get, Param, UseGuards } from '@nestjs/common';
import { AuthGuard, AuthUser, CurrentUser } from '../../common/auth';
import { CourseAccessService } from '../../common/course-access.service';

@Controller('student/courses')
@UseGuards(AuthGuard)
export class CourseContentController {
  constructor(private access: CourseAccessService) {}

  @Get('enrolled')
  getMyCourses(@CurrentUser() user: AuthUser) {
    return this.access.getStudentCourses(user.id);
  }

  @Get(':courseId/access-status')
  async getAccessStatus(@CurrentUser() user: AuthUser, @Param('courseId') courseId: string) {
    const hasAccess = await this.access.checkCourseValidity(user.id, courseId);
    return { courseId, hasAccess };
  }

  @Get(':courseId/live-classes')
  getLiveClasses(@CurrentUser() user: AuthUser, @Param('courseId') courseId: string) {
    return this.access.getCourseLiveClasses(user.id, courseId);
  }

  @Get(':courseId/videos')
  getVideos(@CurrentUser() user: AuthUser, @Param('courseId') courseId: string) {
    return this.access.getCourseRecordedVideos(user.id, courseId);
  }
}
