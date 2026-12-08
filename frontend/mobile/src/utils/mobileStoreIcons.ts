import React from 'react';
import {
  Compass,
  Heart,
  Lock,
  MessageCircle,
  ShieldCheck,
  Sparkles,
  Star,
  Truck,
} from 'lucide-react';

export const renderAboutIcon = (key: string, size = 20, color = 'var(--primary)') => {
  const props = { size, style: { color } };
  switch (key) {
    case 'shield': return React.createElement(ShieldCheck, props);
    case 'lock': return React.createElement(Lock, props);
    case 'message': return React.createElement(MessageCircle, props);
    case 'heart': return React.createElement(Heart, props);
    case 'truck': return React.createElement(Truck, props);
    case 'sparkles': return React.createElement(Sparkles, props);
    case 'star': return React.createElement(Star, props);
    case 'compass': return React.createElement(Compass, props);
    default: return React.createElement(Compass, props);
  }
};

export const renderSocialIcon = (platform: string, size = 18, color = 'currentColor') => {
  const svgProps = {
    width: size,
    height: size,
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: color,
    strokeWidth: '2',
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
  };
  switch (platform) {
    case 'Instagram':
      return React.createElement(
        'svg',
        svgProps,
        React.createElement('rect', { x: '2', y: '2', width: '20', height: '20', rx: '5', ry: '5' }),
        React.createElement('path', { d: 'M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z' }),
        React.createElement('line', { x1: '17.5', y1: '6.5', x2: '17.51', y2: '6.5' })
      );
    case 'Facebook':
      return React.createElement(
        'svg',
        svgProps,
        React.createElement('path', { d: 'M18 2h-3a5 5 0 0 0-5 5v3H7v4h3v8h4v-8h3l1-4h-4V7a1 1 0 0 1 1-1h3z' })
      );
    case 'TikTok':
      return React.createElement(
        'svg',
        svgProps,
        React.createElement('path', { d: 'M9 12a4 4 0 1 0 4 4V4a5 5 0 0 0 5 5' })
      );
    case 'Youtube':
    case 'YouTube':
      return React.createElement(
        'svg',
        svgProps,
        React.createElement('path', { d: 'M22.54 6.42a2.78 2.78 0 0 0-1.95-1.96C18.88 4 12 4 12 4s-6.88 0-8.59.46a2.78 2.78 0 0 0-1.95 1.96A29 29 0 0 0 1 12a29 29 0 0 0 .46 5.58 2.78 2.78 0 0 0 1.95 1.96C5.12 20 12 20 12 20s6.88 0 8.59-.46a2.78 2.78 0 0 0 1.95-1.96A29 29 0 0 0 23 12a29 29 0 0 0-.46-5.58z' }),
        React.createElement('polygon', { points: '9.75 15.02 15.5 12 9.75 8.98 9.75 15.02' })
      );
    case 'Twitter':
    case 'X':
      return React.createElement(
        'svg',
        svgProps,
        React.createElement('path', { d: 'M22 4s-.7 2.1-2 3.4c1.6 10-9.4 17.3-18 11.6 2.2.1 4.4-.6 6-2C3 15.5.5 9.6 3 5c2.2 2.6 5.6 4.1 9 4-.9-4.2 4-6.6 7-3.8 1.1 0 3-1.2 3-1.2z' })
      );
    case 'LinkedIn':
      return React.createElement(
        'svg',
        svgProps,
        React.createElement('path', { d: 'M16 8a6 6 0 0 1 6 6v7h-4v-7a2 2 0 0 0-2-2 2 2 0 0 0-2 2v7h-4v-7a6 6 0 0 1 6-6z' }),
        React.createElement('rect', { x: '2', y: '9', width: '4', height: '12' }),
        React.createElement('circle', { cx: '4', cy: '4', r: '2' })
      );
    case 'Telegram':
      return React.createElement(
        'svg',
        svgProps,
        React.createElement('line', { x1: '22', y1: '2', x2: '11', y2: '13' }),
        React.createElement('polygon', { points: '22 2 15 22 11 13 2 9 22 2' })
      );
    default:
      return React.createElement(
        'svg',
        svgProps,
        React.createElement('circle', { cx: '12', cy: '12', r: '10' }),
        React.createElement('line', { x1: '2', y1: '12', x2: '22', y2: '12' }),
        React.createElement('path', { d: 'M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z' })
      );
  }
};
