import girlAvatarUrl from '../assets/girl-avatar.svg';

function makeSvgAvatar({ bg, shirt, skin, hair, accent }) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 160" width="160" height="160">
  <rect width="160" height="160" fill="${bg}"/>
  <circle cx="80" cy="64" r="28" fill="${skin}"/>
  <path d="M52 58c0-18 13-30 28-30s28 12 28 30c-5-8-14-12-28-12s-23 4-28 12z" fill="${hair}"/>
  <path d="M28 158c4-31 24-48 52-48s48 17 52 48z" fill="${shirt}"/>
  <circle cx="80" cy="116" r="10" fill="${accent}" opacity="0.22"/>
</svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

export const DEFAULT_AVATAR_PRESETS = [
  {
    id: 'emerald-portrait',
    label: 'Emerald Portrait',
    url: girlAvatarUrl,
  },
  {
    id: 'emerald-classic',
    label: 'Deep Emerald',
    url: makeSvgAvatar({
      bg: '#DCEFE5',
      shirt: '#064B3C',
      skin: '#F3D4C0',
      hair: '#173C30',
      accent: '#32A879',
    }),
  },
  {
    id: 'mint-breeze',
    label: 'Mint Breeze',
    url: makeSvgAvatar({
      bg: '#EAF5EF',
      shirt: '#087A55',
      skin: '#F6DAC8',
      hair: '#243B32',
      accent: '#FFFFFF',
    }),
  },
  {
    id: 'soft-green',
    label: 'Soft Green',
    url: makeSvgAvatar({
      bg: '#B8DDC8',
      shirt: '#176B50',
      skin: '#EFC9B1',
      hair: '#1E2D27',
      accent: '#FFFFFF',
    }),
  },
  {
    id: 'forest-clean',
    label: 'Forest Slate',
    url: makeSvgAvatar({
      bg: '#FFFFFF',
      shirt: '#32A879',
      skin: '#F3D4C0',
      hair: '#173C30',
      accent: '#DCEFE5',
    }),
  },
];

export const DEFAULT_FALLBACK_AVATAR = girlAvatarUrl;
