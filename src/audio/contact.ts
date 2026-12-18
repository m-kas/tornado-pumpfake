/** Visual-frame contact cues (ball flight / dribble anim) → SFX. */

import { playSfx } from './engine';
import { SfxId, type SfxIdName } from './sfx';

export const AudioContact = {
  Rim: 'rim',
  Board: 'board',
  Net: 'net',
  Floor: 'floor',
  Dribble: 'dribble',
  BlockHand: 'blockHand',
} as const;

export type AudioContactKind = (typeof AudioContact)[keyof typeof AudioContact];

export const AUDIO_CONTACT_EVENT = 'audioContact';

export type AudioContactPayload = {
  kind: AudioContactKind;
  /** Floor bounce hop index (0 = first). Quieter each hop. */
  hop?: number;
};

export function sfxForContact(kind: AudioContactKind): SfxIdName | null {
  switch (kind) {
    case AudioContact.Rim:
      return SfxId.Rim;
    case AudioContact.Board:
      return SfxId.Board;
    case AudioContact.Net:
      return SfxId.Swish;
    case AudioContact.Floor:
      return SfxId.FloorBounce;
    case AudioContact.Dribble:
      return SfxId.Dribble;
    case AudioContact.BlockHand:
      return SfxId.Block;
    default:
      return null;
  }
}

/** Successive floor hops get quieter (hop 0 = first / loudest). */
export function floorBounceVolume(hop: number): number {
  return Math.max(0.2, 1 - hop * 0.4);
}

export function playContact(payload: AudioContactPayload): void {
  const id = sfxForContact(payload.kind);
  if (!id) return;
  if (payload.kind === AudioContact.Floor) {
    playSfx(id, { volumeScale: floorBounceVolume(payload.hop ?? 0) });
    return;
  }
  if (payload.kind === AudioContact.BlockHand) {
    playSfx(SfxId.Block);
    playSfx(SfxId.CrowdOoo);
    return;
  }
  playSfx(id);
}
