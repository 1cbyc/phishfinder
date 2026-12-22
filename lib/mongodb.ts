import { MongoClient } from 'mongodb';

/**
 * Opens a MongoDB connection for a single request.
 *
 * Cloudflare Workers can't share sockets between requests, so callers must
 * open their own client and close it when they finish.
 */
export async function connectToMongo(): Promise<MongoClient> {
  const uri = process.env.MONGODB_URI;
  if (!uri) {
    throw new Error('MONGODB_URI is not set');
  }

  // Workers allow six connections to be opening at once. Polling avoids a
  // second monitoring socket for every member of the replica set.
  return new MongoClient(uri, {
    maxPoolSize: 1,
    serverMonitoringMode: 'poll',
    serverSelectionTimeoutMS: 10000,
  }).connect();
}
