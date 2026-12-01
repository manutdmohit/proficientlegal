import { permanentRedirect } from 'next/navigation';

export default function PostsRedirectPage() {
  permanentRedirect('/blog');
}
