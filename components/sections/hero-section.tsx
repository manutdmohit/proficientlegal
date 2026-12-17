'use client';

import Image from 'next/image';
import { Button } from '@/components/ui/button';
import { motion } from 'framer-motion';
import HeroTextAnimation from '@/components/hero-text-animation';
import Link from 'next/link';
import { MessageSquare, Briefcase } from 'lucide-react';
import { useEffect, useState } from 'react';
import { HERO_CONTENT } from '@/lib/constants';

/**
 * Hero section component displayed at the top of the homepage.
 * Features a full-width background image with animated text overlay.
 *
 * Uses framer-motion for entrance animations and custom text animation
 * for the main heading to create a professional, engaging first impression.
 */
export function HeroSection() {
  const [imageError, setImageError] = useState(false);
  const [imageLoading, setImageLoading] = useState(true);
  const [heroContent, setHeroContent] = useState<{
    headline: string;
    subtitle: string;
  }>(HERO_CONTENT);
  const [currentImageSrc, setCurrentImageSrc] = useState(
    '/sydney-opera-house-hq.png',
  );

  useEffect(() => {
    const controller = new AbortController();

    fetch('/api/hero-content', {
      cache: 'no-store',
      signal: controller.signal,
    })
      .then(async (response) => {
        const data: unknown = await response.json();
        if (!response.ok) {
          throw new Error('Failed to load homepage hero content');
        }
        if (
          typeof data !== 'object' ||
          data === null ||
          !('headline' in data) ||
          typeof data.headline !== 'string' ||
          !('subtitle' in data) ||
          typeof data.subtitle !== 'string'
        ) {
          throw new Error('Invalid homepage hero content response');
        }
        setHeroContent({ headline: data.headline, subtitle: data.subtitle });
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted) return;
        console.error('Error loading homepage hero content:', error);
      });

    return () => controller.abort();
  }, []);

  return (
    <section className="relative hero-section">
      {/* Semi-transparent gradient overlay to improve text readability */}
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 1 }}
        className="absolute inset-0 bg-gradient-to-r from-[#003b73]/60 to-transparent z-10"
      ></motion.div>

      {/* Background image container with fixed height */}
      <div className="relative h-[500px] md:h-[700px] w-full bg-gradient-to-br from-blue-900 to-blue-700">
        {!imageError ? (
          <Image
            src={currentImageSrc}
            alt="Best Lawyers in Sydney - Proficient Legal's headquarters in Sydney CBD, offering expert legal services in family law, property law, and immigration law"
            fill
            className="object-cover object-center"
            priority
            quality={100}
            sizes="100vw"
            placeholder="blur"
            blurDataURL="data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAYEBQYFBAYGBQYHBwYIChAKCgkJChQODwwQFxQYGBcUFhYaHSUfGhsjHBYWICwgIyYnKSopGR8tMC0oMCUoKSj/2wBDAQcHBwoIChMKChMoGhYaKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCj/wAARCAABAAEDASIAAhEBAxEB/8QAFQABAQAAAAAAAAAAAAAAAAAAAAv/xAAUEAEAAAAAAAAAAAAAAAAAAAAA/8QAFQEBAQAAAAAAAAAAAAAAAAAAAAX/xAAUEQEAAAAAAAAAAAAAAAAAAAAA/9oADAMBAAIRAxEAPwCdABmX/9k="
            onLoad={() => setImageLoading(false)}
            onError={() => {
              console.error('Hero image failed to load, trying fallback');
              if (currentImageSrc === '/sydney-opera-house-hq.png') {
                setCurrentImageSrc('/sydney-opera-house.png');
                setImageLoading(true);
              } else {
                setImageError(true);
              }
            }}
          />
        ) : (
          <div className="w-full h-full bg-gradient-to-br from-blue-900 to-blue-700 flex items-center justify-center">
            <div className="text-white text-center">
              <h1 className="text-4xl font-bold mb-4">
                {heroContent.headline}
              </h1>
              <p className="text-xl">{heroContent.subtitle}</p>
            </div>
          </div>
        )}

        {/* Loading indicator */}
        {imageLoading && !imageError && (
          <div className="absolute inset-0 bg-gradient-to-br from-blue-900 to-blue-700 flex items-center justify-center">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-white"></div>
          </div>
        )}
      </div>

      {/* Content overlay positioned absolutely over the background image */}
      <div className="container absolute inset-0 flex items-center z-20 px-4 md:px-6">
        <div className="max-w-xl text-white drop-shadow-lg mt-[60px] md:mt-[88px]">
          {/* Animated heading with word-by-word reveal effect */}
          <HeroTextAnimation
            text={heroContent.headline}
            className="text-lg sm:text-xl md:text-5xl font-bold mb-4 md:mb-6 text-shadow-lg hero-heading leading-tight tracking-tight text-white"
          />

          {/* Subtitle with delayed entrance animation */}
          <motion.p
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8, delay: 1.5 }}
            className="text-sm sm:text-base md:text-xl mb-6 md:mb-8 text-shadow subtitle text-white/90 leading-relaxed tracking-wide"
          >
            {heroContent.subtitle}
          </motion.p>

          {/* Call-to-action buttons with staggered animations */}
          <div className="flex flex-col sm:flex-row gap-3 md:gap-4">
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, delay: 1.8 }}
              className="w-full sm:w-auto"
            >
              <Link
                href="/book-consultation"
                aria-label="Book a free consultation with our expert lawyers in Sydney and Melbourne"
                className="block w-full sm:w-auto"
              >
                <Button className="w-full sm:w-auto bg-white text-[#0056a8] hover:bg-gray-100 text-base md:text-lg px-6 md:px-8 py-4 md:py-6 btn-hover-effect">
                  <MessageSquare
                    className="h-4 w-4 md:h-5 md:w-5 mr-2"
                    aria-hidden="true"
                  />
                  Book a Consultation
                </Button>
              </Link>
            </motion.div>

            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, delay: 2 }}
              className="w-full sm:w-auto"
            >
              <Link
                href="/#services"
                aria-label="Explore our comprehensive legal services in Sydney and Melbourne"
                className="block w-full sm:w-auto"
              >
                <Button
                  variant="outline"
                  className="w-full sm:w-auto bg-white text-[#0056a8] hover:bg-gray-100 text-base md:text-lg px-6 md:px-8 py-4 md:py-6 btn-hover-effect"
                >
                  <Briefcase
                    className="h-4 w-4 md:h-5 md:w-5 mr-2"
                    aria-hidden="true"
                  />
                  Our Legal Services
                </Button>
              </Link>
            </motion.div>
          </div>
        </div>
      </div>
    </section>
  );
}
