# Party

Twelve celebrations for `particles-2d`: the reward moments of a mobile game. Confetti and paper strips that tumble and flutter down, soap bubbles, gold coins that flip as they spring up, three fireworks (a rocket that climbs and bursts in a colour of its own, a ring shell and a drooping gold willow), twisting paper streamers, a bunch of balloons on strings, a burst of gold stars, rising hearts, a shower of cut gems and a party popper you aim. They are bright and saturated, layered like the best of the other `vfx-*` packs (a flash, a body, sparks, glitter), with colours that cool and fade over life.

## When to use it

Compose it for the moment a player wins something: a level clear, a high score, a chest opening, a purchase, a birthday, a like, a combo. Spawn one with `game.particles.effect(name, { x, y, layer })`: it anchors to the point (or follows an object), plays and removes itself; `bubbles`, the one loop, stays until `kill()`. Leave the pack out and the names are refused with a message naming it.

Which one: `starBurst` and `coins` are the small rewards (a pickup, a star earned); `confetti`, `streamers` and `partyPopper` are the win; the fireworks are the finale, over a dark sky; `balloons` and `hearts` are the gentle ones (a birthday, a like, a charm); `gemShower` is the jackpot. Pair any of them with audio's fanfare and `feel`'s zoom punch. In 3D use `vfx3d-party`, which has the same twelve names.

## Requires

`particles-2d` (the runtime) and `particle-textures` (the `particle:*` frames these effects draw with). Declared in `pack.json`; the bakery enforces both.

## API

`vfxParty()` is the pack; `VFX_PARTY` lists the names it registers, in this order.

| effect | what it looks like | plays | takes |
|---|---|---|---|
| `confetti` | a cannon burst of a hundred paper squares and strips in six party colours that flip, spin and flutter down through turbulence | one-shot, about 4 s | `scale`, `angle` |
| `bubbles` | soap bubbles rising and wobbling from a small patch, each popping into white specks | loop | `scale`, `follow` |
| `coins` | gold coins that spring up flipping (bright face-on, dark edge-on) and fall, with star glints | one-shot, about 2 s | `scale` |
| `fireworks` | a rocket that climbs about 130 units on a trail of gold sparks and bursts into a shell of one random colour (of seven) whose stars trail and crackle | one-shot, about 3 s | `scale`, `angle` (tilts the climb) |
| `fireworkRing` | a shell bursting where it is placed into an even ring of one random colour around a pale gold inner ring | one-shot, about 2.4 s | `scale` |
| `fireworkWillow` | a gold shell bursting where it is placed, whose stars droop and fall in long glittering trails | one-shot, about 4.5 s | `scale` |
| `streamers` | a dozen paper ribbons fired upward that curl, twist and fall | one-shot, about 3.4 s | `scale`, `angle` |
| `balloons` | ten or so balloons with a shine and a string, released from a strip, rising and swaying until they fade | one-shot, about 6 s | `scale` |
| `starBurst` | a gold flash, a ring and a sunburst of rays, then fourteen spinning gold stars bursting out and falling with glitter | one-shot, about 1.8 s | `scale` |
| `hearts` | eight pink and red hearts with a soft glow that pop in, rise and sway, then burst into sparkles of their colour | one-shot, about 3.5 s | `scale` |
| `gemShower` | diamond-cut gems in six colours raining from a band 120 units above the point, turning and glinting | one-shot, about 3 s | `scale` |
| `partyPopper` | a flash and a puff at the mouth, then a cone of confetti, strips, streamers and glitter, fired straight up | one-shot, about 4 s | `angle`, `scale` |

```ts
// A win: confetti over the board, and a burst of stars where the score is.
game.particles.effect('confetti', { x: 320, y: 200, layer: 'fx' });
game.particles.effect('starBurst', { x: scoreX, y: scoreY, layer: 'fx', scale: 0.8 });

// A directional one: the popper fires straight up, and angle turns it clockwise (degrees).
game.particles.effect('partyPopper', { x: 40, y: 340, layer: 'fx', angle: 40 });    // from the bottom-left corner, up and in

// Following something: bubbles rising from a diver for as long as the diver lives.
const breath = game.particles.effect('bubbles', { follow: diver, offset: { x: 6, y: -10 } });

// A one-shot fired again: a firework show, a rocket every 0.6 s, each bursting in its own colour.
let t = 0;
game.step('show', dt => { if ((t += dt) > 0.6) { t = 0; game.particles.effect('fireworks', { x: game.rng.between(120, 520), y: 330, layer: 'fx' }); } });
```

`scale` multiplies every distance, speed and size (a firework at `scale: 2` climbs twice as high and bursts twice as wide); `angle` rotates the whole effect in degrees; `follow` and `offset` pin it to an object. Gravity is never turned by `angle`, so a popper aimed sideways still rains its confetti down. Each registered `VfxDef` is plain data: read one back with `game.kernel.registry.get('vfx', name)` to copy, retune (a firework in one colour, slower balloons) and register under a name of your own.

## Options

None.

## Limits

- They are CPU particles, and the fireworks are the heaviest: `fireworkWillow` holds about 1,050 alive at its peak, `fireworks` and `fireworkRing` about 700, `streamers` 550, `hearts` 360, `partyPopper` 330; the rest stay under 200. Each is well under the 2,500 one 2D effect may use, but a show of five willows at once is 5,000 particles.
- The fireworks, streamers, balloons, hearts and gems are built from sub-emitters (particles that spawn particles: a rocket's trail and its shell, a streamer's ribbon, a balloon's shine and string, a heart's dots, a gem's facet and glints). Those children live in hidden emitters that are not in the handle's `emitters`, do not turn with `angle` and stay where they were born when a followed object moves; `kill()` stops the effect and lets them finish.
- The pieces that ride together (a balloon, its shine and its string; a heart's dots; a gem and its facet) share their parent's velocity and life and feel no forces; a copy that adds noise or wind to one of them pulls the shape apart.
- `angle` turns launch directions, zones and forces (gravity keeps the world's down), so leave it at 0 for `balloons`, `hearts` and `gemShower`, which should rise or fall straight.
- Additive glows (the fireworks, the stars' glitter, the hearts' halo) shine on dark backgrounds and fade on white ones; the paper, balloons, coins and gems are drawn normally and read on any background.
- They use only the painted `particle:*` frames (`square`, `pixel`, `disc`, `soft`, `star`, `spark`, `ring`, `flare`, `smoke`). There is no heart frame: a heart is drawn from 44 dots, the outline in hard discs and the inside in soft ones.
- Looks are tuned for a world of about 640 by 360 units; use `scale` for a bigger or smaller world.
