import serverless from 'serverless-http';
import { connectDB } from '../../server/config/db.js';
import { createApp } from '../../server/app.js';

const app = createApp({ serveStatic: false });
const serverlessHandler = serverless(app, {
  binary: ['application/pdf', 'image/png', 'image/jpeg', 'image/webp', 'image/gif'],
});

export async function handler(event, context) {
  context.callbackWaitsForEmptyEventLoop = false;
  try {
    await connectDB();
    return await serverlessHandler(event, context);
  } catch (error) {
    console.error('[NETLIFY API ERROR]', error);
    return {
      statusCode: 500,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ error: 'Server error while processing the request.' }),
    };
  }
}
