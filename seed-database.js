const { Client } = require('pg');
const fs = require('fs');
const path = require('path');
require('dotenv').config();

async function seedDatabase() {
  const client = new Client({
    host: process.env.DB_HOST || 'localhost',
    port: parseInt(process.env.DB_PORT) || 5432,
    user: process.env.DB_USERNAME || 'postgres',
    password: process.env.DB_PASSWORD || 'Password@123',
    database: process.env.DB_NAME || 'lms_db'
  });

  try {
    console.log('Connecting to database...');
    await client.connect();
    console.log('Connected to database successfully!');

    // Check if data already exists
    const userCount = await client.query('SELECT COUNT(*) FROM users');
    const courseCount = await client.query('SELECT COUNT(*) FROM courses');
    const assignmentCount = await client.query('SELECT COUNT(*) FROM assignments');
    
    console.log(`Current data: ${userCount.rows[0].count} users, ${courseCount.rows[0].count} courses, ${assignmentCount.rows[0].count} assignments`);
    
    if (parseInt(userCount.rows[0].count) > 0 && parseInt(courseCount.rows[0].count) > 0) {
      console.log('Database already contains comprehensive seed data!');
      console.log('\nExisting seed data includes:');
      console.log('- Admin and user accounts');
      console.log('- Courses and enrollments');
      console.log('- Assignments and notifications');
      console.log('\nDefault passwords:');
      console.log('- Admin: admin123');
      console.log('- Lecturers: lecturer123');
      console.log('- Students: student123');
      return;
    }

    console.log('Seeding database with fresh data...');
    
    // Clear existing data in correct order (respecting foreign keys)
    console.log('Clearing existing data...');
    await client.query('TRUNCATE TABLE notifications, submissions, assignments, enrollments, courses, users RESTART IDENTITY CASCADE');
    
    // Insert seed data step by step
    console.log('Inserting admin user...');
    await client.query(`
      INSERT INTO users (email, password_hash, first_name, last_name, role, employee_id, department) VALUES
      ('admin@university.edu', crypt('admin123', gen_salt('bf')), 'System', 'Administrator', 'admin', 'EMP001', 'IT Department')
    `);

    console.log('Inserting lecturers...');
    await client.query(`
      INSERT INTO users (email, password_hash, first_name, last_name, role, employee_id, department) VALUES
      ('john.smith@university.edu', crypt('lecturer123', gen_salt('bf')), 'John', 'Smith', 'lecturer', 'EMP002', 'Computer Science'),
      ('jane.doe@university.edu', crypt('lecturer123', gen_salt('bf')), 'Jane', 'Doe', 'lecturer', 'EMP003', 'Mathematics'),
      ('mike.johnson@university.edu', crypt('lecturer123', gen_salt('bf')), 'Mike', 'Johnson', 'lecturer', 'EMP004', 'Physics')
    `);

    console.log('Inserting students...');
    await client.query(`
      INSERT INTO users (email, password_hash, first_name, last_name, role, student_id, department) VALUES
      ('alice.wilson@student.edu', crypt('student123', gen_salt('bf')), 'Alice', 'Wilson', 'student', 'STU001', 'Computer Science'),
      ('bob.brown@student.edu', crypt('student123', gen_salt('bf')), 'Bob', 'Brown', 'student', 'STU002', 'Computer Science'),
      ('carol.davis@student.edu', crypt('student123', gen_salt('bf')), 'Carol', 'Davis', 'student', 'STU003', 'Mathematics'),
      ('david.miller@student.edu', crypt('student123', gen_salt('bf')), 'David', 'Miller', 'student', 'STU004', 'Physics'),
      ('eva.garcia@student.edu', crypt('student123', gen_salt('bf')), 'Eva', 'Garcia', 'student', 'STU005', 'Computer Science')
    `);

    console.log('Inserting courses...');
    await client.query(`
      INSERT INTO courses (title, description, course_code, credits, semester, year, lecturer_id, syllabus) VALUES
      ('Introduction to Programming', 'Learn the fundamentals of programming using Python', 'CS101', 3, 'Fall', 2024, 
       (SELECT id FROM users WHERE email = 'john.smith@university.edu'),
       'Week 1: Variables and Data Types\nWeek 2: Control Structures\nWeek 3: Functions\nWeek 4: Object-Oriented Programming'),
      ('Data Structures and Algorithms', 'Advanced programming concepts and algorithm design', 'CS201', 4, 'Spring', 2024,
       (SELECT id FROM users WHERE email = 'john.smith@university.edu'),
       'Week 1: Arrays and Linked Lists\nWeek 2: Stacks and Queues\nWeek 3: Trees and Graphs\nWeek 4: Sorting and Searching'),
      ('Calculus I', 'Introduction to differential and integral calculus', 'MATH101', 4, 'Fall', 2024,
       (SELECT id FROM users WHERE email = 'jane.doe@university.edu'),
       'Week 1: Limits\nWeek 2: Derivatives\nWeek 3: Applications of Derivatives\nWeek 4: Integrals'),
      ('Physics I', 'Classical mechanics and thermodynamics', 'PHYS101', 4, 'Fall', 2024,
       (SELECT id FROM users WHERE email = 'mike.johnson@university.edu'),
       'Week 1: Kinematics\nWeek 2: Dynamics\nWeek 3: Energy and Momentum\nWeek 4: Thermodynamics')
    `);

    console.log('Inserting enrollments...');
    await client.query(`
      INSERT INTO enrollments (student_id, course_id, status) VALUES
      ((SELECT id FROM users WHERE email = 'alice.wilson@student.edu'), (SELECT id FROM courses WHERE course_code = 'CS101'), 'active'),
      ((SELECT id FROM users WHERE email = 'alice.wilson@student.edu'), (SELECT id FROM courses WHERE course_code = 'MATH101'), 'active'),
      ((SELECT id FROM users WHERE email = 'bob.brown@student.edu'), (SELECT id FROM courses WHERE course_code = 'CS101'), 'active'),
      ((SELECT id FROM users WHERE email = 'bob.brown@student.edu'), (SELECT id FROM courses WHERE course_code = 'CS201'), 'active'),
      ((SELECT id FROM users WHERE email = 'carol.davis@student.edu'), (SELECT id FROM courses WHERE course_code = 'MATH101'), 'active'),
      ((SELECT id FROM users WHERE email = 'david.miller@student.edu'), (SELECT id FROM courses WHERE course_code = 'PHYS101'), 'active'),
      ((SELECT id FROM users WHERE email = 'eva.garcia@student.edu'), (SELECT id FROM courses WHERE course_code = 'CS101'), 'active')
    `);

    console.log('Inserting assignments...');
    await client.query(`
      INSERT INTO assignments (title, description, course_id, lecturer_id, status, max_points, due_date, instructions) VALUES
      ('Python Basics Assignment', 'Complete exercises on variables, loops, and functions', 
       (SELECT id FROM courses WHERE course_code = 'CS101'),
       (SELECT id FROM users WHERE email = 'john.smith@university.edu'),
       'published', 100, CURRENT_TIMESTAMP + INTERVAL '7 days',
       'Complete all exercises in the provided Python notebook. Submit your .py file with solutions.'),
      ('Algorithm Analysis', 'Analyze time complexity of given algorithms',
       (SELECT id FROM courses WHERE course_code = 'CS201'),
       (SELECT id FROM users WHERE email = 'john.smith@university.edu'),
       'published', 150, CURRENT_TIMESTAMP + INTERVAL '10 days',
       'Provide Big O analysis for each algorithm. Include written explanations and code examples.'),
      ('Derivative Problems', 'Solve calculus problems involving derivatives',
       (SELECT id FROM courses WHERE course_code = 'MATH101'),
       (SELECT id FROM users WHERE email = 'jane.doe@university.edu'),
       'published', 100, CURRENT_TIMESTAMP + INTERVAL '5 days',
       'Show all work for each problem. Submit handwritten solutions as PDF.'),
      ('Lab Report: Motion', 'Physics lab report on projectile motion',
       (SELECT id FROM courses WHERE course_code = 'PHYS101'),
       (SELECT id FROM users WHERE email = 'mike.johnson@university.edu'),
       'published', 120, CURRENT_TIMESTAMP + INTERVAL '14 days',
       'Include data analysis, graphs, and conclusions. Follow the lab report template.')
    `);

    console.log('Inserting notifications...');
    await client.query(`
      INSERT INTO notifications (user_id, title, message, type) VALUES
      ((SELECT id FROM users WHERE email = 'alice.wilson@student.edu'), 'New Assignment Posted', 'Python Basics Assignment has been posted for CS101', 'assignment'),
      ((SELECT id FROM users WHERE email = 'bob.brown@student.edu'), 'Grade Posted', 'Your grade for Algorithm Analysis has been posted', 'grade'),
      ((SELECT id FROM users WHERE email = 'john.smith@university.edu'), 'New Enrollment', 'A new student has enrolled in your CS101 course', 'enrollment')
    `);
    
    // Verify the seeding
    const finalUserCount = await client.query('SELECT COUNT(*) FROM users');
    const finalCourseCount = await client.query('SELECT COUNT(*) FROM courses');
    const finalAssignmentCount = await client.query('SELECT COUNT(*) FROM assignments');
    const finalEnrollmentCount = await client.query('SELECT COUNT(*) FROM enrollments');
    
    console.log('\n✅ Database seeded successfully!');
    console.log(`\nFinal counts:`);
    console.log(`- Users: ${finalUserCount.rows[0].count}`);
    console.log(`- Courses: ${finalCourseCount.rows[0].count}`);
    console.log(`- Assignments: ${finalAssignmentCount.rows[0].count}`);
    console.log(`- Enrollments: ${finalEnrollmentCount.rows[0].count}`);
    console.log('\nSeed data includes:');
    console.log('- 1 Admin user (admin@university.edu)');
    console.log('- 3 Lecturers (john.smith@university.edu, jane.doe@university.edu, mike.johnson@university.edu)');
    console.log('- 5 Students (alice.wilson@student.edu, bob.brown@student.edu, etc.)');
    console.log('- 4 Courses (CS101, CS201, MATH101, PHYS101)');
    console.log('- 7 Course enrollments');
    console.log('- 4 Sample assignments');
    console.log('- 3 Sample notifications');
    console.log('\nDefault passwords:');
    console.log('- Admin: admin123');
    console.log('- Lecturers: lecturer123');
    console.log('- Students: student123');
    
  } catch (error) {
    console.error('Error seeding database:', error.message);
    console.error('Full error:', error);
    process.exit(1);
  } finally {
    await client.end();
    console.log('\nDatabase connection closed.');
  }
}

seedDatabase();