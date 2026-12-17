import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import connectDB from '@/app/config/database';
import ContactDetails from '@/app/models/ContactDetails';

export async function PUT(request: Request) {
  try {
    const session = await getServerSession(authOptions);
    if (!session || session.user.role !== 'admin') {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body: unknown = await request.json();
    if (typeof body !== 'object' || body === null || Array.isArray(body)) {
      return NextResponse.json(
        { error: 'Address and phone are required' },
        { status: 400 }
      );
    }

    const addressValue = 'address' in body ? body.address : undefined;
    const phoneValue = 'phone' in body ? body.phone : undefined;
    const address =
      typeof addressValue === 'string' ? addressValue.trim() : '';
    const phone = typeof phoneValue === 'string' ? phoneValue.trim() : '';

    if (!address || !phone) {
      return NextResponse.json(
        { error: 'Address and phone are required' },
        { status: 400 }
      );
    }

    if (address.length > 200 || phone.length > 50) {
      return NextResponse.json(
        { error: 'Address or phone exceeds the maximum length' },
        { status: 400 }
      );
    }

    await connectDB();
    const contactDetails = await ContactDetails.findOneAndUpdate(
      { key: 'primary' },
      { $set: { address, phone } },
      { new: true, upsert: true, runValidators: true, setDefaultsOnInsert: true }
    ).select('address phone');

    return NextResponse.json(contactDetails);
  } catch (error) {
    console.error('Error updating contact details:', error);
    return NextResponse.json(
      { error: 'Failed to update contact details' },
      { status: 500 }
    );
  }
}
