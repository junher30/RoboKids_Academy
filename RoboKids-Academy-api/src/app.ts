import 'reflect-metadata'
import { Module } from '@nestjs/common'
import { HistoryController } from './administration/history.controller.js'
import { RecognitionsController } from './administration/recognitions.controller.js'
import { UsersController } from './administration/users.controller.js'
import { json } from 'express'
import { ImportController } from './administration/import.controller.js'
import { AgendaController } from './school/agenda.controller.js'
import { AttendanceController } from './school/attendance.controller.js'
import { CircularsController } from './school/circulars.controller.js'
import { GovernmentController } from './school/government.controller.js'
import { OfficeHoursController } from './school/office-hours.controller.js'
import { TasksController } from './school/tasks.controller.js'
import { PhotosController } from './identity/photos.controller.js'
import { AcademicController } from './academics/academic.controller.js'
import { ClassScheduleController } from './academics/class-schedule.controller.js'
import { StructureController } from './academics/structure.controller.js'
import { APP_GUARD, NestFactory } from '@nestjs/core'
import type { NestExpressApplication } from '@nestjs/platform-express'
import { GroupsController } from './academics/groups.controller.js'
import { LearningController } from './assessments/learning.controller.js'
import { ReviewsController } from './assessments/reviews.controller.js'
import { Database } from './database.js'
import { KitsController } from './discovery/kits.controller.js'
import { MessagesController } from './messaging/messages.controller.js'
import { AccessGuard } from './identity/access.guard.js'
import { AuthController } from './identity/auth.controller.js'
import { AuthService } from './identity/auth.service.js'
import { ProjectsController } from './projects/projects.controller.js'
import { RewardsController } from './rewards/rewards.controller.js'

@Module({
  controllers: [ImportController, AgendaController, AttendanceController, CircularsController, GovernmentController, OfficeHoursController, TasksController, PhotosController,
    AcademicController, StructureController, UsersController, RecognitionsController, HistoryController, ClassScheduleController, AuthController, GroupsController, KitsController, LearningController, MessagesController, ProjectsController, ReviewsController, RewardsController],
  providers: [Database, AuthService, { provide: APP_GUARD, useClass: AccessGuard }],
})
class AppModule {}

export async function createApp() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule, { logger: ['error', 'warn'], bodyParser: false })
  app.setGlobalPrefix('v1')
  app.disable('x-powered-by')
  if (process.env.TRUST_PROXY) app.set('trust proxy', process.env.TRUST_PROXY)
  app.use((_: unknown, response: { setHeader(name: string, value: string): void }, next: () => void) => {
    response.setHeader('Cache-Control', 'no-store')
    next()
  })
  // Las listas de estudiantes superan el límite general de 100 kB; el resto de rutas lo conserva.
  app.use('/v1/admin/import', json({ limit: '1mb' }))
  app.use(json())
  app.enableShutdownHooks()
  return app
}
