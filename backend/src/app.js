import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { config } from './config.js';
import { createAuthRouter } from './routes/auth.js';
import { errorHandler, notFound } from './middleware/errorHandler.js';
import adminMembersRouter from './routes/adminMembers.js';
import adminCoachesRouter from './routes/adminCoaches.js';
import coachRouter from './routes/coach.js';
import coachStudentsRouter from './routes/coachStudents.js';
import adminProgramsRouter from './routes/adminPrograms.js';
import studentRouter from './routes/student.js';
import adminReportsRouter from './routes/adminReports.js';
import adminDashboardRouter from './routes/adminDashboard.js';
import { createExerciseLibraryRouter } from './routes/exerciseLibrary.js';
import platformRouter from './routes/platform.js';
import coachMembersRouter from './routes/coachMembers.js';
import coachReportsRouter from './routes/coachReports.js';
import supplementsRouter from './routes/supplements.js';

export function createApp({ userRepository } = {}) {
  const app = express();

  app.use(helmet());
  app.use(cors({ origin: config.frontendUrl, exposedHeaders: ['ETag', 'Content-Range', 'Accept-Ranges'] }));
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (req, res) => {
    res.json({ status: 'ok' });
  });
  app.get('/api/public/overview', (req, res) => {
    res.json({ stats: [
      { value: '+۱۲۰', label: 'باشگاه فعال' },
      { value: '+۸ هزار', label: 'ورزشکار' },
      { value: '+۳۵۰', label: 'مربی حرفه‌ای' },
    ] });
  });
  app.use('/api/auth', createAuthRouter(userRepository));
  app.use('/api/platform', platformRouter);
  app.use('/api/platform/exercises', createExerciseLibraryRouter('superadmin'));
  app.use('/api/coach/students', coachMembersRouter);
  app.use('/api/coach/reports', coachReportsRouter);
  app.use('/api/coach/supplements', supplementsRouter);
  app.use('/api/admin/members', adminMembersRouter);
  app.use('/api/admin/coaches', adminCoachesRouter);
  app.use('/api/coach/exercises', createExerciseLibraryRouter('coach'));
  app.use('/api/admin/exercises', createExerciseLibraryRouter('admin'));
  app.use('/api/coach', coachRouter);
  app.use('/api/admin/coaches', coachStudentsRouter);
  app.use('/api/admin/programs', adminProgramsRouter);
  app.use('/api/admin/reports', adminReportsRouter);
  app.use('/api/admin/dashboard', adminDashboardRouter);
  app.use('/api/student', studentRouter);

  app.use(notFound);
  app.use(errorHandler);

  return app;
}
