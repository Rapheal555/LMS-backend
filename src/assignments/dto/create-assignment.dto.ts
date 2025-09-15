import { IsString, IsNotEmpty, IsUUID, IsEnum, IsOptional, MaxLength } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';
import { AssignmentType } from '../entities/assignment.entity';

export class CreateAssignmentDto {
  @ApiProperty({ example: 'Final Project Report' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  title: string;

  @ApiProperty({ example: 'Comprehensive analysis of the course material with practical implementation' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(1000)
  description: string;

  @ApiProperty({ enum: AssignmentType, example: AssignmentType.PROJECT })
  @IsEnum(AssignmentType)
  @IsNotEmpty()
  type: AssignmentType;

  @ApiProperty({ example: '123e4567-e89b-12d3-a456-426614174000' })
  @IsUUID()
  @IsNotEmpty()
  courseId: string;

  @ApiProperty({ example: 'Additional notes about the assignment', required: false })
  @IsString()
  @IsOptional()
  @MaxLength(500)
  notes?: string;
}