'use client';

import React, { useState, useRef, useEffect, useLayoutEffect } from 'react';
import { motion } from 'framer-motion';
import AvatarOrbit from './AvatarOrbit';
import AvatarSnow from './AvatarSnow';
import AvatarFluff from './AvatarFluff';

const STATUS_TEXT = 'Focusing On Myself';

interface ProfileImageProps {
  src: string;
  alt: string;
  className?: string;
  /** What goes round the picture: a satellite on an orbit, a snow hood with flakes, or a plain fluffy ring */
  decoration?: 'orbit' | 'snow' | 'fluff';
}

// Global cache for media preloading
const mediaCache = new Map<string, { loaded: boolean; element: HTMLVideoElement | HTMLImageElement }>();

export default function ProfileImage({
  src,
  alt,
  className,
  decoration,
}: ProfileImageProps) {
  const [mediaLoaded, setMediaLoaded] = useState(false);
  const [hasError, setHasError] = useState(false);
  const [isIOS, setIsIOS] = useState(false);
  const videoRef = useRef<HTMLVideoElement>(null);
  const imageRef = useRef<HTMLImageElement>(null);
  const wrapperRef = useRef<HTMLDivElement>(null);
  const dotRef = useRef<HTMLDivElement>(null);
  const [dot, setDot] = useState({ size: 40, offset: 20, emojiSize: 10 });
  // The badge is hidden until its real size and place are known. The page is first painted from HTML made before the script
  // runs, which can only guess the size (40 and 20), so showing it then would put it in the wrong spot until the script loads.
  const [dotReady, setDotReady] = useState(false);
  const [isHovered, setIsHovered] = useState(false);
  const [expandLeft, setExpandLeft] = useState(false);
  const textRef = useRef<HTMLSpanElement>(null);
  const [textWidth, setTextWidth] = useState(140);

  // Check if it's a video file (guard against src being undefined/empty
  // on an early render before the real value is available)
  const isVideo = !!src && (src.endsWith('.webm') || src.endsWith('.mp4') || src.endsWith('.mov'));

  useEffect(() => {
    // Detect iOS
    const iOS = /iPad|iPhone|iPod/.test(navigator.userAgent);
    setIsIOS(iOS);
  }, []);

  // Scale the presence dot proportionally to the circle's actual size
  // (250px on mobile, 300px on sm+) so it looks correct on all devices.
  // useLayoutEffect runs before the browser paints, so the correct
  // mobile-proportional size is applied before anything is shown —
  // otherwise the hardcoded desktop-shaped default briefly paints first
  // and then visibly animates down to the mobile size (transition-all
  // picks it up), which reads as a stray "pop" right after load.
  useLayoutEffect(() => {
    const el = wrapperRef.current;
    if (!el) return;
    const update = () => {
      const w = el.offsetWidth;
      // Halo: ~13% of circle width, floored at 28px. Below that floor
      // (avatars under ~215px, e.g. the 150px tablet size) the badge
      // takes up proportionally more of the circle, so the normal 6.5%
      // offset reads as sitting too far inward — pull it in toward the
      // corner instead with a smaller offset just for that range.
      const size = Math.max(28, Math.round(w * 0.13));
      const offset =
        w * 0.13 < 28 ? Math.max(2, Math.round(w * 0.02)) : Math.round(w * 0.065);
      const emojiSize = Math.max(14, Math.round(w * 0.058));
      setDot({ size, offset, emojiSize });
    };
    update();
    // Show it on the next frame, once the right size is on screen, so it appears in place instead of moving there
    const show = requestAnimationFrame(() => setDotReady(true));
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => {
      cancelAnimationFrame(show);
      ro.disconnect();
    };
  }, []);

  // Measure the tail text's real pixel width so the expand animation can
  // transition between two concrete numbers (collapsed width -> full width)
  // instead of animating toward CSS `auto`, which isn't interpolatable and
  // was letting the text render outside the pill for a frame on narrow
  // screens where the collapsed/expanded sizes are closer together.
  useLayoutEffect(() => {
    if (textRef.current) {
      setTextWidth(textRef.current.scrollWidth);
    }
  }, []);

  useEffect(() => {
    if (!src) return;

    // Check cache first
    const cached = mediaCache.get(src);
    if (cached && cached.loaded) {
      setMediaLoaded(true);
      setHasError(false);
      return;
    }

    // Check sessionStorage for faster subsequent loads
    const cacheKey = `media_${src}`;
    const sessionCached = sessionStorage.getItem(cacheKey);
    if (sessionCached === 'loaded') {
      setMediaLoaded(true);
      setHasError(false);
      return;
    }

    if (isVideo && videoRef.current) {
      const video = videoRef.current;

      // Reset states
      setMediaLoaded(false);
      setHasError(false);

      // Don't reload if already cached
      if (!cached) {
        video.load();
      }

      const playVideo = async () => {
        try {
          // iOS-specific setup
          video.muted = true;
          video.playsInline = true;
          video.defaultMuted = true;

          // Multiple attempts for iOS
          await video.play();
          setMediaLoaded(true);

          // Cache successful load
          sessionStorage.setItem(cacheKey, 'loaded');
          mediaCache.set(src, { loaded: true, element: video });
        } catch (error) {
          console.warn('Video autoplay failed, trying alternative approach:', error);

          // Fallback for iOS: Try to play on user interaction
          const playOnInteraction = async () => {
            try {
              await video.play();
              setMediaLoaded(true);

              // Cache successful load
              sessionStorage.setItem(cacheKey, 'loaded');
              mediaCache.set(src, { loaded: true, element: video });

              document.removeEventListener('touchstart', playOnInteraction);
              document.removeEventListener('click', playOnInteraction);
            } catch (e) {
              console.warn('Video play failed:', e);
            }
          };

          document.addEventListener('touchstart', playOnInteraction, { once: true });
          document.addEventListener('click', playOnInteraction, { once: true });
        }
      };

      // Small delay for iOS
      setTimeout(playVideo, 100);
      return;
    }

    // The browser can finish loading a cached image before React hydrates
    // and attaches onLoad. In that case the event is already gone, leaving
    // the image at opacity 0 with the skeleton visible forever.
    const image = imageRef.current;
    if (image?.complete) {
      if (image.naturalWidth > 0) {
        setMediaLoaded(true);
        setHasError(false);
      } else {
        setMediaLoaded(false);
        setHasError(true);
      }
    }
  }, [src, isVideo]);

  const handleLoad = () => {
    const cacheKey = `media_${src}`;
    setMediaLoaded(true);
    setHasError(false);

    // Cache successful load
    sessionStorage.setItem(cacheKey, 'loaded');
    mediaCache.set(src, { loaded: true, element: new Image() });
  };

  const handleError = () => {
    setMediaLoaded(false);
    setHasError(true);
    console.error('Media failed to load:', src);
  };

  const handleVideoLoaded = () => {
    const cacheKey = `media_${src}`;
    setMediaLoaded(true);
    setHasError(false);

    // Cache successful load
    sessionStorage.setItem(cacheKey, 'loaded');
    if (videoRef.current) {
      mediaCache.set(src, { loaded: true, element: videoRef.current });
      videoRef.current.play().catch(console.warn);
    }
  };

  // Decide expand direction based on real available viewport space.
  // Only matters on small screens where the avatar sits close to the edge;
  // on larger screens there's almost always room on the right. Uses the
  // actual measured expanded width (not a guess) so this never disagrees
  // with the width the pill will actually animate to. Measures the
  // *avatar circle* (wrapperRef), not the pill itself — the pill's own
  // rect changes every frame while it's animating open, so observing it
  // created a feedback loop that could flip the anchor mid-hover.
  const computeExpandDirection = () => {
    if (wrapperRef.current) {
      const rect = wrapperRef.current.getBoundingClientRect();
      const closedDotRight = rect.left + rect.width - dot.offset;
      const spaceRight = window.innerWidth - closedDotRight;
      const expandedPillWidth = dot.size + 10 + textWidth;
      setExpandLeft(spaceRight < expandedPillWidth);
    }
  };

  // Compute expandLeft proactively on mount, on resize, and whenever the
  // dot's size/offset/text width settle. This way the anchor side is
  // already correct by the time the user hovers/taps, so the interaction
  // itself never flips the anchor (left/right isn't transitioned, so a
  // flip mid-hover would otherwise cause a visible jump/duplicate frame).
  useEffect(() => {
    computeExpandDirection();
    const onResize = () => computeExpandDirection();
    window.addEventListener('resize', onResize);
    const ro = new ResizeObserver(onResize);
    if (wrapperRef.current) ro.observe(wrapperRef.current);
    return () => {
      window.removeEventListener('resize', onResize);
      ro.disconnect();
    };
  }, [dot.size, dot.offset, textWidth]);

  // Gated to real mice: touch devices synthesize a mouseenter right before
  // click on the very first tap, so if this also handled touch, that
  // synthetic mouseenter would open the pill and the click's toggle would
  // immediately close it again in the same tap — the first tap would look
  // like it did nothing, requiring a second tap to actually show anything.
  const handleDotEnter = (e: React.PointerEvent) => {
    if (e.pointerType === 'mouse') setIsHovered(true);
  };

  const handleDotLeave = (e: React.PointerEvent) => {
    if (e.pointerType === 'mouse') setIsHovered(false);
  };

  const handleDotClick = (e: React.MouseEvent) => {
    e.stopPropagation();
  };

  // Touch/pen has no hover, so tapping toggles the pill directly instead.
  const handleDotPointerUp = (e: React.PointerEvent) => {
    if (e.pointerType === 'mouse') return;
    setIsHovered((prev) => !prev);
  };

  // Tapping anywhere else on the page closes the expanded pill.
  useEffect(() => {
    if (!isHovered) return;
    const handleOutside = (e: MouseEvent | TouchEvent) => {
      if (dotRef.current && !dotRef.current.contains(e.target as Node)) {
        setIsHovered(false);
      }
    };
    document.addEventListener('touchstart', handleOutside);
    document.addEventListener('mousedown', handleOutside);
    return () => {
      document.removeEventListener('touchstart', handleOutside);
      document.removeEventListener('mousedown', handleOutside);
    };
  }, [isHovered]);

  return (
    <div
      ref={wrapperRef}
      className={`${className} flex-shrink-0 touch-none select-none relative ${decoration === 'orbit' ? 'avatar-host' : ''}`}
    >
      {/* The ring's far half sits behind the picture; the near half is drawn over it below */}
      {decoration === 'orbit' && <AvatarOrbit side="back" />}

      {/* Container that maintains size to prevent layout shift */}
      <div className="w-full h-full relative z-[1] overflow-hidden rounded-full">
        {/* Skeleton Loading Effect - Positioned absolutely to avoid layout shift */}
        {!mediaLoaded && !hasError && (
          <div className="absolute inset-0 bg-gradient-to-r from-white/10 via-white/20 to-white/10 animate-pulse">
            <div className="w-full h-full rounded-full bg-gradient-to-br from-white/5 via-transparent to-white/5"></div>
          </div>
        )}

        {/* Error State - Positioned absolutely */}
        {hasError && (
          <div className="absolute inset-0 bg-gradient-to-r from-red-500/20 via-red-400/30 to-red-500/20 flex items-center justify-center">
            <div className="text-white/60 text-sm">Media Error</div>
          </div>
        )}

        {/* Render Video or Image - Always present to maintain layout */}
        {!hasError && (
          <>
            {/* Use static image fallback for iOS with WebM */}
            {isVideo && isIOS && src.endsWith('.webm') ? (
              <img
                src="/images/profile/prof.jpg"
                alt={alt}
                className="w-full h-full object-cover rounded-full transition-opacity duration-300"
                style={{
                  opacity: mediaLoaded ? 1 : 0,
                  pointerEvents: 'none',
                }}
                draggable={false}
                onLoad={handleLoad}
                onError={handleError}
              />
            ) : isVideo ? (
              <video
                ref={videoRef}
                src={src}
                className="w-full h-full object-cover rounded-full transition-opacity duration-300"
                style={{
                  opacity: mediaLoaded ? 1 : 0,
                  pointerEvents: 'none',
                }}
                autoPlay
                loop
                muted
                playsInline
                preload="metadata"
                onLoadedData={handleVideoLoaded}
                onCanPlay={handleVideoLoaded}
                onLoadedMetadata={handleVideoLoaded}
                onError={handleError}
                aria-label={alt}
              />
            ) : (
              <img
                ref={imageRef}
                src={src}
                alt={alt}
                className="w-full h-full object-cover rounded-full transition-opacity duration-300"
                style={{
                  opacity: mediaLoaded ? 1 : 0,
                  pointerEvents: 'none',
                }}
                draggable={false}
                onLoad={handleLoad}
                onError={handleError}
              />
            )}
          </>
        )}
      </div>

      {decoration === 'orbit' && <AvatarOrbit side="front" />}
      {decoration === 'snow' && <AvatarSnow />}
      {decoration === 'fluff' && <AvatarFluff />}

      {/* GitHub-style online presence dot — expands into a pill on hover.
          Anchors from the right normally, but flips to anchor from the
          left (growing leftward) on small screens where there isn't
          enough room to the right of the avatar. */}
      <div
        ref={dotRef}
        className="absolute z-10 pointer-events-auto transition-opacity duration-200"
        style={{
          opacity: dotReady ? 1 : 0,
          bottom: dot.offset,
          ...(expandLeft
            ? { right: dot.offset }
            : { left: `calc(100% - ${dot.offset + dot.size}px)` }),
        }}
      >
        <div
          className={`inline-flex items-center rounded-full bg-neutral-800 overflow-hidden ease-out cursor-default ${dotReady ? 'transition-all duration-300' : ''}`}
          style={{
            height: dot.size,
            width: isHovered ? dot.size + 10 + textWidth : dot.size,
            flexWrap: 'nowrap',
            flexDirection: expandLeft ? 'row-reverse' : 'row',
            boxShadow: isHovered
              ? '0 0 0 2px rgba(255, 255, 255, 0.4), 0 2px 8px rgba(0,0,0,0.6)'
              : '0 0 0 2px rgb(38, 33, 33), 0 1px 2px rgba(0,0,0,0.4)',
          }}
          onPointerEnter={handleDotEnter}
          onPointerLeave={handleDotLeave}
          onClick={handleDotClick}
          onPointerUp={handleDotPointerUp}
          aria-label="Focusing On Myself"
        >
          {/* Fixed-size circular box — loader cat always centered here, never moves */}
          <span
            className="flex items-center justify-center shrink-0 overflow-hidden"
            style={{
              width: dot.size,
              height: dot.size,
              boxSizing: 'border-box',
            }}
            role="img"
            aria-hidden="true"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/images/mascots/Octocat.svg"
              alt=""
              className="w-full h-full object-cover"
              draggable={false}
            />
          </span>

          {/* Text tail — its own width is never constrained; the pill's
              overflow-hidden + animating width above is what reveals it.
              (Previously this span also animated its own maxWidth in
              parallel with the pill's, and the two independent animations
              could momentarily disagree on how much space was available,
              which is what let the text render outside the pill for a
              frame on narrow screens.) */}
          <span
            ref={textRef}
            className="whitespace-nowrap font-medium text-white text-sm shrink-0"
            style={{
              marginLeft: expandLeft && isHovered ? 10 : 0,
              marginRight: !expandLeft && isHovered ? 10 : 0,
              transition: 'margin 300ms ease-out',
            }}
            aria-hidden="true"
          >
            {/* Focus-in reveal: the text slides in from the opening
                direction while sharpening from a blur — literally coming
                into focus. Rendered as one span, so the textWidth
                measurement above stays valid. */}
            <motion.span
              className="inline-block"
              animate={
                isHovered
                  ? { opacity: 1, x: 0, filter: 'blur(0px)' }
                  : { opacity: 0, x: expandLeft ? -12 : 12, filter: 'blur(6px)' }
              }
              transition={{
                delay: isHovered ? 0.1 : 0,
                duration: 0.35,
                ease: [0.22, 1, 0.36, 1],
              }}
            >
              {STATUS_TEXT}
            </motion.span>
          </span>
        </div>
      </div>
    </div>
  );
}
