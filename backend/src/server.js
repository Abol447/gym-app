import { createApp } from './app.js';
import { config } from './config.js';
import { initializeDatabase } from './database/initialize.js';

try {
  await initializeDatabase();
  createApp().listen(config.port, () => {
    console.log(`Gym API is running at http://localhost:${config.port}`);
    console.log(`MySQL connected: ${config.database.host}:${config.database.port}/${config.database.name}`);
  });
} catch (error) {
  console.error('Could not connect to MySQL:', error.message);
  process.exit(1);
}

