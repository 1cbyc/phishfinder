import { NextResponse } from "next/server";
import type { MongoClient } from "mongodb";
import { connectToMongo } from "@/lib/mongodb";
import { parseLink } from "@/lib/links";
import { overLimit } from "@/lib/rateLimit";

const DB_NAME = process.env.DB_NAME || 'phishdetect';
const COLLECTION_NAME = 'user_submissions';
const REPORTS_PER_HOUR = 10;

export async function POST(request: Request) {
  let mongoClient: MongoClient | undefined;
  try {
    const body = await request.json();

    if (!body?.url || typeof body.url !== 'string') {
      return NextResponse.json({ error: "URL is required and must be a string." }, { status: 400 });
    }

    const url = parseLink(body.url)?.href;
    if (!url) {
        return NextResponse.json({ error: "Invalid URL format." }, { status: 400 });
    }

    mongoClient = await connectToMongo();
    const db = mongoClient.db(DB_NAME);
    const tooMany = await overLimit(db, request, 'report', REPORTS_PER_HOUR, 60 * 60);
    if (tooMany) return tooMany;
    const collection = db.collection(COLLECTION_NAME);

    await collection.updateOne(
      { url: url },
      {
        $set: { updatedAt: new Date() },
        $setOnInsert: { url: url, status: 'pending', createdAt: new Date() }
      },
      { upsert: true }
    );

    console.log(`URL reported and added/updated in submissions: ${url}`);

    return NextResponse.json({ message: "Thank you. We'll review this link before it affects any results." }, { status: 200 });
  } catch (error) {
    console.error("Error in report endpoint:", error);
    if (error instanceof SyntaxError) {
        return NextResponse.json({ error: "Invalid JSON in request body." }, { status: 400 });
    }
    return NextResponse.json(
      { error: "An internal server error occurred." },
      { status: 500 },
    );
  } finally {
    await mongoClient?.close();
  }
}
