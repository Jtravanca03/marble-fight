import Phaser from 'phaser';
import { UI_THEME, UiHelper } from '../utils/UiHelper.js';

export class CasualModeScene extends Phaser.Scene {
  constructor() {
    super('CasualModeScene');
  }

  create() {
    UiHelper.initNavigation(this);
    UiHelper.createArenaBackground(this, { veilAlpha: 0.6 });

    const goBack = () => UiHelper.navigateTo(this, 'MenuScene');
    UiHelper.createBackButton(this, goBack);
    UiHelper.bindBackKey(this, goBack);

    this.add.text(400, 80, '1v1 MODE', UiHelper.textStyle({
      fontSize: '32px',
      fontStyle: 'bold',
      color: UI_THEME.text.primary
    })).setOrigin(0.5);
    this.add.text(400, 118, 'Choose how you want to play', UiHelper.textStyle({
      fontSize: '15px',
      color: UI_THEME.text.secondary
    })).setOrigin(0.5);

    this.createModeButton(260, 300, '1 PLAYER', 'You vs AI', 'single');
    this.createModeButton(540, 300, '2 PLAYERS', 'Two local players', 'two');
  }

  createModeButton(x, y, title, subtitle, mode) {
    UiHelper.drawRoundedPanel(this, x, y, 230, 210, {
      fill: UI_THEME.colors.bgPanel,
      stroke: UI_THEME.colors.secondary,
      strokeWidth: 2,
      radius: 18
    });
    this.add.text(x, y - 50, title, UiHelper.textStyle({
      fontSize: '24px',
      fontStyle: 'bold',
      color: UI_THEME.text.primary
    })).setOrigin(0.5);
    this.add.text(x, y - 10, subtitle, UiHelper.textStyle({
      fontSize: '13px',
      color: UI_THEME.text.secondary,
      align: 'center'
    })).setOrigin(0.5);
    UiHelper.createButton(this, x, y + 55, 'SELECT', UI_THEME.colors.secondary, () => {
      UiHelper.navigateTo(this, 'CasualTeamSelectScene', { mode });
    }, {
      width: 150,
      height: 42,
      fontSize: '14px'
    });
  }
}
