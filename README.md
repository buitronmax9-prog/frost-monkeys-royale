# Frost Monkeys Royale

A fan-made VR battle royale. 16 monkeys jump from an airship onto a snowy island; the last one unfrozen wins.
Not affiliated with Gorilla Tag or Penguin Paradise. All models, sounds and maps are original and made in code.

## Play in a Quest
Headset browsers only allow VR on `https://` pages, so host this folder (it needs no build step). GitHub Pages, Netlify Drop or itch.io (upload as a zip, "played in the browser") all work.
Open the link in the Quest browser and press **Enter VR**.

## Controls
| VR | Computer | Does |
| --- | --- | --- |
| Push off the world with your hands | WASD, Space | Move, jump, climb |
| Hold grip in the air | Hold Shift | Parachute open; let go to close |
| Press the button on a chest's front | Look at it, E | Open: gun, bombs, sometimes a riot shield |
| Grip near loot | Walk over it, or E | Pick up |
| Let go of grip | Click | Throw a bomb |
| Hold a shield up | Keep one in your other slot | Blocks shots from the front |
| Left stick up/down (airship only) | | Longer or shorter arms |
| Trigger | Click | Shoot |
| A / X | R | Reload |
| B / Y | Q swaps | Drop gun |
| Grip on snow, then throw | Click with no gun | Snowball |
| Right stick | Mouse | Turn |

## Shop
Earn coins by freezing monkeys (50) and placing well (up to 300). In the airship, take an item from its slot, set it in the taped square, read the screen and press the green button. Coins are only earned in play and are saved in your browser.

## Files
- `js/world.js`: island, airship, collision
- `js/models.js`: monkey, guns, pickups. Gun damage, ammo and speed are in `GUNS`
- `js/shop.js`: the airship shop. Items and prices are in `WEAR` in `models.js`
- `js/surface.js`, `textures/`: realistic surfaces, baked by `tools/make_textures.py`
- `js/main.js`: movement, shooting, bots, storm (`PHASES`), menus
- `js/three.module.min.js`: three.js r170 (MIT)
