import {
  Controller,
  Get,
  Post,
  Body,
  UseGuards,
  Request,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiBearerAuth } from '@nestjs/swagger';
import { AiService } from './ai.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { UserRole } from '../users/entities/user.entity';
import { GenerateSyllabusDto } from './dto/generate-syllabus.dto';

@ApiTags('ai')
@Controller('ai')
@UseGuards(JwtAuthGuard)
@ApiBearerAuth()
export class AiController {
  constructor(private readonly aiService: AiService) {}

  @Get('recommendations')
  @UseGuards(RolesGuard)
  @Roles(UserRole.STUDENT)
  @ApiOperation({ summary: 'Get AI-powered course recommendations for student' })
  @ApiResponse({ status: 200, description: 'List of recommended courses with scores and reasons' })
  @ApiResponse({ status: 403, description: 'Forbidden - Only students can get recommendations' })
  async getCourseRecommendations(@Request() req) {
    return this.aiService.generateCourseRecommendations(req.user.id);
  }

  @Post('generate-syllabus')
  @UseGuards(RolesGuard)
  @Roles(UserRole.LECTURER, UserRole.ADMIN)
  @ApiOperation({ summary: 'Generate AI-powered course syllabus' })
  @ApiResponse({ status: 201, description: 'Generated syllabus content' })
  @ApiResponse({ status: 403, description: 'Forbidden - Only lecturers and admins can generate syllabi' })
  async generateSyllabus(@Body() generateSyllabusDto: GenerateSyllabusDto) {
    const { courseTitle, courseDescription, credits } = generateSyllabusDto;
    const syllabus = await this.aiService.generateSyllabus(courseTitle, courseDescription, credits);
    
    return {
      syllabus,
      generatedAt: new Date(),
      note: 'This is an AI-generated syllabus template. Please review and customize as needed.',
    };
  }

  @Get('learning-progress')
  @UseGuards(RolesGuard)
  @Roles(UserRole.STUDENT)
  @ApiOperation({ summary: 'Get AI analysis of student learning progress' })
  @ApiResponse({ status: 200, description: 'Learning progress analysis with recommendations' })
  @ApiResponse({ status: 403, description: 'Forbidden - Only students can view their progress analysis' })
  async getLearningProgress(@Request() req) {
    return this.aiService.analyzeLearningProgress(req.user.id);
  }

  @Get('course-insights')
  @UseGuards(RolesGuard)
  @Roles(UserRole.LECTURER, UserRole.ADMIN)
  @ApiOperation({ summary: 'Get AI insights for course management (placeholder)' })
  @ApiResponse({ status: 200, description: 'Course management insights' })
  async getCourseInsights(@Request() req) {
    // Placeholder for future AI insights functionality
    return {
      message: 'Course insights feature coming soon',
      availableFeatures: [
        'Student performance analytics',
        'Course difficulty assessment',
        'Engagement pattern analysis',
        'Predictive success modeling',
      ],
      note: 'This endpoint will provide AI-powered insights for course management and student success prediction.',
    };
  }

  @Get('system-status')
  @UseGuards(RolesGuard)
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Get AI system status and configuration' })
  @ApiResponse({ status: 200, description: 'AI system status information' })
  async getSystemStatus() {
    return {
      status: 'operational',
      features: {
        courseRecommendations: 'active',
        syllabusGeneration: 'active',
        learningProgressAnalysis: 'active',
        courseInsights: 'planned',
      },
      aiProvider: process.env.OPENAI_API_KEY ? 'OpenAI (configured)' : 'Mock AI (fallback)',
      lastUpdated: new Date(),
    };
  }
}