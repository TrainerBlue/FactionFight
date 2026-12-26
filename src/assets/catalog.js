// Every image and sound the game needs, in one list. The renderer loads from it, and
// tools/assets.mjs checks it against the files and writes docs/assets.md (the tracker
// and generator prompts). Units and buildings are listed automatically from faction data:
// each one's `art` field is its brief.
//
// Replacing a placeholder: drop the new file at the same path with the same pixel size,
// set its status to 'final' in STATUS below, and run `node tools/assets.mjs`.

import { FACTIONS } from '../factions/index.js';
import { FIELD, CASTLE } from '../rules.js';

// Global art direction, added to every generator prompt.
// Camera angle depends on how the game draws the image, so prompt() adds it per kind.
export const ART_STYLE = [
  'Original fantasy art for a mobile strategy game; not based on any existing game.',
  'Pixel art, drawn by hand (decided): units about 20 pixels tall, scaled up without smoothing, with a dark outline.',
  'Light from the top left.',
  'Must read at small size: bold silhouette, few flat colours, no text or lettering. Make each unit distinctive in shape.',
  'Each faction keeps to its own colours (in its brief), so its units stand out in a mixed fight.',
].join(' ');

// How an artist supplies team colour: one sprite, plus an optional mask the same size.
export const TEAM_RULE =
  'Paint parts that should take the team colour (banners, trim, cloth, crystals) in neutral light grey (#e8e8e8 lit, #8f8f8f shaded) ' +
  'and supply a mask PNG of the same size: white where team colour goes, transparent elsewhere. The game tints those parts blue or red. ' +
  'Keep those parts small on a unit: the game shows whose a unit is with a ring on the ground under it, and its body is in its faction\'s colours.';

// Pixel size and drawing rules by kind. `frames` are laid out left to right in one strip, in this order.
// align: 'upright' = drawn upright on screen (flipped to face left or right);
//        'field'   = covers a fixed patch of the field, drawn as seen on screen (the lane runs
//                    left to right, your castle on the left); the enemy's castle is mirrored.
export const SPEC = {
  unit: { px: [128, 128], frames: { walk: 2, attack: 2 }, fps: { walk: 5, attack: 10 }, align: 'upright', facing: 'right', team: true },
  building: { px: [192, 192], frames: { idle: 1 }, align: 'upright', team: true },
  // castle and ruins cover the castle's footprint on screen (1.2 cells wide along the lane, 2.2 tall
  // across it) plus 0.2 cells on every side for towers and rubble that stick out: box is that
  // area in cells [wide, tall], at 200 px per cell
  castle: { px: [320, 520], box: [CASTLE.h + 0.4, CASTLE.w + 0.4], align: 'field', facing: 'right', team: true },
  ruins: { px: [320, 520], box: [CASTLE.h + 0.4, CASTLE.w + 0.4], align: 'field', facing: 'right' },
  // the whole field at 64 px per cell, as seen on screen (its size follows the field's)
  terrain: { px: [FIELD.h * 64, FIELD.w * 64], align: 'field' },
  projectile: { px: [32, 32], align: 'upright', facing: 'right', aimed: true }, // turned to point at its target
  decal: { px: [64, 64], align: 'upright' }, // lies on the ground under the units
  effect: { px: [128, 128], frames: { play: 4 }, align: 'upright' },
  icon: { px: [64, 64], align: 'ui' },
  logo: { px: [1024, 256], align: 'ui' },
  appIcon: { px: [1024, 1024], align: 'ui' },
  sound: { format: 'MP3 or OGG, mono, 44.1 kHz; effects under 1 s, music loops seamless' },
};

const SHARED = [
  { id: 'castle', kind: 'castle', brief: 'Fortified castle: walls, corner towers, gate facing right toward the battle. Team-coloured banners and roofs.' },
  { id: 'tower', kind: 'building', brief: 'Defensive arrow tower that stands in the lane from the start: stone tower with a wooden top and arrow slits. The same for every faction.' },
  { id: 'ruins', kind: 'ruins', brief: 'The same castle destroyed: broken walls, rubble, smoke. No team colour.' },
  { id: 'terrain/field', kind: 'terrain', brief: 'The whole battlefield, landscape, seen from above: a castle clearing at each end (left and right), grass beside the build areas, and an open dirt lane through the middle. Calm, low contrast so units stand out. Build squares are drawn by the game, not in the image.' },
  ...['normal', 'pierce', 'magic', 'siege', 'chaos'].map((atk) => ({
    id: `projectile/${atk}`, kind: 'projectile',
    brief: { normal: 'Small thrown blade or sling stone.', pierce: 'Arrow, pointing right.', magic: 'Small glowing violet orb.', siege: 'Heavy round stone with a dust trail.', chaos: 'Crackling crimson bolt.' }[atk],
  })),
  { id: 'decal/scrap', kind: 'decal', brief: 'Small heap of scrap left by a fallen clockwork machine: a broken cog and bent plates, brass and iron. No team colour.' },
  { id: 'effect/death-unit', kind: 'effect', team: true, brief: 'Small puff of dust and sparks as a unit falls, 4 frames growing and fading.' },
  { id: 'effect/death-building', kind: 'effect', team: true, brief: 'Building collapse: burst of debris and smoke, 4 frames.' },
  { id: 'effect/splash', kind: 'effect', brief: 'Ground impact ring for splash damage, 4 frames expanding.' },
  { id: 'effect/strike', kind: 'effect', brief: 'Bright radial blast from the sky for the Strike ability, 4 frames.' },
  { id: 'icon/gold', kind: 'icon', brief: 'Gold coin icon.' },
  { id: 'icon/food', kind: 'icon', brief: 'Food icon: a wedge of cheese (the legendary resource).' },
  { id: 'icon/army', kind: 'icon', brief: 'Army size icon: a small shield.' },
  { id: 'ui/logo', kind: 'logo', brief: 'Game logo wordmark "Faction Fight" (the one image that may contain text), heraldic, gold on dark.' },
  { id: 'ui/app-icon', kind: 'appIcon', brief: 'Mobile app icon: two crossed banners, one blue one red, over a castle tower. No text.' },
  // Sounds: tracked here, not played yet (see docs/open-questions.md).
  ...[
    ['tap', 'Soft UI tap.'], ['error', 'Short muted "not allowed" blip.'], ['build-place', 'Hammer and wood placing a building.'],
    ['build-done', 'Building completed chime.'], ['upgrade-done', 'Upgrade complete fanfare, short.'], ['income', 'Coins clink (income tick), very short.'],
    ['spawn', 'Unit appears, quiet.'], ['hit-normal', 'Sword hit.'], ['hit-pierce', 'Arrow thunk.'], ['hit-magic', 'Arcane zap.'],
    ['hit-siege', 'Heavy stone impact.'], ['hit-chaos', 'Distorted crackle.'], ['death-unit', 'Unit falls.'], ['death-building', 'Building collapses.'],
    ['castle-hit', 'Castle wall struck, deep.'], ['strike', 'Big blast for the Strike.'], ['victory', 'Victory sting, 3 s.'], ['defeat', 'Defeat sting, 3 s.'],
    ['music-menu', 'Menu music loop, calm, 60–90 s.'], ['music-match', 'Match music loop, building tension, 2–3 min.'],
  ].map(([id, brief]) => ({ id: `sfx/${id}`, kind: 'sound', brief })),
];

