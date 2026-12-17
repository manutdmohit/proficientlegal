import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import connectDB from '@/app/config/database';
import HeroContent from '@/app/models/HeroContent';

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export async function PUT(request: Request) {
  try {
    const session = await getServerSession(authOptions);
    if (!session || session.user.role !== 'admin') {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body: unknown = await request.json();
    if (!isRecord(body)) {
      return NextResponse.json(
        { error: 'Headline and subtitle are required' },
        { status: 400 }
      );
    }

    const headline =
      typeof body.headline === 'string' ? body.headline.trim() : '';
    const subtitle =
      typeof body.subtitle === 'string' ? body.subtitle.trim() : '';

    if (!headline || !subtitle) {
      return NextResponse.json(
        { error: 'Headline and subtitle are required' },
        { status: 400 }
      );
    }

    if (headline.length > 180 || subtitle.length > 600) {
      return NextResponse.json(
        { error: 'Headline or subtitle exceeds the maximum length' },
        { status: 400 }
      );
    }

    await connectDB();
    const savedContent = await HeroContent.findOneAndUpdate(
      { key: 'homepage' },
      { $set: { headline, subtitle } },
      {
        new: true,
        upsert: true,
        runValidators: true,
        setDefaultsOnInsert: true,
      }
    )
      .select('headline subtitle')
      .lean();

    return NextResponse.json({
      headline: savedContent?.headline ?? headline,
      subtitle: savedContent?.subtitle ?? subtitle,
    });
  } catch (error) {
    console.error('Error updating homepage hero content:', error);
    return NextResponse.json(
      { error: 'Failed to update homepage hero content' },
      { status: 500 }
    );
  }
}
