// Every image and sound the game needs, in one list. The renderer loads from it, and
// tools/assets.mjs checks it against the files and writes docs/assets.md (the tracker
// and generator prompts). Units and buildings are listed automatically from faction data:
// each one's `art` field is its brief.
//
// Replacing a placeholder: drop the new file at the same path with the same pixel size,
// set its status to 'final' in STATUS below, and run `node tools/assets.mjs`.

import { FACTIONS } from '../factions/index.js';

// Global art direction, added to every generator prompt. Not decided yet (docs/open-questions.md).
// Camera angle depends on how the game draws the image, so prompt() adds it per kind.
export const ART_STYLE = [
  'Original fantasy art for a mobile strategy game; not based on any existing game.',
  'Light from the top left.',
  'Must read at small size: bold silhouette, few flat colours, dark outline, no text or lettering.',
].join(' ');

// How an artist supplies team colour: one sprite, plus an optional mask the same size.
export const TEAM_RULE =
  'Paint parts that should take the team colour (banners, trim, cloth, crystals) in neutral light grey (#e8e8e8 lit, #8f8f8f shaded) ' +
  'and supply a mask PNG of the same size: white where team colour goes, transparent elsewhere. The game tints those parts blue or red.';

// Pixel size and drawing rules by kind. `frames` are laid out left to right in one strip, in this order.
// align: 'upright' = always drawn upright on screen (flipped to face left or right);
//        'world'   = part of the field, rotates with it in landscape.
export const SPEC = {
  unit: { px: [128, 128], frames: { walk: 2, attack: 2 }, fps: { walk: 5, attack: 10 }, align: 'upright', facing: 'right', team: true },
  building: { px: [192, 192], frames: { idle: 1 }, align: 'upright', team: true },
  // castle and ruins cover the castle's footprint (2.2 x 1.2 cells) plus 0.2 cells on every side for towers
  // and rubble that stick out: box is that area in cells, at 200 px per cell
  castle: { px: [520, 320], box: [2.6, 1.6], align: 'world', team: true },
  ruins: { px: [520, 320], box: [2.6, 1.6], align: 'world' },
  terrain: { px: [512, 1024], align: 'world' },
  projectile: { px: [32, 32], align: 'upright', facing: 'right', aimed: true }, // turned to point at its target
  effect: { px: [128, 128], frames: { play: 4 }, align: 'upright' },
  icon: { px: [64, 64], align: 'ui' },
  logo: { px: [1024, 256], align: 'ui' },
  appIcon: { px: [1024, 1024], align: 'ui' },
  sound: { format: 'MP3 or OGG, mono, 44.1 kHz; effects under 1 s, music loops seamless' },
};

const SHARED = [
  { id: 'castle', kind: 'castle', brief: 'Fortified castle: walls, four corner towers, gate facing the lane. Team-coloured banners and roofs.' },
  { id: 'ruins', kind: 'ruins', brief: 'The same castle destroyed: broken walls, rubble, smoke. No team colour.' },
  { id: 'terrain/field', kind: 'terrain', brief: 'The whole battlefield, portrait, seen from above: grass on both sides, a dirt lane down the middle widening at the centre, a road from each castle. Calm, low contrast so units stand out. Build squares are drawn by the game, not in the image.' },
  ...['normal', 'pierce', 'magic', 'siege', 'chaos'].map((atk) => ({
    id: `projectile/${atk}`, kind: 'projectile',
    brief: { normal: 'Small thrown blade or sling stone.', pierce: 'Arrow, pointing right.', magic: 'Small glowing violet orb.', siege: 'Heavy round stone with a dust trail.', chaos: 'Crackling crimson bolt.' }[atk],
  })),
  { id: 'effect/death-unit', kind: 'effect', team: true, brief: 'Small puff of dust and sparks as a unit falls, 4 frames growing and fading.' },
  { id: 'effect/death-building', kind: 'effect', team: true, brief: 'Building collapse: burst of debris and smoke, 4 frames.' },
  { id: 'effect/splash', kind: 'effect', brief: 'Ground impact ring for splash damage, 4 frames expanding.' },
  { id: 'effect/strike', kind: 'effect', brief: 'Bright radial blast from the sky for the Strike ability, 4 frames.' },
  { id: 'icon/gold', kind: 'icon', brief: 'Gold coin icon.' },
  { id: 'icon/lumber', kind: 'icon', brief: 'Lumber icon: two crossed logs.' },
  { id: 'icon/food', kind: 'icon', brief: 'Food icon: a wedge of cheese (the legendary resource).' },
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
export const STATUS = {};

export function catalog() {
  const list = [...SHARED];
  for (const f of Object.values(FACTIONS)) {
    for (const [key, u] of Object.entries(f.units)) list.push({ id: `unit/${f.id}/${key}`, kind: 'unit', brief: u.art, faction: f.id, key, name: u.name });
    for (const [key, b] of Object.entries(f.buildings)) list.push({ id: `building/${f.id}/${key}`, kind: 'building', brief: b.art, faction: f.id, key, name: b.name });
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
  const parts = [ART_STYLE, `Subject: ${a.brief}`];
  if (a.kind === 'terrain') parts.push('Opaque, fills the whole image edge to edge; seen straight from above so it still looks right when the game turns the field sideways.');
  else if (spec.align === 'world') parts.push('Transparent background. Seen straight from above, with the front (gate) at the top edge of the image, facing the battle; the game turns it 180° for the far side and 90° on landscape screens, so it must not depend on a camera angle.');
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
