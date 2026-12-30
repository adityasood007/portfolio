import mongoose from 'mongoose';

let lastError = null;
let listenersAttached = false;
let connectPromise = null;

function describeConnectionError(error) {
  const name = typeof error?.name === 'string' ? error.name : 'ConnectionError';
  const code = typeof error?.code === 'string' || typeof error?.code === 'number'
    ? ` [${error.code}]`
    : '';
  return `${name}${code}`;
}

export async function connectDB() {
  if (mongoose.connection.readyState === 1) return true;
  if (connectPromise) return connectPromise;

  const uri = (process.env.MONGODB_URI || '').trim();
  if (!uri) {
    lastError = 'MissingMONGODB_URI';
    console.warn('  [MongoDB] MONGODB_URI is not configured.');
    return false;
  }

  mongoose.set('strictQuery', true);

  if (!listenersAttached) {
    listenersAttached = true;
    mongoose.connection.on('connected', () => {
      lastError = null;
      console.log(`  [MongoDB] Connected -> ${mongoose.connection.host}:${mongoose.connection.port}/${mongoose.connection.name}`);
    });

    mongoose.connection.on('error', (err) => {
      lastError = describeConnectionError(err);
      console.error('  [MongoDB] Connection error:', lastError);
    });

    mongoose.connection.on('disconnected', () => {
      console.warn('  [MongoDB] Disconnected');
    });
  }

  connectPromise = mongoose
    .connect(uri, {
      serverSelectionTimeoutMS: 4000,
    })
    .then(() => true)
    .catch((err) => {
      lastError = describeConnectionError(err);
      console.warn(`  [MongoDB] Could not connect to the configured database (${lastError}).`);
      console.warn('  [MongoDB] Check the connection URI and Atlas Network Access settings.');
      return false;
    })
    .finally(() => {
      connectPromise = null;
    });

  return connectPromise;
}

export function isDBConnected() {
  return mongoose.connection.readyState === 1;
}

export function getDBStatus() {
  const states = ['disconnected', 'connected', 'connecting', 'disconnecting'];
  const state = states[mongoose.connection.readyState] || 'unknown';
  return {
    connected: mongoose.connection.readyState === 1,
    state,
    database: mongoose.connection.name || null,
    host: mongoose.connection.host || null,
    lastError: mongoose.connection.readyState === 1 ? null : lastError,
  };
}
