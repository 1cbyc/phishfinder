import { MongoClient } from 'mongodb';

export async function connectToMongo(): Promise<MongoClient> {
  const uri = process.env.MONGODB_URI;
  if (!uri) {
    throw new Error('MONGODB_URI is not set');
  }

  return new MongoClient(uri, {
    maxPoolSize: 1,
    serverMonitoringMode: 'poll',
    serverSelectionTimeoutMS: 10000,
  }).connect();
}
