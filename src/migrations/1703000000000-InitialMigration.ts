import { MigrationInterface, QueryRunner } from 'typeorm';

export class InitialMigration1703000000000 implements MigrationInterface {
  name = 'InitialMigration1703000000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    // Create extensions
    await queryRunner.query(`CREATE EXTENSION IF NOT EXISTS "uuid-ossp"`);
    await queryRunner.query(`CREATE EXTENSION IF NOT EXISTS "pgcrypto"`);

    // Create enum types
    await queryRunner.query(`CREATE TYPE "user_role" AS ENUM('admin', 'lecturer', 'student')`);
    await queryRunner.query(`CREATE TYPE "user_status" AS ENUM('active', 'inactive', 'suspended')`);
    await queryRunner.query(`CREATE TYPE "assignment_status" AS ENUM('draft', 'published', 'closed')`);
    await queryRunner.query(`CREATE TYPE "submission_status" AS ENUM('pending', 'submitted', 'graded', 'late')`);
    await queryRunner.query(`CREATE TYPE "enrollment_status" AS ENUM('active', 'completed', 'dropped', 'pending')`);

    // Create users table
    await queryRunner.query(`
      CREATE TABLE "users" (
        "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "email" character varying(255) NOT NULL,
        "password_hash" character varying(255) NOT NULL,
        "first_name" character varying(100) NOT NULL,
        "last_name" character varying(100) NOT NULL,
        "role" "user_role" NOT NULL DEFAULT 'student',
        "status" "user_status" NOT NULL DEFAULT 'active',
        "student_id" character varying(50),
        "employee_id" character varying(50),
        "department" character varying(100),
        "phone" character varying(20),
        "date_of_birth" date,
        "profile_picture_url" text,
        "profile_picture" text,
        "is_active" boolean NOT NULL DEFAULT true,
        "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        CONSTRAINT "PK_users" PRIMARY KEY ("id"),
        CONSTRAINT "UQ_users_email" UNIQUE ("email"),
        CONSTRAINT "UQ_users_student_id" UNIQUE ("student_id"),
        CONSTRAINT "UQ_users_employee_id" UNIQUE ("employee_id")
      )
    `);

    // Create courses table
    await queryRunner.query(`
      CREATE TABLE "courses" (
        "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "title" character varying(255) NOT NULL,
        "description" text,
        "course_code" character varying(20) NOT NULL,
        "credits" integer NOT NULL DEFAULT 3,
        "semester" character varying(20) NOT NULL,
        "year" integer NOT NULL,
        "lecturer_id" uuid NOT NULL,
        "max_students" integer DEFAULT 50,
        "syllabus" text,
        "syllabus_file_url" text,
        "is_active" boolean DEFAULT true,
        "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        CONSTRAINT "PK_courses" PRIMARY KEY ("id"),
        CONSTRAINT "UQ_courses_course_code" UNIQUE ("course_code")
      )
    `);

    // Create enrollments table
    await queryRunner.query(`
      CREATE TABLE "enrollments" (
        "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "student_id" uuid NOT NULL,
        "course_id" uuid NOT NULL,
        "status" "enrollment_status" NOT NULL DEFAULT 'pending',
        "enrolled_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "completed_at" TIMESTAMP WITH TIME ZONE,
        "grade" character varying(5),
        "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        CONSTRAINT "PK_enrollments" PRIMARY KEY ("id"),
        CONSTRAINT "UQ_enrollments_student_course" UNIQUE ("student_id", "course_id")
      )
    `);

    // Create assignments table
    await queryRunner.query(`
      CREATE TABLE "assignments" (
        "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "title" character varying(255) NOT NULL,
        "description" text,
        "course_id" uuid NOT NULL,
        "lecturer_id" uuid NOT NULL,
        "status" "assignment_status" NOT NULL DEFAULT 'draft',
        "max_points" integer NOT NULL DEFAULT 100,
        "due_date" TIMESTAMP WITH TIME ZONE NOT NULL,
        "instructions" text,
        "allowed_file_types" text[] DEFAULT ARRAY['pdf', 'doc', 'docx', 'txt'],
        "max_file_size" integer DEFAULT 10485760,
        "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        CONSTRAINT "PK_assignments" PRIMARY KEY ("id")
      )
    `);

    // Create submissions table
    await queryRunner.query(`
      CREATE TABLE "submissions" (
        "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "assignment_id" uuid NOT NULL,
        "student_id" uuid NOT NULL,
        "status" "submission_status" NOT NULL DEFAULT 'pending',
        "file_url" text,
        "file_name" character varying(255),
        "file_size" integer,
        "content" text,
        "points_earned" integer,
        "feedback" text,
        "submitted_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "graded_at" TIMESTAMP WITH TIME ZONE,
        "graded_by" uuid,
        "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        CONSTRAINT "PK_submissions" PRIMARY KEY ("id"),
        CONSTRAINT "UQ_submissions_assignment_student" UNIQUE ("assignment_id", "student_id")
      )
    `);

