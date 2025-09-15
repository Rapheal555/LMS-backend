const { Client } = require('pg');
require('dotenv').config();

const client = new Client({
  host: process.env.DATABASE_HOST || 'localhost',
  port: parseInt(process.env.DATABASE_PORT) || 5432,
  user: process.env.DATABASE_USERNAME || 'postgres',
  password: process.env.DATABASE_PASSWORD || 'Password@123',
  database: process.env.DATABASE_NAME || 'lms_db'
});

async function createTables() {
  try {
    console.log('Connecting to database...');
    await client.connect();
    console.log('Connected to database.');

    // Create extensions
    console.log('Creating extensions...');
    await client.query('CREATE EXTENSION IF NOT EXISTS "uuid-ossp"');
    await client.query('CREATE EXTENSION IF NOT EXISTS "pgcrypto"');

    // Create enum types
    console.log('Creating enum types...');
    await client.query(`CREATE TYPE "user_role" AS ENUM('admin', 'lecturer', 'student')`);
    await client.query(`CREATE TYPE "user_status" AS ENUM('active', 'inactive', 'suspended')`);
    await client.query(`CREATE TYPE "assignment_status" AS ENUM('draft', 'published', 'closed')`);
    await client.query(`CREATE TYPE "submission_status" AS ENUM('pending', 'submitted', 'graded', 'late')`);
    await client.query(`CREATE TYPE "enrollment_status" AS ENUM('active', 'completed', 'dropped', 'pending')`);

    // Create users table
    console.log('Creating users table...');
    await client.query(`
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
    console.log('Creating courses table...');
    await client.query(`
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
    console.log('Creating enrollments table...');
    await client.query(`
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
    console.log('Creating assignments table...');
    await client.query(`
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
    console.log('Creating submissions table...');
    await client.query(`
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
    console.log('Creating notifications table...');
    await client.query(`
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
    console.log('Adding foreign key constraints...');
    await client.query('ALTER TABLE "courses" ADD CONSTRAINT "FK_courses_lecturer" FOREIGN KEY ("lecturer_id") REFERENCES "users"("id") ON DELETE CASCADE');
    await client.query('ALTER TABLE "enrollments" ADD CONSTRAINT "FK_enrollments_student" FOREIGN KEY ("student_id") REFERENCES "users"("id") ON DELETE CASCADE');
    await client.query('ALTER TABLE "enrollments" ADD CONSTRAINT "FK_enrollments_course" FOREIGN KEY ("course_id") REFERENCES "courses"("id") ON DELETE CASCADE');
    await client.query('ALTER TABLE "assignments" ADD CONSTRAINT "FK_assignments_course" FOREIGN KEY ("course_id") REFERENCES "courses"("id") ON DELETE CASCADE');
    await client.query('ALTER TABLE "assignments" ADD CONSTRAINT "FK_assignments_lecturer" FOREIGN KEY ("lecturer_id") REFERENCES "users"("id") ON DELETE CASCADE');
    await client.query('ALTER TABLE "submissions" ADD CONSTRAINT "FK_submissions_assignment" FOREIGN KEY ("assignment_id") REFERENCES "assignments"("id") ON DELETE CASCADE');
    await client.query('ALTER TABLE "submissions" ADD CONSTRAINT "FK_submissions_student" FOREIGN KEY ("student_id") REFERENCES "users"("id") ON DELETE CASCADE');
    await client.query('ALTER TABLE "submissions" ADD CONSTRAINT "FK_submissions_graded_by" FOREIGN KEY ("graded_by") REFERENCES "users"("id")');
    await client.query('ALTER TABLE "notifications" ADD CONSTRAINT "FK_notifications_user" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE');

    console.log('All tables created successfully!');
    
  } catch (error) {
    if (error.message.includes('already exists')) {
      console.log('Some tables or types already exist, skipping...');
    } else {
      console.error('Error creating tables:', error.message);
      throw error;
    }
  } finally {
    await client.end();
    console.log('Database connection closed.');
  }
}

createTables().catch(console.error);