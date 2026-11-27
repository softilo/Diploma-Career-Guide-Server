import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { createObserveModule } from '@nestjs/observe';
import { PrismaModule } from './prisma/prisma.module.js';
import { AuthModule } from './modules/auth/auth.module.js';
import { DepartmentsModule } from './modules/departments/departments.module.js';
import { TracksModule } from './modules/tracks/tracks.module.js';
import { CommunityModule } from './modules/community/community.module.js';
import { PlanModule } from './modules/plan/plan.module.js';
import { StaffModule } from './modules/staff/staff.module.js';
import { NotificationsModule } from './modules/notifications/notifications.module.js';
import { MentorshipModule } from './modules/mentorship/mentorship.module.js';
import { SearchModule } from './modules/search/search.module.js';
import { PortfolioModule } from './modules/portfolio/portfolio.module.js';
import { AppController } from './app.controller.js';
import { AppService } from './app.service.js';

export const { ObserveModule, ObserveInstrument } = createObserveModule();

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
    }),
    ObserveModule.forRoot({
      enabled: Boolean(
        process.env.OBSERVE_APP_KEY && process.env.OBSERVE_APP_SECRET,
      ),
      appKey: process.env.OBSERVE_APP_KEY,
      appSecret: process.env.OBSERVE_APP_SECRET,
      serviceId: 'diploma-career-guide-server',
    }),
    PrismaModule,
    AuthModule,
    DepartmentsModule,
    TracksModule,
    CommunityModule,
    PlanModule,
    StaffModule,
    NotificationsModule,
    MentorshipModule,
    SearchModule,
    PortfolioModule,
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
