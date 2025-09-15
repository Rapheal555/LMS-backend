import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  Delete,
  UseGuards,
  Request,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiBearerAuth } from '@nestjs/swagger';
import { EnrollmentsService } from './enrollments.service';
import { CreateEnrollmentDto } from './dto/create-enrollment.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { UserRole } from '../users/entities/user.entity';

@ApiTags('enrollments')
@Controller('enrollments')
@UseGuards(JwtAuthGuard)
@ApiBearerAuth()
export class EnrollmentsController {
  constructor(private readonly enrollmentsService: EnrollmentsService) {}

  @Post()
  @UseGuards(RolesGuard)
  @Roles(UserRole.STUDENT)
  @ApiOperation({ summary: 'Enroll in a course' })
  @ApiResponse({ status: 201, description: 'Enrollment created successfully' })
  @ApiResponse({ status: 400, description: 'Bad request - Already enrolled or course at capacity' })
  @ApiResponse({ status: 403, description: 'Forbidden - Only students can enroll' })
  create(@Body() createEnrollmentDto: CreateEnrollmentDto, @Request() req) {
    return this.enrollmentsService.create(createEnrollmentDto, req.user.id);
  }

  @Get()
  @UseGuards(RolesGuard)
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Get all enrollments (Admin only)' })
  @ApiResponse({ status: 200, description: 'List of all enrollments' })
  findAll() {
    return this.enrollmentsService.findAll();
  }

  @Get('my-enrollments')
  @UseGuards(RolesGuard)
  @Roles(UserRole.STUDENT)
  @ApiOperation({ summary: 'Get current student enrollments' })
  @ApiResponse({ status: 200, description: 'List of student enrollments' })
  findMyEnrollments(@Request() req) {
    return this.enrollmentsService.findByStudent(req.user.id);
  }

  @Get('my-course-enrollments')
  @UseGuards(RolesGuard)
  @Roles(UserRole.LECTURER)
  @ApiOperation({ summary: 'Get enrollments for lecturer courses' })
  @ApiResponse({ status: 200, description: 'List of enrollments for lecturer courses' })
  findMyCourseEnrollments(@Request() req) {
    return this.enrollmentsService.findByLecturer(req.user.id);
  }

  @Get('pending')
  @UseGuards(RolesGuard)
  @Roles(UserRole.LECTURER, UserRole.ADMIN)
  @ApiOperation({ summary: 'Get pending enrollments' })
  @ApiResponse({ status: 200, description: 'List of pending enrollments' })
  findPending() {
    return this.enrollmentsService.findPending();
  }

  @Get('course/:courseId')
  @UseGuards(RolesGuard)
  @Roles(UserRole.LECTURER, UserRole.ADMIN)
  @ApiOperation({ summary: 'Get enrollments for a specific course' })
  @ApiResponse({ status: 200, description: 'List of course enrollments' })
  findByCourse(@Param('courseId') courseId: string) {
    return this.enrollmentsService.findByCourse(courseId);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get enrollment by ID' })
  @ApiResponse({ status: 200, description: 'Enrollment details' })
  @ApiResponse({ status: 404, description: 'Enrollment not found' })
  findOne(@Param('id') id: string) {
    return this.enrollmentsService.findOne(id);
  }

  @Patch(':id/approve')
  @UseGuards(RolesGuard)
  @Roles(UserRole.LECTURER, UserRole.ADMIN)
  @ApiOperation({ summary: 'Approve an enrollment' })
  @ApiResponse({ status: 200, description: 'Enrollment approved successfully' })
  @ApiResponse({ status: 400, description: 'Bad request - Only pending enrollments can be approved' })
  @ApiResponse({ status: 403, description: 'Forbidden - Can only approve enrollments for own courses' })
  approve(@Param('id') id: string, @Request() req) {
    return this.enrollmentsService.approve(id, req.user.id, req.user.role);
  }

  @Patch(':id/reject')
  @UseGuards(RolesGuard)
  @Roles(UserRole.LECTURER, UserRole.ADMIN)
  @ApiOperation({ summary: 'Reject an enrollment' })
  @ApiResponse({ status: 200, description: 'Enrollment rejected successfully' })
  @ApiResponse({ status: 400, description: 'Bad request - Only pending enrollments can be rejected' })
  @ApiResponse({ status: 403, description: 'Forbidden - Can only reject enrollments for own courses' })
  reject(
    @Param('id') id: string,
    @Body('rejectionReason') rejectionReason: string,
    @Request() req,
  ) {
    return this.enrollmentsService.reject(id, rejectionReason, req.user.id, req.user.role);
  }

  @Patch(':id/grade')
  @UseGuards(RolesGuard)
  @Roles(UserRole.LECTURER, UserRole.ADMIN)
  @ApiOperation({ summary: 'Update student final grade' })
  @ApiResponse({ status: 200, description: 'Grade updated successfully' })
  @ApiResponse({ status: 400, description: 'Bad request - Can only grade approved enrollments' })
  @ApiResponse({ status: 403, description: 'Forbidden - Can only grade students in own courses' })
  updateGrade(
    @Param('id') id: string,
    @Body('finalGrade') finalGrade: number,
    @Request() req,
  ) {
    return this.enrollmentsService.updateGrade(id, finalGrade, req.user.id, req.user.role);
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Remove/withdraw enrollment' })
  @ApiResponse({ status: 200, description: 'Enrollment removed successfully' })
  @ApiResponse({ status: 403, description: 'Forbidden - Insufficient permissions' })
  @ApiResponse({ status: 404, description: 'Enrollment not found' })
  remove(@Param('id') id: string, @Request() req) {
    return this.enrollmentsService.remove(id, req.user.id, req.user.role);
  }
}