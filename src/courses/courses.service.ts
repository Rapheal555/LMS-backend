import { Injectable, NotFoundException, ForbiddenException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Course, CourseStatus } from './entities/course.entity';
import { CreateCourseDto } from './dto/create-course.dto';
import { UpdateCourseDto } from './dto/update-course.dto';
import { UserRole } from '../users/entities/user.entity';

@Injectable()
export class CoursesService {
  constructor(
    @InjectRepository(Course)
    private coursesRepository: Repository<Course>,
  ) {}

  async create(createCourseDto: CreateCourseDto, lecturerId: string): Promise<Course> {
    const course = this.coursesRepository.create({
      ...createCourseDto,
      lecturerId,
    });
    return this.coursesRepository.save(course);
  }

  async findAll(): Promise<Course[]> {
    return this.coursesRepository.find({
      relations: ['lecturer'],
      select: {
        lecturer: {
          id: true,
          firstName: true,
          lastName: true,
          email: true,
        },
      },
    });
  }

  async findActive(): Promise<Course[]> {
    return this.coursesRepository.find({
      where: { status: CourseStatus.ACTIVE },
      relations: ['lecturer'],
      select: {
        lecturer: {
          id: true,
          firstName: true,
          lastName: true,
          email: true,
        },
      },
    });
  }

  async findByLecturer(lecturerId: string): Promise<Course[]> {
    return this.coursesRepository.find({
      where: { lecturerId },
      relations: ['lecturer'],
      select: {
        lecturer: {
          id: true,
          firstName: true,
          lastName: true,
          email: true,
        },
      },
    });
  }

  async findOne(id: string): Promise<Course> {
    const course = await this.coursesRepository.findOne({
      where: { id },
      relations: ['lecturer', 'enrollments', 'enrollments.student'],
      select: {
        lecturer: {
          id: true,
          firstName: true,
          lastName: true,
          email: true,
        },
        enrollments: {
          id: true,
          status: true,
          student: {
            id: true,
            firstName: true,
            lastName: true,
            email: true,
          },
        },
      },
    });

    if (!course) {
      throw new NotFoundException(`Course with ID ${id} not found`);
    }

    return course;
  }

  async update(
    id: string,
    updateCourseDto: UpdateCourseDto,
    userId: string,
    userRole: UserRole,
  ): Promise<Course> {
    const course = await this.findOne(id);

    // Check permissions
    if (userRole !== UserRole.ADMIN && course.lecturerId !== userId) {
      throw new ForbiddenException('You can only update your own courses');
    }

    Object.assign(course, updateCourseDto);
    return this.coursesRepository.save(course);
  }

  async updateSyllabus(
    id: string,
    syllabusUrl: string,
    syllabusFileName: string,
    userId: string,
    userRole: UserRole,
  ): Promise<Course> {
    const course = await this.findOne(id);

    // Check permissions
    if (userRole !== UserRole.ADMIN && course.lecturerId !== userId) {
      throw new ForbiddenException('You can only update syllabus for your own courses');
    }

    course.syllabusUrl = syllabusUrl;
    course.syllabusFileName = syllabusFileName;
    return this.coursesRepository.save(course);
  }

  async updateStatus(
    id: string,
    status: CourseStatus,
    userId: string,
    userRole: UserRole,
  ): Promise<Course> {
    const course = await this.findOne(id);

    // Check permissions
    if (userRole !== UserRole.ADMIN && course.lecturerId !== userId) {
      throw new ForbiddenException('You can only update status for your own courses');
    }

    course.status = status;
    return this.coursesRepository.save(course);
  }

  async activateCourse(id: string): Promise<Course> {
    const course = await this.findOne(id);
    course.status = CourseStatus.ACTIVE;
    return this.coursesRepository.save(course);
  }

  async remove(id: string, userId: string, userRole: UserRole): Promise<void> {
    const course = await this.findOne(id);

    // Check permissions
    if (userRole !== UserRole.ADMIN && course.lecturerId !== userId) {
      throw new ForbiddenException('You can only delete your own courses');
    }

    await this.coursesRepository.remove(course);
  }

  async searchCourses(query: string): Promise<Course[]> {
    return this.coursesRepository
      .createQueryBuilder('course')
      .leftJoinAndSelect('course.lecturer', 'lecturer')
      .where('course.title ILIKE :query', { query: `%${query}%` })
      .orWhere('course.description ILIKE :query', { query: `%${query}%` })
      .orWhere('lecturer.firstName ILIKE :query', { query: `%${query}%` })
      .orWhere('lecturer.lastName ILIKE :query', { query: `%${query}%` })
      .select([
        'course',
        'lecturer.id',
        'lecturer.firstName',
        'lecturer.lastName',
        'lecturer.email',
      ])
      .getMany();
  }
}