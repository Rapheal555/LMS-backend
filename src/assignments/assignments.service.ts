import { Injectable, NotFoundException, BadRequestException, ForbiddenException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Assignment, AssignmentType, AssignmentStatus } from './entities/assignment.entity';
import { Course } from '../courses/entities/course.entity';
import { User, UserRole } from '../users/entities/user.entity';
import { EnrollmentStatus } from '../enrollments/entities/enrollment.entity';
import { CreateAssignmentDto } from './dto/create-assignment.dto';
import { UpdateAssignmentDto } from './dto/update-assignment.dto';

@Injectable()
export class AssignmentsService {
  constructor(
    @InjectRepository(Assignment)
    private assignmentsRepository: Repository<Assignment>,
    @InjectRepository(Course)
    private coursesRepository: Repository<Course>,
    @InjectRepository(User)
    private usersRepository: Repository<User>,
  ) {}

  async create(createAssignmentDto: CreateAssignmentDto, studentId: string): Promise<Assignment> {
    const { courseId } = createAssignmentDto;

    // Check if course exists
    const course = await this.coursesRepository.findOne({
      where: { id: courseId },
    });

    if (!course) {
      throw new NotFoundException(`Course with ID ${courseId} not found`);
    }

    // Check if student exists and is enrolled in the course
    const student = await this.usersRepository.findOne({
      where: { id: studentId, role: UserRole.STUDENT },
      relations: ['enrollments'],
    });

    if (!student) {
      throw new NotFoundException('Student not found');
    }

    const isEnrolled = student.enrollments.some(
      enrollment => enrollment.courseId === courseId && enrollment.status === EnrollmentStatus.APPROVED
    );

    if (!isEnrolled) {
      throw new ForbiddenException('You must be enrolled in this course to submit assignments');
    }

    const assignment = this.assignmentsRepository.create({
      ...createAssignmentDto,
      studentId,
      courseId,
      status: AssignmentStatus.SUBMITTED,
    });

    return this.assignmentsRepository.save(assignment);
  }

  async findAll(): Promise<Assignment[]> {
    return this.assignmentsRepository.find({
      relations: ['student', 'course', 'course.lecturer'],
      select: {
        student: {
          id: true,
          firstName: true,
          lastName: true,
          email: true,
        },
        course: {
          id: true,
          title: true,
          courseCode: true,
          lecturer: {
            id: true,
            firstName: true,
            lastName: true,
          },
        },
      },
    });
  }

  async findByStudent(studentId: string): Promise<Assignment[]> {
    return this.assignmentsRepository.find({
      where: { studentId },
      relations: ['course', 'course.lecturer'],
      select: {
        course: {
          id: true,
          title: true,
          courseCode: true,
          lecturer: {
            id: true,
            firstName: true,
            lastName: true,
          },
        },
      },
    });
  }

  async findByCourse(courseId: string): Promise<Assignment[]> {
    return this.assignmentsRepository.find({
      where: { courseId },
      relations: ['student'],
      select: {
        student: {
          id: true,
          firstName: true,
          lastName: true,
          email: true,
        },
      },
    });
  }

  async findByLecturer(lecturerId: string): Promise<Assignment[]> {
    return this.assignmentsRepository.find({
      relations: ['student', 'course'],
      where: {
        course: {
          lecturerId,
        },
      },
      select: {
        student: {
          id: true,
          firstName: true,
          lastName: true,
          email: true,
        },
        course: {
          id: true,
          title: true,
          courseCode: true,
        },
      },
    });
  }

  async findPendingGrading(lecturerId?: string): Promise<Assignment[]> {
    const queryBuilder = this.assignmentsRepository
      .createQueryBuilder('assignment')
      .leftJoinAndSelect('assignment.student', 'student')
      .leftJoinAndSelect('assignment.course', 'course')
      .where('assignment.status = :status', { status: AssignmentStatus.SUBMITTED })
      .select([
        'assignment',
        'student.id',
        'student.firstName',
        'student.lastName',
        'student.email',
        'course.id',
        'course.title',
        'course.courseCode',
      ]);

    if (lecturerId) {
      queryBuilder.andWhere('course.lecturerId = :lecturerId', { lecturerId });
    }

    return queryBuilder.getMany();
  }

  async findOne(id: string): Promise<Assignment> {
    const assignment = await this.assignmentsRepository.findOne({
      where: { id },
      relations: ['student', 'course', 'course.lecturer'],
      select: {
        student: {
          id: true,
          firstName: true,
          lastName: true,
          email: true,
        },
        course: {
          id: true,
          title: true,
          courseCode: true,
          lecturer: {
            id: true,
            firstName: true,
            lastName: true,
          },
        },
      },
    });

    if (!assignment) {
      throw new NotFoundException(`Assignment with ID ${id} not found`);
    }

    return assignment;
  }

