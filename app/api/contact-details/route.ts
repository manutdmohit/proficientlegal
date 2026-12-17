import { NextResponse } from 'next/server';
import connectDB from '@/app/config/database';
import ContactDetails from '@/app/models/ContactDetails';
import { DEFAULT_CONTACT_DETAILS } from '@/lib/contact-details';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    await connectDB();
    const contactDetails = await ContactDetails.findOne({ key: 'primary' })
      .select('address phone')
      .lean();

    return NextResponse.json(contactDetails || DEFAULT_CONTACT_DETAILS);
  } catch (error) {
    console.error('Error fetching contact details:', error);
    return NextResponse.json(
      { error: 'Failed to fetch contact details' },
      { status: 500 }
    );
  }
}
