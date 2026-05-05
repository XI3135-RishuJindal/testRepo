import pino from 'pino';

export const logger = pino({
  level: process.env['LOG_LEVEL'] ?? 'info',
  ...(process.env['NODE_ENV'] !== 'production' && {
    transport: {
      target: 'pino-pretty',
      options: { colorize: true },
    },
  }),
  base: {
    service: 'S-IDENTITY',
    orgId: '95bd4e80-e002-4fe5-ab71-fa85aad9fec8',
    projectId: '9f32d71f-e3f0-4b7c-80e0-0dd79fd1c6fa',
  },
});
