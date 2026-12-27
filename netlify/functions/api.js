import serverless from 'serverless-http';
import { connectDB } from '../../server/config/db.js';
import { createApp } from '../../server/app.js';

const app = createApp({ serveStatic: false });
const serverlessHandler = serverless(app, {
  binary: ['application/pdf'],
});

export async function handler(event, context) {
  context.callbackWaitsForEmptyEventLoop = false;
  await connectDB();
  return serverlessHandler(event, context);
}
