import { Injectable, NotFoundException, BadRequestException, ForbiddenException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Enrollment, EnrollmentStatus } from './entities/enrollment.entity';
import { Course, CourseStatus } from '../courses/entities/course.entity';
import { User, UserRole } from '../users/entities/user.entity';
import { CreateEnrollmentDto } from './dto/create-enrollment.dto';
// import { UpdateEnrollmentDto } from './dto/update-enrollment.dto';

@Injectable()
export class EnrollmentsService {
  constructor(
    @InjectRepository(Enrollment)
    private enrollmentsRepository: Repository<Enrollment>,
    @InjectRepository(Course)
    private coursesRepository: Repository<Course>,
    @InjectRepository(User)
    private usersRepository: Repository<User>,
  ) {}

  async create(createEnrollmentDto: CreateEnrollmentDto, studentId: string): Promise<Enrollment> {
    const { courseId } = createEnrollmentDto;

    // Check if course exists and is active
    const course = await this.coursesRepository.findOne({
      where: { id: courseId },
      relations: ['enrollments'],
    });

    if (!course) {
      throw new NotFoundException(`Course with ID ${courseId} not found`);
    }

    if (course.status !== CourseStatus.ACTIVE) {
      throw new BadRequestException('Cannot enroll in inactive course');
    }

    // Check if student exists
    const student = await this.usersRepository.findOne({
      where: { id: studentId, role: UserRole.STUDENT },
    });

    if (!student) {
      throw new NotFoundException('Student not found');
    }

    // Check if already enrolled
    const existingEnrollment = await this.enrollmentsRepository.findOne({
      where: { studentId, courseId },
    });

    if (existingEnrollment) {
      throw new BadRequestException('Already enrolled in this course');
    }

    // Check course capacity
    const currentEnrollments = course.enrollments.filter(
      enrollment => enrollment.status === EnrollmentStatus.APPROVED
    ).length;

    if (currentEnrollments >= course.maxStudents) {
      throw new BadRequestException('Course is at maximum capacity');
    }

    const enrollment = this.enrollmentsRepository.create({
      studentId,
      courseId,
      status: EnrollmentStatus.PENDING,
    });

    return this.enrollmentsRepository.save(enrollment);
  }

  async findAll(): Promise<Enrollment[]> {
    return this.enrollmentsRepository.find({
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

  async findByStudent(studentId: string): Promise<Enrollment[]> {
    return this.enrollmentsRepository.find({
      where: { studentId },
      relations: ['course', 'course.lecturer'],
      select: {
        course: {
          id: true,
          title: true,
          description: true,
          courseCode: true,
          credits: true,
          lecturer: {
            id: true,
            firstName: true,
            lastName: true,
          },
        },
      },
    });
  }

  async findByCourse(courseId: string): Promise<Enrollment[]> {
    return this.enrollmentsRepository.find({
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

  async findByLecturer(lecturerId: string): Promise<Enrollment[]> {
    return this.enrollmentsRepository.find({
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

  async findPending(): Promise<Enrollment[]> {
    return this.enrollmentsRepository.find({
      where: { status: EnrollmentStatus.PENDING },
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

  async findOne(id: string): Promise<Enrollment> {
    const enrollment = await this.enrollmentsRepository.findOne({
      where: { id },
      relations: ['student', 'course', 'course.lecturer', 'approvedByUser'],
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
          description: true,
          courseCode: true,
          credits: true,
          lecturer: {
            id: true,
            firstName: true,
            lastName: true,
          },
        },
        approvedByUser: {
          id: true,
          firstName: true,
          lastName: true,
        },
      },
    });

    if (!enrollment) {
      throw new NotFoundException(`Enrollment with ID ${id} not found`);
    }

    return enrollment;
  }

  async approve(
    id: string,
    approvedById: string,
    userRole: UserRole,
  ): Promise<Enrollment> {
    const enrollment = await this.findOne(id);

    if (enrollment.status !== EnrollmentStatus.PENDING) {
      throw new BadRequestException('Only pending enrollments can be approved');
    }

    // Check permissions
    if (userRole !== UserRole.ADMIN && enrollment.course.lecturerId !== approvedById) {
      throw new ForbiddenException('You can only approve enrollments for your own courses');
    }

    enrollment.status = EnrollmentStatus.APPROVED;
    enrollment.approvedBy = approvedById;
    enrollment.approvedAt = new Date();

    return this.enrollmentsRepository.save(enrollment);
  }

  async reject(
    id: string,
    rejectionReason: string,
    rejectedById: string,
    userRole: UserRole,
  ): Promise<Enrollment> {
    const enrollment = await this.findOne(id);

    if (enrollment.status !== EnrollmentStatus.PENDING) {
      throw new BadRequestException('Only pending enrollments can be rejected');
    }

    // Check permissions
    if (userRole !== UserRole.ADMIN && enrollment.course.lecturerId !== rejectedById) {
      throw new ForbiddenException('You can only reject enrollments for your own courses');
    }

    enrollment.status = EnrollmentStatus.REJECTED;
    enrollment.rejectionReason = rejectionReason;
    enrollment.approvedBy = rejectedById;
    enrollment.approvedAt = new Date();

    return this.enrollmentsRepository.save(enrollment);
  }

  async updateGrade(
    id: string,
    finalGrade: number,
    userId: string,
    userRole: UserRole,
  ): Promise<Enrollment> {
    const enrollment = await this.findOne(id);

    if (enrollment.status !== EnrollmentStatus.APPROVED) {
      throw new BadRequestException('Can only grade approved enrollments');
    }

    // Check permissions
    if (userRole !== UserRole.ADMIN && enrollment.course.lecturerId !== userId) {
      throw new ForbiddenException('You can only grade students in your own courses');
    }

    enrollment.finalGrade = finalGrade;
    return this.enrollmentsRepository.save(enrollment);
  }

  async remove(id: string, userId: string, userRole: UserRole): Promise<void> {
    const enrollment = await this.findOne(id);

    // Students can only withdraw from their own enrollments
    // Lecturers can remove enrollments from their courses
    // Admins can remove any enrollment
    if (
      userRole === UserRole.STUDENT && enrollment.studentId !== userId ||
      userRole === UserRole.LECTURER && enrollment.course.lecturerId !== userId ||
      userRole !== UserRole.ADMIN && userRole !== UserRole.LECTURER && userRole !== UserRole.STUDENT
    ) {
      throw new ForbiddenException('Insufficient permissions to remove this enrollment');
    }

    await this.enrollmentsRepository.remove(enrollment);
  }
}