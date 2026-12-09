import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { mkdir, writeFile } from 'fs/promises';
import { join } from 'path';
import { createHash, randomBytes } from 'crypto';

const ALLOWED_MIME_TYPES: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/jpg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/gif': 'gif',
};

const MAX_FILE_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB

interface CloudinaryCredentials {
  cloudName: string;
  apiKey: string;
  apiSecret: string;
}

function parseCloudinaryUrl(rawUrl: string): CloudinaryCredentials {
  const parsed = new URL(rawUrl.trim());
  if (
    parsed.protocol !== 'cloudinary:' ||
    !parsed.hostname ||
    !parsed.username ||
    !parsed.password
  ) {
    throw new Error('Invalid CLOUDINARY_URL format');
  }
  return {
    cloudName: parsed.hostname,
    apiKey: decodeURIComponent(parsed.username),
    apiSecret: decodeURIComponent(parsed.password),
  };
}

async function uploadToCloudinary(
  file: File,
  buffer: Buffer,
  creds: CloudinaryCredentials
): Promise<string> {
  const timestamp = Math.floor(Date.now() / 1000);
  const folder = 'proficientlegal/blog';
  const paramsToSign = `folder=${folder}&timestamp=${timestamp}${creds.apiSecret}`;
  const signature = createHash('sha1').update(paramsToSign).digest('hex');

  const formData = new FormData();
  formData.append(
    'file',
    new Blob([new Uint8Array(buffer)], { type: file.type }),
    file.name
  );
  formData.append('api_key', creds.apiKey);
  formData.append('timestamp', String(timestamp));
  formData.append('folder', folder);
  formData.append('signature', signature);

  const res = await fetch(
    `https://api.cloudinary.com/v1_1/${creds.cloudName}/image/upload`,
    {
      method: 'POST',
      body: formData,
      signal: AbortSignal.timeout(30000),
    }
  );

  if (!res.ok) {
    const errBody = await res.json().catch(() => ({}));
    throw new Error(
      errBody?.error?.message || `Cloudinary upload failed (${res.status})`
    );
  }

  const data = await res.json();
  if (!data?.secure_url) {
    throw new Error('Cloudinary did not return a secure_url');
  }
  return data.secure_url as string;
}

export async function GET() {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user || session.user.role !== 'admin') {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    if (!process.env.CLOUDINARY_URL) {
      return NextResponse.json({ mode: 'local' });
    }

    const creds = parseCloudinaryUrl(process.env.CLOUDINARY_URL);
    const timestamp = Math.floor(Date.now() / 1000);
    const folder = 'proficientlegal/blog';
    const paramsToSign = `folder=${folder}&timestamp=${timestamp}${creds.apiSecret}`;
    const signature = createHash('sha1').update(paramsToSign).digest('hex');

    return NextResponse.json({
      mode: 'cloudinary',
      cloudName: creds.cloudName,
      apiKey: creds.apiKey,
      timestamp,
      folder,
      signature,
    });
  } catch (error) {
    console.error('Error generating upload signature:', error);
    return NextResponse.json(
      {
        error:
          error instanceof Error ? error.message : 'Internal Server Error',
      },
      { status: 500 }
    );
  }
}

export async function POST(req: Request) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user || session.user.role !== 'admin') {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const formData = await req.formData();
    const file = formData.get('file') as File | null;

    if (!file) {
      return NextResponse.json({ error: 'No file uploaded' }, { status: 400 });
    }

    const extension = ALLOWED_MIME_TYPES[file.type];
    if (!extension) {
      return NextResponse.json(
        { error: 'Unsupported image format. Allowed: JPG, PNG, WebP, GIF' },
        { status: 400 }
      );
    }

    if (file.size > MAX_FILE_SIZE_BYTES) {
      return NextResponse.json(
        { error: 'Image size must not exceed 5 MB' },
        { status: 400 }
      );
    }

    const bytes = await file.arrayBuffer();
    const buffer = Buffer.from(bytes);

    if (process.env.CLOUDINARY_URL) {
      const creds = parseCloudinaryUrl(process.env.CLOUDINARY_URL);
      const url = await uploadToCloudinary(file, buffer, creds);
      return NextResponse.json({ url });
    }

    const uniqueId = randomBytes(16).toString('hex');
    const filename = `${uniqueId}.${extension}`;

    const uploadDir = join(process.cwd(), 'public', 'images', 'blog');
    await mkdir(uploadDir, { recursive: true });
    const filepath = join(uploadDir, filename);

    await writeFile(filepath, buffer);

    return NextResponse.json({
      url: `/images/blog/${filename}`,
    });
  } catch (error) {
    console.error('Error uploading file:', error);
    return NextResponse.json(
      {
        error:
          error instanceof Error ? error.message : 'Internal Server Error',
      },
      { status: 500 }
    );
  }
}
