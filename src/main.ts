import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { ValidationPipe } from '@nestjs/common';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  
  // Enable CORS
  app.enableCors({
    // origin: true, // Allow all origins
    origin: [
      "http://localhost:3000",
      "https://lms-frontend-nine-gray.vercel.app",
    ], // Specify allowed origins

    credentials: true,
  });
  
  // Global validation pipe
  app.useGlobalPipes(new ValidationPipe({
    whitelist: true,
    forbidNonWhitelisted: true,
    transform: true,
  }));
  
  // Swagger documentation
  const config = new DocumentBuilder()
    .setTitle('University LMS API')
    .setDescription('A comprehensive Learning Management System API with AI-powered features')
    .setVersion('1.0')
    .addServer('/api/v1', 'API v1')
    .addBearerAuth()
    .addTag('auth', 'Authentication endpoints')
    .addTag('users', 'User management')
    .addTag('courses', 'Course management')
    .addTag('enrollments', 'Student enrollment management')
    .addTag('assignments', 'Assignment and submission management')
    .addTag('ai', 'AI-powered features')
    .build();
  const document = SwaggerModule.createDocument(app, config);
  SwaggerModule.setup('api', app, document, {
    swaggerOptions: {
      persistAuthorization: true,
    },
  });

  // Global prefix for all routes
  app.setGlobalPrefix('api/v1');
  
  const port = process.env.PORT || 3007;
  await app.listen(port);

  console.log(`🚀 University LMS API is running on: http://localhost:${port}`);
  console.log(`📚 Swagger documentation available at: http://localhost:${port}/api`);
  console.log(`🔗 API endpoints available at: http://localhost:${port}/api/v1`);
}

bootstrap().catch((error) => {
  console.error('❌ Error starting the application:', error);
  process.exit(1);
});