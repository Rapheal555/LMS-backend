import { ApiProperty } from '@nestjs/swagger';
import { IsString, IsNotEmpty, IsNumber, Min, Max, MaxLength } from 'class-validator';

export class GenerateSyllabusDto {
  @ApiProperty({
    description: 'Course title for syllabus generation',
    example: 'Introduction to Computer Science',
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  courseTitle: string;

  @ApiProperty({
    description: 'Course description to guide syllabus content',
    example: 'This course introduces fundamental concepts of computer science including programming, algorithms, and data structures.',
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(1000)
  courseDescription: string;

  @ApiProperty({
    description: 'Number of course credits',
    example: 3,
    minimum: 1,
    maximum: 6,
  })
  @IsNumber()
  @Min(1)
  @Max(6)
  credits: number;
}