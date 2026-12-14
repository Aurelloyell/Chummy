import React from 'react';
import {
  customPlatformBadgeLogo,
  PLATFORM_BADGE_NAME,
  PLATFORM_BADGE_TEXT,
  PLATFORM_LOGO_PATHS,
  sanitizePlatformBadgeStyle
} from '../../shared/platformBadges';
import { Platform, PlatformBadgeStyle } from '../../shared/types';

interface PlatformBadgeProps {
  platform: Platform;
  style?: PlatformBadgeStyle;
  customYouTube?: string;
  customTwitch?: string;
  className: string;
}

/**
 * Shared platform chip for the hub feed and the pinned window. It mirrors the
 * OBS overlay renderer: text, built-in Chummy logo, or a custom logo, with the
 * text badge as a safe fallback whenever a custom logo is missing or invalid.
 */
export const PlatformBadge: React.FC<PlatformBadgeProps> = ({
  platform,
  style,
  customYouTube,
  customTwitch,
  className
}) => {
  const resolvedStyle = sanitizePlatformBadgeStyle(style);
  const name = PLATFORM_BADGE_NAME[platform];
  const customLogo = customPlatformBadgeLogo(
    platform,
    resolvedStyle,
    customYouTube ?? '',
    customTwitch ?? ''
  );

  if (customLogo) {
    return (
      <span className={`${className} is-custom`} title={name}>
        <img className="platform-badge-img" src={customLogo} alt={name} loading="lazy" />
      </span>
    );
  }

  if (resolvedStyle === 'logo') {
    return (
      <span className={`${className} is-logo`} title={name} role="img" aria-label={name}>
        <svg className="platform-badge-glyph" viewBox="0 0 24 24" aria-hidden="true">
          <path d={PLATFORM_LOGO_PATHS[platform]} />
        </svg>
      </span>
    );
  }

  return <span className={className}>{PLATFORM_BADGE_TEXT[platform]}</span>;
};
