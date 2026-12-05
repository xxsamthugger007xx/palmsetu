/**
 * D9 Navamsa (9th divisional chart) calculation. Not previously implemented
 * anywhere in the engine - added here since Bhava Milan's "Navmansh
 * Ascendant" category needs it.
 *
 * Standard rule: each 30 degree rashi is divided into 9 navamsas of 3deg20'
 * each. The navamsa sign sequence starts from a fixed sign depending on the
 * rashi's modality:
 *  - Movable (chara) sign: navamsas run starting from itself.
 *  - Fixed (sthira) sign: navamsas run starting from the 9th sign from it.
 *  - Dual (dwiswabhava) sign: navamsas run starting from the 5th sign from it.
 *
 * This is algebraically equivalent (and is the standard implementation used
 * by most Jyotish software) to the single closed-form formula used below:
 *   navamsaSignIndex = (rashiIndex * 9 + navamsaDivisionIndex) mod 12
 * where navamsaDivisionIndex = floor(degreeInSign / (30/9)) (0-8).
 * This is a well-documented standard divisional-chart formula, not an
 * approximation specific to this app.
 */
export function navamsaSignIndex(rashiIndex: number, degreeInSign: number): number {
  const divisionIndex = Math.floor(degreeInSign / (30 / 9)); // 0-8
  return (rashiIndex * 9 + divisionIndex) % 12;
}
