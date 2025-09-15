import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Course, CourseStatus } from '../courses/entities/course.entity';
import { User } from '../users/entities/user.entity';
import { Enrollment, EnrollmentStatus } from '../enrollments/entities/enrollment.entity';

@Injectable()
export class AiService {
  private readonly logger = new Logger(AiService.name);
  private readonly openaiApiKey: string;
  private readonly useOpenAI: boolean;

  constructor(
    private configService: ConfigService,
    @InjectRepository(Course)
    private coursesRepository: Repository<Course>,
    @InjectRepository(User)
    private usersRepository: Repository<User>,
    @InjectRepository(Enrollment)
    private enrollmentsRepository: Repository<Enrollment>,
  ) {
    this.openaiApiKey = this.configService.get<string>('OPENAI_API_KEY');
    this.useOpenAI = !!this.openaiApiKey;
    
    if (!this.useOpenAI) {
      this.logger.warn('OpenAI API key not found. Using mock AI responses.');
    }
  }

  async generateCourseRecommendations(userId: string): Promise<any[]> {
    try {
      // Get user's enrollment history
      const user = await this.usersRepository.findOne({
        where: { id: userId },
        relations: ['enrollments', 'enrollments.course'],
      });

      if (!user) {
        throw new Error('User not found');
      }

      const enrolledCourses = user.enrollments.map(e => e.course);
      const availableCourses = await this.coursesRepository.find({
        where: { status: CourseStatus.ACTIVE },
        relations: ['lecturer'],
      });

      // Filter out already enrolled courses
      const enrolledCourseIds = enrolledCourses.map(c => c.id);
      const recommendableCourses = availableCourses.filter(
        course => !enrolledCourseIds.includes(course.id)
      );

      if (this.useOpenAI) {
        return this.generateOpenAIRecommendations(enrolledCourses, recommendableCourses);
      } else {
        return this.generateMockRecommendations(enrolledCourses, recommendableCourses);
      }
    } catch (error) {
      this.logger.error('Error generating course recommendations:', error);
      throw error;
    }
  }

  async generateSyllabus(courseTitle: string, courseDescription: string, credits: number): Promise<string> {
    try {
      if (this.useOpenAI) {
        return this.generateOpenAISyllabus(courseTitle, courseDescription, credits);
      } else {
        return this.generateMockSyllabus(courseTitle, courseDescription, credits);
      }
    } catch (error) {
      this.logger.error('Error generating syllabus:', error);
      throw error;
    }
  }

  private async generateOpenAIRecommendations(enrolledCourses: Course[], availableCourses: Course[]): Promise<any[]> {
    // This would integrate with OpenAI API
    // For now, return mock data with a note about OpenAI integration
    this.logger.log('Using OpenAI for course recommendations (implementation pending)');
    return this.generateMockRecommendations(enrolledCourses, availableCourses);
  }

  private generateMockRecommendations(enrolledCourses: Course[], availableCourses: Course[]): any[] {
    // Simple recommendation algorithm based on course similarity
    const recommendations = availableCourses
      .map(course => {
        let score = Math.random() * 0.3 + 0.4; // Base score 0.4-0.7
        
        // Boost score if similar to enrolled courses
        enrolledCourses.forEach(enrolledCourse => {
          if (this.coursesAreSimilar(course, enrolledCourse)) {
            score += 0.2;
          }
        });

        // Cap score at 1.0
        score = Math.min(score, 1.0);

        return {
          course: {
            id: course.id,
            title: course.title,
            description: course.description,
            credits: course.credits,
            courseCode: course.courseCode,
            lecturer: {
              firstName: course.lecturer?.firstName,
              lastName: course.lecturer?.lastName,
            },
          },
          score: parseFloat(score.toFixed(2)),
          reason: this.generateRecommendationReason(course, enrolledCourses, score),
        };
      })
      .sort((a, b) => b.score - a.score)
      .slice(0, 5); // Top 5 recommendations

    return recommendations;
  }

  private coursesAreSimilar(course1: Course, course2: Course): boolean {
    // Simple similarity check based on title keywords
    const keywords1 = course1.title.toLowerCase().split(' ');
    const keywords2 = course2.title.toLowerCase().split(' ');
    
    return keywords1.some(keyword => 
      keywords2.some(k => k.includes(keyword) || keyword.includes(k))
    );
  }

  private generateRecommendationReason(course: Course, enrolledCourses: Course[], score: number): string {
    if (score > 0.8) {
      return `Highly recommended based on your interest in similar subjects`;
    } else if (score > 0.6) {
      const similarCourse = enrolledCourses.find(ec => this.coursesAreSimilar(course, ec));
      if (similarCourse) {
        return `Recommended because you're enrolled in ${similarCourse.title}`;
      }
      return `Good match for your academic profile`;
    } else {
      return `Might be interesting to explore new areas`;
    }
  }

