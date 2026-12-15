# Cosmic Circus Run · how to add a new stage

One finger: the Lunito runs forward by itself and the game is played in landscape (a phone held upright is asked to turn). A tap anywhere jumps (hold = higher); there are no on-screen buttons. Running off a platform edge towards a trapeze grabs it automatically; trapezes swing in a fixed rhythm and a tap while the bar glows green flies the Lunito straight to the next trapeze (or the next floor). A tap too early drops it on the safety net: one life, and it is carried forward anyway. Space works on a keyboard (↓ ducks). Villains with `tough:true` (Security) can't be knocked out: landing on them only bounces you off.
Stages are plain data, so the game can grow with the community.

## Files
- `js/35-circusrun.js` – the engine (physics, drawing, scoring). Normally you don't touch it.
- `js/run/cast.js` – villains (Ringmaster, Strongman, Tamer, Magician with poker cards, Balance artist on a giant ball, Stage hand with tape rolls, Sweeper with a broom) and the things they throw.
- `js/run/<stage>.js` – one file per stage: `js/run/bigtop.js` (1), `js/run/backstage.js` (2: curtains, mirrors with make-up lights, costume racks, stage hands) and `js/run/junkyard.js` (3, with its own villains: Space agent, Alien) and `js/run/club.js` (4: Club Moonbeat, DJs throwing vinyls, Security, disco balls and club lights).
- Circus stages use only the Zirkus Mond colours: blues (`#0a1a4a`, `#1f4fa8`) and yellows (`#FFD666`, `#c8a24a`).
- Add the new file to `index.html` after `js/run/cast.js` (and bump `?v=`).

## Stages, lanterns and saving
The stages are played in `order`. Each stage is built from its chunks with a fixed random seed, so it is the same course every time. Every 3rd chunk gets a save lantern (✦): touching it saves the stage (by its `id`, so adding stages later doesn't break old saves) and the lantern on the phone, and next time the player can *Continue* from there or *Start over*. Reaching the flag opens the next stage (also saved). After the last stage the tour starts again with a new course.

## A stage
```js
MQRun.scene({
  id:'clownalley', order:2, name:'Clown Alley',          // order = position in the tour
  theme:{ sky:['#0b1a3a','#2a1658'], backdrop(ctx,v){…}, floor(ctx,x,y,w,h,T,g){…} },
  intro:'intro', finish:'finish', length:9,               // chunks per visit
  chunks:{ intro:{len:12, items:[…]}, … },
  pool:[ ['chunkId', fromProgress, weight], … ]           // how often each chunk appears
});
```
Units are **tiles**: 1 tile ≈ 1/11 of the screen height (narrower on tall phones). A normal jump clears gaps up to about 2.8 tiles and 2.2 tiles high (3 with hold).

### A chunk
- `len` – length in tiles.
- `floor` – list of `[from, to, height]`. Gaps are pits. Add `'p'` as 4th value for a thin platform you can only land on from above. A higher floor reached from the side is a wall (costs a life), so put a gap before it.
- `items` – things placed in the chunk (`x` relative to the chunk start, `y` = height):
  - `{t:'coin', x, y}` – a Mondino (+1 point)
  - `{t:'tramp', x}` – trampoline (tap on landing = higher)
  - `{t:'trapeze', x, y, len}` – anchor at height `y`, rope `len` (use y≈5.3, len 3)
  - `{t:'friend', x, y}` – a caged Lunito to free (+5)
  - `{t:'flag', x}` – end of stage
  - any villain id: `{t:'ringmaster', x}`, `{t:'strongman', x}`, `{t:'tamer', x}` (jump on them = +3, touching = −1 life)

## A new villain
```js
MQRun.villains.juggler = { name:'Juggler', w:.9, h:1.9,
  tick(e, dt, A){ /* A.P = player, A.shoot({x,y,vx,vy,g,kind,r,roll}) */ },
  draw(ctx, x, y, T, e, t){ … } };
MQRun.items.torch = (ctx, r) => { … };   // something to throw: {kind:'torch'}
```

## Points and Mondinos
Coin 1 · trapeze catch 2 · villain 3 · freed Lunito 5 · every 10 tiles 1.
Mondinos (server, `ARCADE_.run` in `sheets/Code.gs`): 1 from 20 points, 2 from 45, 3 from 80. Max 3 per game, 15 a day.