// Asset status: 'placeholder' (generated stand-in, shipped), 'final' (real art), 'needed' (no file yet).
// Anything not listed here is a placeholder if it is an image, and needed if it is a sound.
export const STATUS = {
  // hand-drawn pixel art (tools/pixel-art.py)
  ...Object.fromEntries(['guard', 'gunner', 'sniper', 'spark', 'mortar', 'gyro'].map((k) => [`unit/clockwork/${k}`, 'final'])),
  'unit/sporadia/capling': 'final', 'unit/animal/tapir': 'final', 'unit/tide/deckhand': 'final',
  'unit/sporadia/slinger': 'final', 'unit/sporadia/moldling': 'final', 'unit/animal/porcupine': 'final', 'unit/animal/skunk': 'final',
  'unit/tide/harpooner': 'final', 'unit/tide/tidecaller': 'final',
  'unit/animal/hawk': 'final', 'unit/animal/gorilla': 'final', 'unit/sporadia/drifter': 'final', 'unit/sporadia/burstcap': 'final',
  'unit/tide/powder': 'final', 'unit/tide/netter': 'final',
};

export function catalog() {
  const list = [...SHARED];
  for (const f of Object.values(FACTIONS)) {
    for (const [key, u] of Object.entries(f.units)) list.push({ id: `unit/${f.id}/${key}`, kind: 'unit', brief: u.art, look: f.look, faction: f.id, key, name: u.name });
    for (const [key, b] of Object.entries(f.buildings)) list.push({ id: `building/${f.id}/${key}`, kind: 'building', brief: b.art, look: f.look, faction: f.id, key, name: b.name });
  }
  return list.map((a) => {
    const spec = SPEC[a.kind];
    const sound = a.kind === 'sound';
    const team = a.team ?? spec.team ?? false;
    return {
      ...a,
      spec,
      file: sound ? null : `assets/${a.id}.png`,
      mask: team ? `assets/${a.id}.team.png` : null,
      status: STATUS[a.id] || (sound ? 'needed' : 'placeholder'),
    };
  });
}

// Total frames in a strip and where each animation starts.
export function strip(spec) {
  const frames = spec.frames || { still: 1 };
  let at = 0;
  const start = {};
  for (const [name, n] of Object.entries(frames)) { start[name] = at; at += n; }
  return { total: at, start, frames };
}

// The full brief for one image, for an image generator or an artist.
export function prompt(a) {
  const { spec } = a;
  const [w, h] = spec.px;
  const { total, frames } = strip(spec);
  const parts = [ART_STYLE, ...(a.look ? [`Faction look: ${a.look}`] : []), `Subject: ${a.brief}`]; // `look`: the faction's visual theme
  if (a.kind === 'terrain') parts.push('Opaque, fills the whole image edge to edge; seen from above, as it appears on a landscape screen (your castle at the left end, the enemy\'s at the right).');
  else if (spec.align === 'field') parts.push('Three-quarter top-down view (camera above and in front), as the units are drawn. Transparent background; it fills the image, which is its footprint plus a little room for towers and rubble.');
  else if (spec.aimed) parts.push('Seen from directly above. Transparent background, subject centred with a little padding.');
  else if (spec.align === 'upright') parts.push('Three-quarter top-down view (camera above and in front). Transparent background, subject centred with a little padding.');
  else parts.push('Transparent background, subject centred with a little padding.');
  if (spec.aimed) parts.push(`Pointing ${spec.facing}; the game turns it toward its target.`);
  else if (spec.facing) parts.push(`Facing ${spec.facing}; the game mirrors it to face left.`);
  if (total > 1) {
    const seq = Object.entries(frames).map(([n, k]) => `${n} ${k}`).join(', ');
    parts.push(`Animation strip: ${total} frames of ${w}x${h} px side by side, ${w * total}x${h} px in all, in this order: ${seq}.`);
  } else parts.push(`Size: ${w}x${h} px.`);
  if (a.mask) parts.push(TEAM_RULE);
  return parts.join(' ');
}
