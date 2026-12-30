// Static imports give next/image intrinsic sizes (no CLS) and an automatic
// blurred placeholder while each image loads. All are real app artwork.
import palm from '@/public/images/intro-palm.webp';
import tarot from '@/public/images/intro-tarot.webp';
import chat from '@/public/images/intro-chat.webp';
import icon from '@/public/images/palm-setu-icon.png';

export const IMAGES = { palm, tarot, chat, icon } as const;
export type ImageKey = keyof typeof IMAGES;