    // Create notifications table
    await queryRunner.query(`
      CREATE TABLE "notifications" (
        "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "user_id" uuid NOT NULL,
        "title" character varying(255) NOT NULL,
        "message" text NOT NULL,
        "type" character varying(50) NOT NULL DEFAULT 'info',
        "is_read" boolean NOT NULL DEFAULT false,
        "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        CONSTRAINT "PK_notifications" PRIMARY KEY ("id")
      )
    `);

    // Add foreign key constraints
    await queryRunner.query(`ALTER TABLE "courses" ADD CONSTRAINT "FK_courses_lecturer" FOREIGN KEY ("lecturer_id") REFERENCES "users"("id") ON DELETE CASCADE`);
    await queryRunner.query(`ALTER TABLE "enrollments" ADD CONSTRAINT "FK_enrollments_student" FOREIGN KEY ("student_id") REFERENCES "users"("id") ON DELETE CASCADE`);
    await queryRunner.query(`ALTER TABLE "enrollments" ADD CONSTRAINT "FK_enrollments_course" FOREIGN KEY ("course_id") REFERENCES "courses"("id") ON DELETE CASCADE`);
    await queryRunner.query(`ALTER TABLE "assignments" ADD CONSTRAINT "FK_assignments_course" FOREIGN KEY ("course_id") REFERENCES "courses"("id") ON DELETE CASCADE`);
    await queryRunner.query(`ALTER TABLE "assignments" ADD CONSTRAINT "FK_assignments_lecturer" FOREIGN KEY ("lecturer_id") REFERENCES "users"("id") ON DELETE CASCADE`);
    await queryRunner.query(`ALTER TABLE "submissions" ADD CONSTRAINT "FK_submissions_assignment" FOREIGN KEY ("assignment_id") REFERENCES "assignments"("id") ON DELETE CASCADE`);
    await queryRunner.query(`ALTER TABLE "submissions" ADD CONSTRAINT "FK_submissions_student" FOREIGN KEY ("student_id") REFERENCES "users"("id") ON DELETE CASCADE`);
    await queryRunner.query(`ALTER TABLE "submissions" ADD CONSTRAINT "FK_submissions_graded_by" FOREIGN KEY ("graded_by") REFERENCES "users"("id")`);
    await queryRunner.query(`ALTER TABLE "notifications" ADD CONSTRAINT "FK_notifications_user" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    // Drop foreign key constraints
    await queryRunner.query(`ALTER TABLE "notifications" DROP CONSTRAINT "FK_notifications_user"`);
    await queryRunner.query(`ALTER TABLE "submissions" DROP CONSTRAINT "FK_submissions_graded_by"`);
    await queryRunner.query(`ALTER TABLE "submissions" DROP CONSTRAINT "FK_submissions_student"`);
    await queryRunner.query(`ALTER TABLE "submissions" DROP CONSTRAINT "FK_submissions_assignment"`);
    await queryRunner.query(`ALTER TABLE "assignments" DROP CONSTRAINT "FK_assignments_lecturer"`);
    await queryRunner.query(`ALTER TABLE "assignments" DROP CONSTRAINT "FK_assignments_course"`);
    await queryRunner.query(`ALTER TABLE "enrollments" DROP CONSTRAINT "FK_enrollments_course"`);
    await queryRunner.query(`ALTER TABLE "enrollments" DROP CONSTRAINT "FK_enrollments_student"`);
    await queryRunner.query(`ALTER TABLE "courses" DROP CONSTRAINT "FK_courses_lecturer"`);

    // Drop tables
    await queryRunner.query(`DROP TABLE "notifications"`);
    await queryRunner.query(`DROP TABLE "submissions"`);
    await queryRunner.query(`DROP TABLE "assignments"`);
    await queryRunner.query(`DROP TABLE "enrollments"`);
    await queryRunner.query(`DROP TABLE "courses"`);
    await queryRunner.query(`DROP TABLE "users"`);

    // Drop enum types
    await queryRunner.query(`DROP TYPE "enrollment_status"`);
    await queryRunner.query(`DROP TYPE "submission_status"`);
    await queryRunner.query(`DROP TYPE "assignment_status"`);
    await queryRunner.query(`DROP TYPE "user_status"`);
    await queryRunner.query(`DROP TYPE "user_role"`);
  }
}