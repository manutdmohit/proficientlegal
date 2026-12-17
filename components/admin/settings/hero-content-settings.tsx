'use client';

import { useEffect, useState, type FormEvent } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { HERO_CONTENT } from '@/lib/constants';

interface HeroContent {
  headline: string;
  subtitle: string;
}

function isHeroContent(value: unknown): value is HeroContent {
  return (
    typeof value === 'object' &&
    value !== null &&
    'headline' in value &&
    typeof value.headline === 'string' &&
    'subtitle' in value &&
    typeof value.subtitle === 'string'
  );
}

export function HeroContentSettings() {
  const [content, setContent] = useState<HeroContent>(HERO_CONTENT);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const controller = new AbortController();

    fetch('/api/hero-content', {
      cache: 'no-store',
      signal: controller.signal,
    })
      .then(async (response) => {
        const data: unknown = await response.json();
        if (!response.ok) {
          const message =
            typeof data === 'object' &&
            data !== null &&
            'error' in data &&
            typeof data.error === 'string'
              ? data.error
              : 'Failed to load hero content';
          throw new Error(message);
        }
        if (!isHeroContent(data)) {
          throw new Error('Invalid hero content response');
        }
        setContent({ headline: data.headline, subtitle: data.subtitle });
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted) return;
        console.error('Error loading hero content settings:', error);
        toast.error(
          error instanceof Error ? error.message : 'Failed to load hero content'
        );
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });

    return () => controller.abort();
  }, []);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSaving(true);

    try {
      const response = await fetch('/api/admin/settings/hero-content', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(content),
      });
      const data: unknown = await response.json();

      if (!response.ok) {
        const message =
          typeof data === 'object' &&
          data !== null &&
          'error' in data &&
          typeof data.error === 'string'
            ? data.error
            : 'Failed to update hero content';
        throw new Error(message);
      }
      if (!isHeroContent(data)) {
        throw new Error('Invalid hero content response');
      }

      setContent({ headline: data.headline, subtitle: data.subtitle });
      toast.success('Hero content updated successfully');
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : 'Failed to update hero content'
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="space-y-2">
        <Label htmlFor="hero-headline">Hero headline</Label>
        <Input
          id="hero-headline"
          value={content.headline}
          maxLength={180}
          onChange={(event) =>
            setContent((current) => ({
              ...current,
              headline: event.target.value,
            }))
          }
          disabled={loading}
          required
        />
        <p className="text-sm text-muted-foreground">
          {content.headline.length}/180 characters
        </p>
      </div>
      <div className="space-y-2">
        <Label htmlFor="hero-subtitle">Hero subtitle</Label>
        <Textarea
          id="hero-subtitle"
          value={content.subtitle}
          maxLength={600}
          rows={4}
          onChange={(event) =>
            setContent((current) => ({
              ...current,
              subtitle: event.target.value,
            }))
          }
          disabled={loading}
          required
        />
        <p className="text-sm text-muted-foreground">
          {content.subtitle.length}/600 characters
        </p>
      </div>
      <Button type="submit" disabled={loading || saving}>
        {loading ? 'Loading...' : saving ? 'Saving...' : 'Save Hero Content'}
      </Button>
    </form>
  );
}
