import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  ManyToOne,
  OneToMany,
  JoinColumn,
} from 'typeorm';
import { User } from '../../users/entities/user.entity';
import { Enrollment } from '../../enrollments/entities/enrollment.entity';
import { Assignment } from '../../assignments/entities/assignment.entity';

export enum CourseStatus {
  DRAFT = 'draft',
  ACTIVE = 'active',
  COMPLETED = 'completed',
  ARCHIVED = 'archived',
}

@Entity('courses')
export class Course {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ length: 255 })
  title: string;

  @Column({ type: 'text', nullable: true })
  description: string;

  @Column({ name: 'course_code', unique: true, length: 20 })
  courseCode: string;

  @Column({ default: 3 })
  credits: number;

  @Column({ length: 20 })
  semester: string;

  @Column()
  year: number;

  @Column({ name: 'max_students', default: 50 })
  maxStudents: number;

  @Column({ type: 'text', nullable: true })
  syllabus: string;

  @Column({ name: 'syllabus_url', nullable: true })
  syllabusUrl: string;

  @Column({ name: 'syllabus_file_name', nullable: true })
  syllabusFileName: string;

  @Column({ name: 'is_active', default: true })
  isActive: boolean;

  @Column({
    type: 'enum',
    enum: CourseStatus,
    default: CourseStatus.DRAFT,
  })
  status: CourseStatus;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt: Date;

  // Relations
  @ManyToOne(() => User, (user) => user.coursesTeaching, {
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'lecturer_id' })
  lecturer: User;

  @Column({ name: 'lecturer_id' })
  lecturerId: string;

  @OneToMany(() => Enrollment, (enrollment) => enrollment.course)
  enrollments: Enrollment[];

  @OneToMany(() => Assignment, (assignment) => assignment.course)
  assignments: Assignment[];

  constructor(partial: Partial<Course>) {
    Object.assign(this, partial);
  }
}