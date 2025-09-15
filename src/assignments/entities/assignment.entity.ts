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
import { Course } from '../../courses/entities/course.entity';
import { Submission } from './submission.entity';

export enum AssignmentStatus {
  DRAFT = 'draft',
  PUBLISHED = 'published',
  CLOSED = 'closed',
  SUBMITTED = 'submitted',
  GRADED = 'graded',
}

export enum AssignmentType {
  ESSAY = 'essay',
  QUIZ = 'quiz',
  PROJECT = 'project',
  PRESENTATION = 'presentation',
  LAB = 'lab',
  HOMEWORK = 'homework',
}

@Entity('assignments')
export class Assignment {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ length: 255 })
  title: string;

  @Column({ type: 'text', nullable: true })
  description: string;

  @Column({
    type: 'enum',
    enum: AssignmentStatus,
    default: AssignmentStatus.DRAFT,
  })
  status: AssignmentStatus;

  @Column({ name: 'max_points', default: 100 })
  maxPoints: number;

  @Column({ name: 'due_date' })
  dueDate: Date;

  @Column({ type: 'text', nullable: true })
  instructions: string;

  @Column({ name: 'submission_url', nullable: true })
  submissionUrl: string;

  @Column({ name: 'submission_file_name', nullable: true })
  submissionFileName: string;

  @Column({ name: 'submitted_at', nullable: true })
  submittedAt: Date;

  @Column({ type: 'decimal', precision: 5, scale: 2, nullable: true })
  grade: number;

  @Column({ type: 'text', nullable: true })
  feedback: string;

  @Column({ name: 'graded_at', nullable: true })
  gradedAt: Date;

  @Column({ name: 'student_id', nullable: true })
  studentId: string;

  @Column({
    name: 'allowed_file_types',
    type: 'text',
    array: true,
    default: () => "ARRAY['pdf', 'doc', 'docx', 'txt']",
  })
  allowedFileTypes: string[];

  @Column({ name: 'max_file_size', default: 10485760 }) // 10MB in bytes
  maxFileSize: number;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt: Date;

  // Relations
  @ManyToOne(() => Course, (course) => course.assignments, {
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'course_id' })
  course: Course;

  @Column({ name: 'course_id' })
  courseId: string;

  @ManyToOne(() => User, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'lecturer_id' })
  lecturer: User;

  @Column({ name: 'lecturer_id' })
  lecturerId: string;

  @OneToMany(() => Submission, (submission) => submission.assignment)
  submissions: Submission[];

  @ManyToOne(() => User, { nullable: true })
  @JoinColumn({ name: 'student_id' })
  student: User;

  constructor(partial: Partial<Assignment>) {
    Object.assign(this, partial);
  }
}