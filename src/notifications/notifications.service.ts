import { Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { NotificationsGateway } from './notifications.gateway';
import { User, UserRole } from '../users/entities/user.entity';
import { Course } from '../courses/entities/course.entity';
import { Assignment } from '../assignments/entities/assignment.entity';
import { Enrollment } from '../enrollments/entities/enrollment.entity';

export interface NotificationData {
  id?: string;
  userId: string;
  type: 'assignment' | 'submission' | 'grade' | 'enrollment' | 'system' | 'course';
  title: string;
  message: string;
  data?: any;
  read: boolean;
  createdAt: Date;
}

@Injectable()
export class NotificationsService {
  private readonly logger = new Logger(NotificationsService.name);
  private notifications: NotificationData[] = []; // In-memory storage for demo

  constructor(
    private notificationsGateway: NotificationsGateway,
    @InjectRepository(User)
    private usersRepository: Repository<User>,
    @InjectRepository(Course)
    private coursesRepository: Repository<Course>,
  ) {}

  // Create and send notification
  async createNotification(
    userId: string,
    type: NotificationData['type'],
    title: string,
    message: string,
    data?: any,
  ): Promise<NotificationData> {
    const notification: NotificationData = {
      id: this.generateId(),
      userId,
      type,
      title,
      message,
      data,
      read: false,
      createdAt: new Date(),
    };

    // Store notification (in production, this would be in database)
    this.notifications.push(notification);

    // Send real-time notification
    this.notificationsGateway.sendToUser(userId, 'notification', notification);

    this.logger.log(`Notification sent to user ${userId}: ${title}`);
    return notification;
  }

  // Get user notifications
  async getUserNotifications(
    userId: string,
    limit = 50,
    offset = 0,
  ): Promise<NotificationData[]> {
    return this.notifications
      .filter((n) => n.userId === userId)
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
      .slice(offset, offset + limit);
  }

  // Mark notification as read
  async markAsRead(notificationId: string, userId: string): Promise<boolean> {
    const notification = this.notifications.find(
      (n) => n.id === notificationId && n.userId === userId,
    );

    if (notification) {
      notification.read = true;
      return true;
    }
    return false;
  }

  // Mark all notifications as read for user
  async markAllAsRead(userId: string): Promise<number> {
    let count = 0;
    this.notifications.forEach((n) => {
      if (n.userId === userId && !n.read) {
        n.read = true;
        count++;
      }
    });
    return count;
  }

  // Get unread count
  async getUnreadCount(userId: string): Promise<number> {
    return this.notifications.filter(
      (n) => n.userId === userId && !n.read,
    ).length;
  }

  // Specific notification methods
  async notifyNewAssignment(assignment: Assignment): Promise<void> {
    try {
      // Get all enrolled students
      const enrollments = await this.getEnrolledStudents(assignment.courseId);
      
      // Send notification to each student
      for (const enrollment of enrollments) {
        await this.createNotification(
          enrollment.studentId,
          'assignment',
          'New Assignment Posted',
          `New assignment "${assignment.title}" has been posted in ${assignment.course?.title || 'your course'}`,
          {
            assignmentId: assignment.id,
            courseId: assignment.courseId,
            dueDate: assignment.dueDate,
          },
        );
      }

      // Send real-time notification to course room
      this.notificationsGateway.notifyNewAssignment(assignment.courseId, assignment);
    } catch (error) {
      this.logger.error('Error sending new assignment notifications:', error);
    }
  }

  async notifyAssignmentSubmission(
    assignment: Assignment,
    studentId: string,
  ): Promise<void> {
    try {
      const course = await this.coursesRepository.findOne({
        where: { id: assignment.courseId },
        relations: ['lecturer'],
      });

      if (course?.lecturer) {
        await this.createNotification(
          course.lecturer.id,
          'submission',
          'New Assignment Submission',
          `A student has submitted the assignment "${assignment.title}"`,
          {
            assignmentId: assignment.id,
            courseId: assignment.courseId,
            studentId,
          },
        );

        // Send real-time notification
        this.notificationsGateway.notifyAssignmentSubmission(
          course.lecturer.id,
          { assignment, studentId },
        );
      }
    } catch (error) {
      this.logger.error('Error sending assignment submission notification:', error);
    }
  }

  async notifyGradePosted(
    assignment: Assignment,
    studentId: string,
    grade: number,
  ): Promise<void> {
    try {
      await this.createNotification(
        studentId,
        'grade',
        'Assignment Graded',
        `Your assignment "${assignment.title}" has been graded. Score: ${grade}%`,
        {
          assignmentId: assignment.id,
          courseId: assignment.courseId,
          grade,
        },
      );

      // Send real-time notification
      this.notificationsGateway.notifyGradePosted(studentId, {
        ...assignment,
        grade,
      });
    } catch (error) {
      this.logger.error('Error sending grade notification:', error);
    }
  }

  async notifyEnrollmentUpdate(
    enrollment: Enrollment,
    previousStatus?: string,
  ): Promise<void> {
    try {
      const course = await this.coursesRepository.findOne({
        where: { id: enrollment.courseId },
      });

      if (course) {
        let message = `Your enrollment in "${course.title}" has been updated to ${enrollment.status}`;
        
        if (previousStatus) {
          message = `Your enrollment status in "${course.title}" has changed from ${previousStatus} to ${enrollment.status}`;
        }

        await this.createNotification(
          enrollment.studentId,
          'enrollment',
          'Enrollment Status Updated',
          message,
          {
            courseId: enrollment.courseId,
            enrollmentId: enrollment.id,
            status: enrollment.status,
            previousStatus,
          },
        );

        // Send real-time notification
        this.notificationsGateway.notifyEnrollmentUpdate(
          enrollment.studentId,
          course,
          enrollment.status,
        );
      }
    } catch (error) {
      this.logger.error('Error sending enrollment notification:', error);
    }
  }

  async notifySystemMessage(
    message: string,
    targetRole?: UserRole,
    targetUserId?: string,
  ): Promise<void> {
    try {
      if (targetUserId) {
        // Send to specific user
        await this.createNotification(
          targetUserId,
          'system',
          'System Notification',
          message,
        );
      } else if (targetRole) {
        // Send to all users with specific role
        const users = await this.usersRepository.find({
          where: { role: targetRole },
        });

        for (const user of users) {
          await this.createNotification(
            user.id,
            'system',
            'System Notification',
            message,
          );
        }
      }

      // Send real-time notification
      this.notificationsGateway.notifySystemMessage(message, targetRole);
    } catch (error) {
      this.logger.error('Error sending system notification:', error);
    }
  }

  // Helper methods
  private async getEnrolledStudents(courseId: string): Promise<Enrollment[]> {
    // This would typically use EnrollmentRepository
    // For now, return empty array as placeholder
    return [];
  }

  private generateId(): string {
    return `notif_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }

  // Cleanup old notifications (could be run as a cron job)
  async cleanupOldNotifications(daysOld = 30): Promise<number> {
    const cutoffDate = new Date();
    cutoffDate.setDate(cutoffDate.getDate() - daysOld);

    const initialCount = this.notifications.length;
    this.notifications = this.notifications.filter(
      (n) => n.createdAt > cutoffDate,
    );

    const removedCount = initialCount - this.notifications.length;
    this.logger.log(`Cleaned up ${removedCount} old notifications`);
    return removedCount;
  }
}