  private async generateOpenAISyllabus(courseTitle: string, courseDescription: string, credits: number): Promise<string> {
    // This would integrate with OpenAI API
    // For now, return mock data with a note about OpenAI integration
    this.logger.log('Using OpenAI for syllabus generation (implementation pending)');
    return this.generateMockSyllabus(courseTitle, courseDescription, credits);
  }

  private generateMockSyllabus(courseTitle: string, courseDescription: string, credits: number): string {
    const weeks = credits * 4; // Assume 4 weeks per credit
    
    return `# ${courseTitle} - Course Syllabus

## Course Information
**Credits:** ${credits}\n**Duration:** ${weeks} weeks\n\n## Course Description
${courseDescription}\n\n## Learning Objectives
By the end of this course, students will be able to:\n- Understand fundamental concepts related to ${courseTitle.toLowerCase()}\n- Apply theoretical knowledge to practical scenarios\n- Demonstrate proficiency in key skills and methodologies\n- Analyze and evaluate complex problems in the field\n\n## Course Schedule
\n### Week 1-2: Introduction and Fundamentals
- Course overview and objectives\n- Basic concepts and terminology\n- Historical context and current trends\n\n### Week 3-4: Core Concepts
- Detailed exploration of key principles\n- Theoretical frameworks\n- Case studies and examples\n\n### Week 5-6: Practical Applications
- Hands-on exercises and projects\n- Real-world problem solving\n- Group work and collaboration\n\n### Week 7-8: Advanced Topics
- Specialized areas of study\n- Current research and developments\n- Future directions and trends\n\n${weeks > 8 ? `### Week 9-${weeks}: Extended Study
- In-depth project work\n- Independent research\n- Presentation and evaluation\n\n` : ''}## Assessment Methods
- Participation and Attendance: 10%\n- Assignments and Quizzes: 30%\n- Midterm Examination: 25%\n- Final Project/Examination: 35%\n\n## Required Materials
- Course textbook (TBD)\n- Supplementary readings (provided)\n- Access to online resources\n- Laboratory/software access (if applicable)\n\n## Course Policies
- Regular attendance is expected\n- Late submissions will be penalized\n- Academic integrity must be maintained\n- Accommodations available for students with disabilities\n\n## Contact Information
- Instructor: [To be assigned]\n- Office Hours: [To be scheduled]\n- Email: [To be provided]\n\n*This syllabus is subject to change. Students will be notified of any modifications.*`;
  }

  async analyzeLearningProgress(userId: string): Promise<any> {
    try {
      const enrollments = await this.enrollmentsRepository.find({
        where: { studentId: userId, status: EnrollmentStatus.APPROVED },
        relations: ['course', 'course.assignments'],
      });

      const analysis = {
        totalCourses: enrollments.length,
        completedCourses: enrollments.filter(e => e.finalGrade !== null).length,
        averageGrade: 0,
        strongAreas: [],
        improvementAreas: [],
        recommendations: [],
      };

      // Calculate average grade
      const gradedEnrollments = enrollments.filter(e => e.finalGrade !== null);
      if (gradedEnrollments.length > 0) {
        analysis.averageGrade = gradedEnrollments.reduce((sum, e) => sum + e.finalGrade, 0) / gradedEnrollments.length;
      }

      // Identify strong and weak areas (mock analysis)
      const coursesByGrade = gradedEnrollments.sort((a, b) => b.finalGrade - a.finalGrade);
      
      if (coursesByGrade.length > 0) {
        analysis.strongAreas = coursesByGrade.slice(0, Math.ceil(coursesByGrade.length / 3))
          .map(e => e.course.title);
        
        analysis.improvementAreas = coursesByGrade.slice(-Math.ceil(coursesByGrade.length / 3))
          .map(e => e.course.title);
      }

      // Generate recommendations based on performance
      if (analysis.averageGrade >= 85) {
        analysis.recommendations.push('Consider taking advanced or honors courses');
        analysis.recommendations.push('Explore research opportunities');
      } else if (analysis.averageGrade >= 70) {
        analysis.recommendations.push('Focus on consistent study habits');
        analysis.recommendations.push('Consider tutoring for challenging subjects');
      } else {
        analysis.recommendations.push('Meet with academic advisor');
        analysis.recommendations.push('Utilize campus support resources');
      }

      return analysis;
    } catch (error) {
      this.logger.error('Error analyzing learning progress:', error);
      throw error;
    }
  }
}