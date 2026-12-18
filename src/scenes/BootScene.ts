import Phaser from 'phaser';
import { TEAM } from '../data/team';
import { installPixelArt } from '../gfx/install';
import { publicAsset } from '../publicAsset';
import { isPalettePreview } from '../ui/debug';
import { isSfxBoard } from './SfxScene';

export const TEX_LOGO = 'team-logo-menu';
export const TEX_ZNAK = 'team-znak';

export class BootScene extends Phaser.Scene {
  constructor() {
    super('Boot');
  }

  preload(): void {
    this.load.image(TEX_LOGO, publicAsset(TEAM.logo.menu));
    this.load.image(TEX_ZNAK, publicAsset(TEAM.logo.znak));
    this.load.on('loaderror', (file: { key?: string; src?: string }) => {
      console.error('Missing team asset', file.key, file.src);
    });
  }

  create(): void {
    installPixelArt(this);
    if (isSfxBoard()) {
      this.scene.start('Sfx');
      return;
    }
    this.scene.start(isPalettePreview() ? 'Palette' : 'Menu');
  }
}
