import { Controller, Get, Param, Patch, Post } from '@nestjs/common';
import { CurrentActor, type RequestActor } from '../../common/guards/auth.guard.js';
import { NotificationsService } from './notifications.service.js';

@Controller('notifications')
export class NotificationsController {
  constructor(private readonly notificationsService: NotificationsService) {}

  @Get()
  async getMyNotifications(@CurrentActor() actor: RequestActor) {
    return this.notificationsService.getMyNotifications(actor.userId);
  }

  @Patch(':id/read')
  async markAsRead(
    @CurrentActor() actor: RequestActor,
    @Param('id') id: string,
  ) {
    return this.notificationsService.markAsRead(actor.userId, id);
  }

  @Post('read-all')
  async markAllAsRead(@CurrentActor() actor: RequestActor) {
    return this.notificationsService.markAllAsRead(actor.userId);
  }
}
