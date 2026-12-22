import { NextResponse } from 'next/server';
import type { Document, FindCursor, MongoClient } from 'mongodb';
import { connectToMongo } from '@/lib/mongodb';

const DB_NAME = process.env.DB_NAME || 'phishdetect';
const COLLECTION_NAME = 'source_blocklists';

interface RowFormat {
  prefix: string;
  separator: string;
  suffix: (rowCount: number) => string;
  format: (doc: Document) => string;
}

/** Streams cursor results as text, then closes the connection. */
function streamRows(client: MongoClient, cursor: FindCursor, row: RowFormat): ReadableStream<Uint8Array> {
  const encoder = new TextEncoder();
  let rowCount = 0;

  return new ReadableStream({
    async pull(controller) {
      try {
        let chunk = rowCount === 0 ? row.prefix : '';
        const more = await cursor.hasNext();
        for (const doc of more ? cursor.readBufferedDocuments() : []) {
          chunk += (rowCount === 0 ? '' : row.separator) + row.format(doc);
          rowCount++;
        }
        if (!more) chunk += row.suffix(rowCount);
        if (chunk) controller.enqueue(encoder.encode(chunk));
        if (!more) {
          controller.close();
          await client.close();
        }
      } catch (error) {
        console.error('Error streaming blocklist:', error);
        controller.error(error);
        await client.close();
      }
    },
    async cancel() {
      await client.close();
    },
  });
}

export async function GET(request: Request) {
  let mongoClient: MongoClient | undefined;
  try {
    const { searchParams } = new URL(request.url);
    const format = searchParams.get('format') || 'json';
    const source = searchParams.get('source');
    const limit = parseInt(searchParams.get('limit') || '0');
    const statsOnly = searchParams.get('stats') === 'true';

    mongoClient = await connectToMongo();
    const db = mongoClient.db(DB_NAME);
    const collection = db.collection(COLLECTION_NAME);

    let query: any = {};
    if (source) {
      query.sources = source;
    }

    if (statsOnly) {
      const totalDomains = await collection.countDocuments(query);
      
      const sourceStats = await collection.aggregate([
        { $match: query },
        { $unwind: '$sources' },
        { $group: { _id: '$sources', count: { $sum: 1 } } },
        { $sort: { count: -1 } },
      ]).toArray();

      const lastUpdatedDoc = await collection.findOne(
        {},
        { sort: { updatedAt: -1 }, projection: { updatedAt: 1 } }
      );

      const stats = {
        total_domains: totalDomains,
        sources: sourceStats.map((s: any) => ({
          name: s._id,
          count: s.count,
        })),
        last_updated: (lastUpdatedDoc as any)?.updatedAt || null,
      };

      return NextResponse.json(stats);
    }

    // Sorting the whole collection exceeds MongoDB's sort memory limit, so only
    // limited requests come back newest first.
    const cursor = collection.find(query);
    if (limit > 0) {
      cursor.sort({ updatedAt: -1 }).limit(limit);
    }

    if (!['json', 'txt', 'plain', 'hosts'].includes(format)) {
      return NextResponse.json({ error: 'Invalid format. Use: json, txt, hosts' }, { status: 400 });
    }

    // The full list is too large to hold in memory, so stream it. The stream
    // takes over closing the connection.
    let stream: ReadableStream<Uint8Array>;
    if (format === 'json') {
      stream = streamRows(mongoClient, cursor, {
        prefix: '{"domains":[',
        separator: ',',
        suffix: (total) => `],"total":${total}}`,
        format: (d) => JSON.stringify({
          domain: d.domain,
          sources: d.sources || [],
          first_seen: d.createdAt,
          last_updated: d.updatedAt,
        }),
      });
    } else {
      stream = streamRows(mongoClient, cursor, {
        prefix: '',
        separator: '\n',
        suffix: () => '',
        format: (d) => (format === 'hosts' ? `0.0.0.0 ${d.domain}` : d.domain),
      });
    }
    mongoClient = undefined;

    if (format === 'json') {
      return new NextResponse(stream, { headers: { 'Content-Type': 'application/json' } });
    }
    const filename = format === 'hosts' ? 'phishfinder-hosts.txt' : 'phishfinder-blocklist.txt';
    return new NextResponse(stream, {
      headers: {
        'Content-Type': 'text/plain',
        'Content-Disposition': `attachment; filename="${filename}"`,
      },
    });
  } catch (error: any) {
    console.error('Error fetching blocklist:', error);
    return NextResponse.json(
      { error: 'An internal server error occurred.' },
      { status: 500 }
    );
  } finally {
    await mongoClient?.close();
  }
}
