import { HandShapeType } from '../types/palm';

/**
 * Classical palmistry's four elemental hand shapes (Earth/Air/Fire/Water), each with a traditionally
 * associated temperament - the same elemental vocabulary astrology already uses for its signs, which is
 * what lets a shared relationship report meaningfully cross-reference a partner's palm shape against the
 * other partner's astrological element rather than treating palm and astrology as unrelated data.
 */
export const HAND_SHAPE_TRAITS: Partial<Record<HandShapeType, { label: string; trait: string }>> = {
  earth: { label: 'Earth hand', trait: 'grounded, practical, and steady under pressure' },
  air: { label: 'Air hand', trait: 'communicative, curious, and quick to process ideas' },
  fire: { label: 'Fire hand', trait: 'energetic, spontaneous, and drawn to action' },
  water: { label: 'Water hand', trait: 'intuitive, emotionally attuned, and reflective' },
};

export function handShapeTrait(shape: HandShapeType | null | undefined) {
  if (!shape) return null;
  return HAND_SHAPE_TRAITS[shape] ?? null;
}
