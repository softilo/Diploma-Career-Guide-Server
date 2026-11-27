import { createConfiguredApp } from './app.setup.js';

async function bootstrap() {
  const app = await createConfiguredApp();
  const port = process.env.PORT || 5000;
  await app.listen(port);
  console.log(`DCG Server running on http://localhost:${port}/api/v1`);
  console.log(`Swagger Docs available on http://localhost:${port}/api/docs`);
}

bootstrap();
