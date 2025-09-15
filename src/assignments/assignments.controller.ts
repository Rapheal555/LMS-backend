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
} from "@nestjs/common";
import { FileInterceptor } from "@nestjs/platform-express";
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
  ApiConsumes,
} from "@nestjs/swagger";
import { AssignmentsService } from "./assignments.service";
import { CreateAssignmentDto } from "./dto/create-assignment.dto";
import { UpdateAssignmentDto } from "./dto/update-assignment.dto";
import { JwtAuthGuard } from "../auth/guards/jwt-auth.guard";
import { RolesGuard } from "../auth/guards/roles.guard";
import { Roles } from "../auth/decorators/roles.decorator";
import { UserRole } from "../users/entities/user.entity";

@ApiTags("assignments")
@Controller("assignments")
@UseGuards(JwtAuthGuard)
@ApiBearerAuth()
export class AssignmentsController {
  constructor(private readonly assignmentsService: AssignmentsService) {}

  @Post()
  @UseGuards(RolesGuard)
  @Roles(UserRole.STUDENT)
  @ApiOperation({ summary: "Submit a new assignment" })
  @ApiResponse({
    status: 201,
    description: "Assignment submitted successfully",
  })
  @ApiResponse({
    status: 403,
    description: "Forbidden - Only students can submit assignments",
  })
  create(@Body() createAssignmentDto: CreateAssignmentDto, @Request() req) {
    return this.assignmentsService.create(createAssignmentDto, req.user.id);
  }

  @Get()
  @UseGuards(RolesGuard)
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: "Get all assignments (Admin only)" })
  @ApiResponse({ status: 200, description: "List of all assignments" })
  findAll() {
    return this.assignmentsService.findAll();
  }

  @Get("my-assignments")
  @UseGuards(RolesGuard)
  @Roles(UserRole.STUDENT)
  @ApiOperation({ summary: "Get current student assignments" })
  @ApiResponse({ status: 200, description: "List of student assignments" })
  findMyAssignments(@Request() req) {
    return this.assignmentsService.findByStudent(req.user.id);
  }

  @Get("my-course-assignments")
  @UseGuards(RolesGuard)
  @Roles(UserRole.LECTURER)
  @ApiOperation({ summary: "Get assignments for lecturer courses" })
  @ApiResponse({
    status: 200,
    description: "List of assignments for lecturer courses",
  })
  findMyCourseAssignments(@Request() req) {
    return this.assignmentsService.findByLecturer(req.user.id);
  }

  @Get("pending-grading")
  @UseGuards(RolesGuard)
  @Roles(UserRole.LECTURER, UserRole.ADMIN)
  @ApiOperation({ summary: "Get assignments pending grading" })
  @ApiResponse({
    status: 200,
    description: "List of assignments pending grading",
  })
  findPendingGrading(@Request() req) {
    const lecturerId =
      req.user.role === UserRole.LECTURER ? req.user.id : undefined;
    return this.assignmentsService.findPendingGrading(lecturerId);
  }

  @Get("stats")
  @UseGuards(RolesGuard)
  @Roles(UserRole.LECTURER, UserRole.ADMIN)
  @ApiOperation({ summary: "Get assignment statistics" })
  @ApiResponse({ status: 200, description: "Assignment statistics" })
  getStats(@Query("courseId") courseId?: string, @Request() req?) {
    const lecturerId =
      req.user.role === UserRole.LECTURER ? req.user.id : undefined;
    return this.assignmentsService.getAssignmentStats(courseId, lecturerId);
  }

  @Get("course/:courseId")
  @UseGuards(RolesGuard)
  @Roles(UserRole.LECTURER, UserRole.ADMIN)
  @ApiOperation({ summary: "Get assignments for a specific course" })
  @ApiResponse({ status: 200, description: "List of course assignments" })
  findByCourse(@Param("courseId") courseId: string) {
    return this.assignmentsService.findByCourse(courseId);
  }

  @Get(":id")
  @ApiOperation({ summary: "Get assignment by ID" })
  @ApiResponse({ status: 200, description: "Assignment details" })
  @ApiResponse({ status: 404, description: "Assignment not found" })
  findOne(@Param("id") id: string) {
    return this.assignmentsService.findOne(id);
  }

  @Patch(":id")
  @ApiOperation({ summary: "Update an assignment" })
  @ApiResponse({ status: 200, description: "Assignment updated successfully" })
  @ApiResponse({
    status: 403,
    description: "Forbidden - Insufficient permissions",
  })
  @ApiResponse({ status: 404, description: "Assignment not found" })
  update(
    @Param("id") id: string,
    @Body() updateAssignmentDto: UpdateAssignmentDto,
    @Request() req
  ) {
    return this.assignmentsService.update(
      id,
      updateAssignmentDto,
      req.user.id,
      req.user.role
    );
  }

  @Patch(":id/submission")
  @UseGuards(RolesGuard)
  @Roles(UserRole.STUDENT)
  @UseInterceptors(FileInterceptor("file"))
  @ApiConsumes("multipart/form-data")
  @ApiOperation({ summary: "Upload assignment submission file" })
  @ApiResponse({
    status: 200,
    description: "Assignment submission uploaded successfully",
  })
  @ApiResponse({
    status: 403,
    description: "Forbidden - Can only upload to own assignments",
  })
  uploadSubmission(
    @Param("id") id: string,
    @UploadedFile() file: Express.Multer.File,
    @Request() req
  ) {
    if (!file) {
      throw new BadRequestException("Assignment file is required");
    }

    const submissionUrl = `/uploads/assignments/${file.filename}`;
    return this.assignmentsService.updateSubmission(
      id,
      submissionUrl,
      file.originalname,
      req.user.id
    );
  }

  @Patch(":id/grade")
  @UseGuards(RolesGuard)
  @Roles(UserRole.LECTURER, UserRole.ADMIN)
  @ApiOperation({ summary: "Grade an assignment" })
  @ApiResponse({ status: 200, description: "Assignment graded successfully" })
  @ApiResponse({
    status: 400,
    description: "Bad request - Can only grade submitted assignments",
  })
  @ApiResponse({
    status: 403,
    description: "Forbidden - Can only grade assignments from own courses",
  })
  gradeAssignment(
    @Param("id") id: string,
    @Body("grade") grade: number,
    @Body("feedback") feedback: string,
    @Request() req
  ) {
    return this.assignmentsService.gradeAssignment(
      id,
      grade,
      feedback,
      req.user.id,
      req.user.role
    );
  }

  @Delete(":id")
  @ApiOperation({ summary: "Delete an assignment" })
  @ApiResponse({ status: 200, description: "Assignment deleted successfully" })
  @ApiResponse({
    status: 403,
    description: "Forbidden - Insufficient permissions",
  })
  @ApiResponse({ status: 404, description: "Assignment not found" })
  remove(@Param("id") id: string, @Request() req) {
    return this.assignmentsService.remove(id, req.user.id, req.user.role);
  }
}
