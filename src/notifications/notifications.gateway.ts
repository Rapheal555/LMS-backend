import {
  WebSocketGateway,
  WebSocketServer,
  SubscribeMessage,
  MessageBody,
  ConnectedSocket,
  OnGatewayConnection,
  OnGatewayDisconnect,
} from '@nestjs/websockets';
import { Server, Socket } from 'socket.io';
import { Injectable, Logger } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';

interface AuthenticatedSocket extends Socket {
  userId?: string;
  userRole?: string;
}

@Injectable()
@WebSocketGateway({
  cors: {
    origin: process.env.FRONTEND_URL || 'http://localhost:3000',
    credentials: true,
  },
  namespace: '/notifications',
})
export class NotificationsGateway
  implements OnGatewayConnection, OnGatewayDisconnect
{
  @WebSocketServer()
  server: Server;

  private readonly logger = new Logger(NotificationsGateway.name);
  private connectedUsers = new Map<string, AuthenticatedSocket>();

  constructor(private jwtService: JwtService) {}

  async handleConnection(client: AuthenticatedSocket) {
    try {
      const token = client.handshake.auth?.token;
      if (!token) {
        client.disconnect();
        return;
      }

      const payload = this.jwtService.verify(token);
      client.userId = payload.sub;
      client.userRole = payload.role;

      this.connectedUsers.set(client.userId, client);
      this.logger.log(`User ${client.userId} connected`);

      // Join user to their personal room
      client.join(`user_${client.userId}`);

      // Join role-based rooms
      if (client.userRole) {
        client.join(`role_${client.userRole}`);
      }
    } catch (error) {
      this.logger.error('Authentication failed:', error);
      client.disconnect();
    }
  }

  handleDisconnect(client: AuthenticatedSocket) {
    if (client.userId) {
      this.connectedUsers.delete(client.userId);
      this.logger.log(`User ${client.userId} disconnected`);
    }
  }

  @SubscribeMessage('join_course')
  handleJoinCourse(
    @MessageBody() data: { courseId: string },
    @ConnectedSocket() client: AuthenticatedSocket,
  ) {
    client.join(`course_${data.courseId}`);
    this.logger.log(`User ${client.userId} joined course ${data.courseId}`);
  }

  @SubscribeMessage('leave_course')
  handleLeaveCourse(
    @MessageBody() data: { courseId: string },
    @ConnectedSocket() client: AuthenticatedSocket,
  ) {
    client.leave(`course_${data.courseId}`);
    this.logger.log(`User ${client.userId} left course ${data.courseId}`);
  }

  // Notification sending methods
  sendToUser(userId: string, event: string, data: any) {
    this.server.to(`user_${userId}`).emit(event, data);
  }

  sendToCourse(courseId: string, event: string, data: any) {
    this.server.to(`course_${courseId}`).emit(event, data);
  }

  sendToRole(role: string, event: string, data: any) {
    this.server.to(`role_${role}`).emit(event, data);
  }

  broadcastToAll(event: string, data: any) {
    this.server.emit(event, data);
  }

  // Specific notification types
  notifyNewAssignment(courseId: string, assignment: any) {
    this.sendToCourse(courseId, 'new_assignment', {
      type: 'assignment',
      title: 'New Assignment Posted',
      message: `New assignment "${assignment.title}" has been posted`,
      data: assignment,
      timestamp: new Date(),
    });
  }

  notifyAssignmentSubmission(lecturerId: string, submission: any) {
    this.sendToUser(lecturerId, 'assignment_submission', {
      type: 'submission',
      title: 'New Assignment Submission',
      message: `A student has submitted an assignment`,
      data: submission,
      timestamp: new Date(),
    });
  }

  notifyGradePosted(studentId: string, assignment: any) {
    this.sendToUser(studentId, 'grade_posted', {
      type: 'grade',
      title: 'Assignment Graded',
      message: `Your assignment "${assignment.title}" has been graded`,
      data: assignment,
      timestamp: new Date(),
    });
  }

  notifyEnrollmentUpdate(studentId: string, course: any, status: string) {
    this.sendToUser(studentId, 'enrollment_update', {
      type: 'enrollment',
      title: 'Enrollment Status Updated',
      message: `Your enrollment in "${course.title}" is now ${status}`,
      data: { course, status },
      timestamp: new Date(),
    });
  }

  notifySystemMessage(message: string, targetRole?: string) {
    const notification = {
      type: 'system',
      title: 'System Notification',
      message,
      timestamp: new Date(),
    };

    if (targetRole) {
      this.sendToRole(targetRole, 'system_message', notification);
    } else {
      this.broadcastToAll('system_message', notification);
    }
  }
}