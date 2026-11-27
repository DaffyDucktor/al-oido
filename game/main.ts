// The game starts here (the design's BootScene). Its pictures and sounds are made, the files the title screen shows
// load under the loading screen, the scenes are registered and the menu begins; then the rest loads quietly.
import { game } from './engine.js';
import assets from './assets.json';
import { defineSounds, loadSprites, paintArt } from './art.js';
import { addDebugControls } from './debug.js';
import { Title } from './scenes/Title.js';
import { Calibration } from './scenes/Calibration.js';
import { Debate } from './scenes/Debate.js';
import { Upgrade } from './scenes/Upgrade.js';
import { Result } from './scenes/Result.js';
import { Pause } from './scenes/Pause.js';
import { HowTo } from './scenes/HowTo.js';

paintArt();
defineSounds();
// The menus wear the candy skin (ui-skin-candy in the manifest), chosen now so its font loads under the loading screen.
game.ui.theme = 'candy';
await Promise.all([game.assets.load(assets, { pack: 'title' }), loadSprites()]);

for (const scene of [Title, Calibration, Debate, Upgrade, Result, Pause, HowTo]) game.scenes.register(scene);
addDebugControls();

await game.start();
game.scenes.go('title');

game.assets.load(assets, { pack: 'game' });
