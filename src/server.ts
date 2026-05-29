import { createApp } from './app';
import { initDatabase } from './models/database';
import { env } from './config/env';

async function bootstrap() {
  try {
    await initDatabase();
    const { app } = await createApp();

    app.listen(env.PORT, () => {
      console.log(`🚀 Marine RAG Server running on port ${env.PORT}`);
      console.log(`📚 Environment: ${env.NODE_ENV}`);
      console.log(`🔐 JWT Auth: Enabled`);
      console.log(`🧠 Vector Store: pgvector (hybrid search enabled)`);
    });
  } catch (err) {
    console.error('Failed to start server:', err);
    process.exit(1);
  }
}

bootstrap();