  async update(
    id: string,
    updateAssignmentDto: UpdateAssignmentDto,
    userId: string,
    userRole: UserRole,
  ): Promise<Assignment> {
    const assignment = await this.findOne(id);

    // Students can only update their own assignments if not graded
    if (userRole === UserRole.STUDENT) {
      if (assignment.studentId !== userId) {
        throw new ForbiddenException('You can only update your own assignments');
      }
      if (assignment.status === AssignmentStatus.GRADED) {
        throw new BadRequestException('Cannot update graded assignments');
      }
    }

    // Lecturers can only update assignments from their courses
    if (userRole === UserRole.LECTURER && assignment.course.lecturerId !== userId) {
      throw new ForbiddenException('You can only update assignments from your courses');
    }

    Object.assign(assignment, updateAssignmentDto);
    return this.assignmentsRepository.save(assignment);
  }

  async updateSubmission(
    id: string,
    submissionUrl: string,
    submissionFileName: string,
    userId: string,
  ): Promise<Assignment> {
    const assignment = await this.findOne(id);

    if (assignment.studentId !== userId) {
      throw new ForbiddenException('You can only update your own assignments');
    }

    if (assignment.status === AssignmentStatus.GRADED) {
      throw new BadRequestException('Cannot update graded assignments');
    }

    assignment.submissionUrl = submissionUrl;
    assignment.submissionFileName = submissionFileName;
    assignment.submittedAt = new Date();
    assignment.status = AssignmentStatus.SUBMITTED;

    return this.assignmentsRepository.save(assignment);
  }

  async gradeAssignment(
    id: string,
    grade: number,
    feedback: string,
    userId: string,
    userRole: UserRole,
  ): Promise<Assignment> {
    const assignment = await this.findOne(id);

    if (assignment.status !== AssignmentStatus.SUBMITTED) {
      throw new BadRequestException('Can only grade submitted assignments');
    }

    // Check permissions
    if (userRole !== UserRole.ADMIN && assignment.course.lecturerId !== userId) {
      throw new ForbiddenException('You can only grade assignments from your courses');
    }

    if (grade < 0 || grade > 100) {
      throw new BadRequestException('Grade must be between 0 and 100');
    }

    assignment.grade = grade;
    assignment.feedback = feedback;
    assignment.status = AssignmentStatus.GRADED;
    assignment.gradedAt = new Date();

    return this.assignmentsRepository.save(assignment);
  }

  async remove(id: string, userId: string, userRole: UserRole): Promise<void> {
    const assignment = await this.findOne(id);

    // Students can only delete their own ungraded assignments
    if (userRole === UserRole.STUDENT) {
      if (assignment.studentId !== userId) {
        throw new ForbiddenException('You can only delete your own assignments');
      }
      if (assignment.status === AssignmentStatus.GRADED) {
        throw new BadRequestException('Cannot delete graded assignments');
      }
    }

    // Lecturers can delete assignments from their courses
    if (userRole === UserRole.LECTURER && assignment.course.lecturerId !== userId) {
      throw new ForbiddenException('You can only delete assignments from your courses');
    }

    await this.assignmentsRepository.remove(assignment);
  }

  async getAssignmentStats(courseId?: string, lecturerId?: string) {
    const queryBuilder = this.assignmentsRepository.createQueryBuilder('assignment');

    if (courseId) {
      queryBuilder.where('assignment.courseId = :courseId', { courseId });
    }

    if (lecturerId) {
      queryBuilder
        .leftJoin('assignment.course', 'course')
        .andWhere('course.lecturerId = :lecturerId', { lecturerId });
    }

    const [total, submitted, graded] = await Promise.all([
      queryBuilder.getCount(),
      queryBuilder.clone().andWhere('assignment.status = :status', { status: AssignmentStatus.SUBMITTED }).getCount(),
      queryBuilder.clone().andWhere('assignment.status = :status', { status: AssignmentStatus.GRADED }).getCount(),
    ]);

    const averageGrade = await queryBuilder
      .clone()
      .andWhere('assignment.grade IS NOT NULL')
      .select('AVG(assignment.grade)', 'avg')
      .getRawOne();

    return {
      total,
      submitted,
      graded,
      pending: submitted,
      averageGrade: averageGrade?.avg ? parseFloat(averageGrade.avg).toFixed(2) : null,
    };
  }
}