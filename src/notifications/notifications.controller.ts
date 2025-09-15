import {
  Controller,
  Get,
  Post,
  Patch,
  Param,
  Query,
  Body,
  UseGuards,
  Request,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiBearerAuth } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { UserRole } from '../users/entities/user.entity';
import { NotificationsService, NotificationData } from './notifications.service';

@ApiTags('notifications')
@Controller('notifications')
@UseGuards(JwtAuthGuard)
@ApiBearerAuth()
export class NotificationsController {
  constructor(private readonly notificationsService: NotificationsService) {}

  @Get()
  @ApiOperation({ summary: 'Get user notifications' })
  @ApiResponse({
    status: 200,
    description: 'List of user notifications',
    schema: {
      type: 'object',
      properties: {
        notifications: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              id: { type: 'string' },
              userId: { type: 'string' },
              type: { type: 'string', enum: ['assignment', 'submission', 'grade', 'enrollment', 'system', 'course'] },
              title: { type: 'string' },
              message: { type: 'string' },
              data: { type: 'object' },
              read: { type: 'boolean' },
              createdAt: { type: 'string', format: 'date-time' },
            },
          },
        },
        total: { type: 'number' },
        unreadCount: { type: 'number' },
      },
    },
  })
  async getNotifications(
    @Request() req,
    @Query('limit') limit?: string,
    @Query('offset') offset?: string,
  ) {
    const userId = req.user.sub;
    const limitNum = limit ? parseInt(limit, 10) : 50;
    const offsetNum = offset ? parseInt(offset, 10) : 0;

    const [notifications, unreadCount] = await Promise.all([
      this.notificationsService.getUserNotifications(userId, limitNum, offsetNum),
      this.notificationsService.getUnreadCount(userId),
    ]);

    return {
      notifications,
      total: notifications.length,
      unreadCount,
    };
  }

  @Get('unread-count')
  @ApiOperation({ summary: 'Get unread notifications count' })
  @ApiResponse({
    status: 200,
    description: 'Number of unread notifications',
    schema: {
      type: 'object',
      properties: {
        count: { type: 'number' },
      },
    },
  })
  async getUnreadCount(@Request() req) {
    const userId = req.user.sub;
    const count = await this.notificationsService.getUnreadCount(userId);
    return { count };
  }

  @Patch(':id/read')
  @ApiOperation({ summary: 'Mark notification as read' })
  @ApiResponse({
    status: 200,
    description: 'Notification marked as read',
    schema: {
      type: 'object',
      properties: {
        success: { type: 'boolean' },
        message: { type: 'string' },
      },
    },
  })
  async markAsRead(@Request() req, @Param('id') notificationId: string) {
    const userId = req.user.sub;
    const success = await this.notificationsService.markAsRead(
      notificationId,
      userId,
    );

    return {
      success,
      message: success
        ? 'Notification marked as read'
        : 'Notification not found',
    };
  }

  @Patch('mark-all-read')
  @ApiOperation({ summary: 'Mark all notifications as read' })
  @ApiResponse({
    status: 200,
    description: 'All notifications marked as read',
    schema: {
      type: 'object',
      properties: {
        count: { type: 'number' },
        message: { type: 'string' },
      },
    },
  })
  async markAllAsRead(@Request() req) {
    const userId = req.user.sub;
    const count = await this.notificationsService.markAllAsRead(userId);

    return {
      count,
      message: `${count} notifications marked as read`,
    };
  }

  @Post('system')
  @UseGuards(RolesGuard)
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Send system notification (Admin only)' })
  @ApiResponse({
    status: 201,
    description: 'System notification sent',
    schema: {
      type: 'object',
      properties: {
        success: { type: 'boolean' },
        message: { type: 'string' },
      },
    },
  })
  async sendSystemNotification(
    @Body()
    body: {
      message: string;
      targetRole?: UserRole;
      targetUserId?: string;
    },
  ) {
    await this.notificationsService.notifySystemMessage(
      body.message,
      body.targetRole,
      body.targetUserId,
    );

    return {
      success: true,
      message: 'System notification sent successfully',
    };
  }

  @Post('test')
  @UseGuards(RolesGuard)
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Send test notification (Admin only)' })
  @ApiResponse({
    status: 201,
    description: 'Test notification sent',
  })
  async sendTestNotification(@Request() req) {
    const userId = req.user.sub;
    
    await this.notificationsService.createNotification(
      userId,
      'system',
      'Test Notification',
      'This is a test notification to verify the system is working correctly.',
      { test: true, timestamp: new Date() },
    );

    return {
      success: true,
      message: 'Test notification sent successfully',
    };
  }

  @Get('types')
  @ApiOperation({ summary: 'Get available notification types' })
  @ApiResponse({
    status: 200,
    description: 'List of notification types',
    schema: {
      type: 'object',
      properties: {
        types: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              type: { type: 'string' },
              description: { type: 'string' },
              icon: { type: 'string' },
            },
          },
        },
      },
    },
  })
  getNotificationTypes() {
    return {
      types: [
        {
          type: 'assignment',
          description: 'New assignments and assignment updates',
          icon: '📝',
        },
        {
          type: 'submission',
          description: 'Assignment submissions (for lecturers)',
          icon: '📤',
        },
        {
          type: 'grade',
          description: 'Grade notifications',
          icon: '📊',
        },
        {
          type: 'enrollment',
          description: 'Course enrollment updates',
          icon: '🎓',
        },
        {
          type: 'course',
          description: 'Course-related notifications',
          icon: '📚',
        },
        {
          type: 'system',
          description: 'System announcements and updates',
          icon: '🔔',
        },
      ],
    };
  }
}