import { IsString, IsNotEmpty, IsNumber, Min, Max, IsOptional, MaxLength } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class CreateCourseDto {
  @ApiProperty({ example: 'Introduction to Computer Science' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  title: string;

  @ApiProperty({ example: 'A comprehensive introduction to computer science fundamentals' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(1000)
  description: string;

  @ApiProperty({ example: 3, description: 'Number of credits (1-6)' })
  @IsNumber()
  @Min(1)
  @Max(6)
  credits: number;

  @ApiProperty({ example: 30, description: 'Maximum number of students' })
  @IsNumber()
  @Min(1)
  @Max(200)
  maxStudents: number;

  @ApiProperty({ example: 'CS101', required: false })
  @IsString()
  @IsOptional()
  @MaxLength(20)
  courseCode?: string;

  @ApiProperty({ example: 'Basic mathematics and logic', required: false })
  @IsString()
  @IsOptional()
  @MaxLength(500)
  prerequisites?: string;
}