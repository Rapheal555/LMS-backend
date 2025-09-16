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
  Query,
  UseInterceptors,
  UploadedFile,
  BadRequestException,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiTags, ApiOperation, ApiResponse, ApiBearerAuth, ApiConsumes } from '@nestjs/swagger';
import { CoursesService } from './courses.service';
import { CreateCourseDto } from './dto/create-course.dto';
import { UpdateCourseDto } from './dto/update-course.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { UserRole } from '../users/entities/user.entity';
import { CourseStatus } from './entities/course.entity';

@ApiTags('courses')
@Controller('courses')
@UseGuards(JwtAuthGuard)
@ApiBearerAuth()
export class CoursesController {
  constructor(private readonly coursesService: CoursesService) {}

  @Post()
  @UseGuards(RolesGuard)
  @Roles(UserRole.LECTURER, UserRole.ADMIN)
  @ApiOperation({ summary: 'Create a new course' })
  @ApiResponse({ status: 201, description: 'Course created successfully' })
  @ApiResponse({ status: 403, description: 'Forbidden - Only lecturers and admins can create courses' })
  create(@Body() createCourseDto: CreateCourseDto, @Request() req) {
    return this.coursesService.create(createCourseDto, req.user.id);
  }

  @Get()
  @ApiOperation({ summary: 'Get all courses' })
  @ApiResponse({ status: 200, description: 'List of all courses' })
  findAll() {
    return this.coursesService.findAll();
  }

  @Get('active')
  @ApiOperation({ summary: 'Get all active courses' })
  @ApiResponse({ status: 200, description: 'List of active courses' })
  findActive() {
    return this.coursesService.findActive();
  }

  @Get('my-courses')
  @UseGuards(RolesGuard)
  @Roles(UserRole.LECTURER)
  @ApiOperation({ summary: 'Get courses taught by the current lecturer' })
  @ApiResponse({ status: 200, description: 'List of courses taught by the lecturer' })
  findMyCourses(@Request() req) {
    return this.coursesService.findByLecturer(req.user.id);
  }

  @Get('search')
  @ApiOperation({ summary: 'Search courses by title, description, or lecturer name' })
  @ApiResponse({ status: 200, description: 'List of matching courses' })
  searchCourses(@Query('q') query: string) {
    if (!query) {
      throw new BadRequestException('Search query is required');
    }
    return this.coursesService.searchCourses(query);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get a course by ID' })
  @ApiResponse({ status: 200, description: 'Course details' })
  @ApiResponse({ status: 404, description: 'Course not found' })
  findOne(@Param('id') id: string) {
    return this.coursesService.findOne(id);
  }

  @Patch(':id')
  @UseGuards(RolesGuard)
  @Roles(UserRole.LECTURER, UserRole.ADMIN)
  @ApiOperation({ summary: 'Update a course' })
  @ApiResponse({ status: 200, description: 'Course updated successfully' })
  @ApiResponse({ status: 403, description: 'Forbidden - Can only update own courses' })
  @ApiResponse({ status: 404, description: 'Course not found' })
  update(
    @Param('id') id: string,
    @Body() updateCourseDto: UpdateCourseDto,
    @Request() req,
  ) {
    return this.coursesService.update(id, updateCourseDto, req.user.id, req.user.role);
  }

  @Patch(':id/syllabus')
  @UseGuards(RolesGuard)
  @Roles(UserRole.LECTURER, UserRole.ADMIN)
  @UseInterceptors(FileInterceptor('syllabus'))
  @ApiConsumes('multipart/form-data')
  @ApiOperation({ summary: 'Upload course syllabus' })
  @ApiResponse({ status: 200, description: 'Syllabus uploaded successfully' })
  @ApiResponse({ status: 403, description: 'Forbidden - Can only upload syllabus for own courses' })
  uploadSyllabus(
    @Param('id') id: string,
    @UploadedFile() file: Express.Multer.File,
    @Request() req,
  ) {
    if (!file) {
      throw new BadRequestException('Syllabus file is required');
    }

    const syllabusUrl = `/uploads/syllabi/${file.filename}`;
    return this.coursesService.updateSyllabus(
      id,
      syllabusUrl,
      file.originalname,
      req.user.id,
      req.user.role,
    );
  }

  @Patch(':id/status')
  @UseGuards(RolesGuard)
  @Roles(UserRole.LECTURER, UserRole.ADMIN)
  @ApiOperation({ summary: 'Update course status' })
  @ApiResponse({ status: 200, description: 'Course status updated successfully' })
  @ApiResponse({ status: 403, description: 'Forbidden - Can only update status for own courses' })
  updateStatus(
    @Param('id') id: string,
    @Body('status') status: CourseStatus,
    @Request() req,
  ) {
    return this.coursesService.updateStatus(id, status, req.user.id, req.user.role);
  }

  @Patch(':id/activate')
  @UseGuards(RolesGuard)
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Activate a course (Admin only)' })
  @ApiResponse({ status: 200, description: 'Course activated successfully' })
  @ApiResponse({ status: 403, description: 'Forbidden - Only admins can activate courses' })
  activateCourse(@Param('id') id: string) {
    return this.coursesService.activateCourse(id);
  }

  @Delete(':id')
  @UseGuards(RolesGuard)
  @Roles(UserRole.LECTURER, UserRole.ADMIN)
  @ApiOperation({ summary: 'Delete a course' })
  @ApiResponse({ status: 200, description: 'Course deleted successfully' })
  @ApiResponse({ status: 403, description: 'Forbidden - Can only delete own courses' })
  @ApiResponse({ status: 404, description: 'Course not found' })
  remove(@Param('id') id: string, @Request() req) {
    return this.coursesService.remove(id, req.user.id, req.user.role);
  }
}