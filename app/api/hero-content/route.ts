import { NextResponse } from 'next/server';
import connectDB from '@/app/config/database';
import HeroContent from '@/app/models/HeroContent';
import { HERO_CONTENT } from '@/lib/constants';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    await connectDB();
    const savedContent = await HeroContent.findOne({ key: 'homepage' })
      .select('headline subtitle')
      .lean();

    return NextResponse.json(
      savedContent
        ? {
            headline: savedContent.headline,
            subtitle: savedContent.subtitle,
          }
        : HERO_CONTENT
    );
  } catch (error) {
    console.error('Error fetching homepage hero content:', error);
    return NextResponse.json(
      { error: 'Failed to fetch homepage hero content' },
      { status: 500 }
    );
  }
}
