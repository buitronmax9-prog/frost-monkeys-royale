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

## Lobby and modes
You start in the lobby inside the airship's balloon. The tunnel in the floor leads down to the cabin, the shop and the battle royale. Press H, tap Lobby or click the left stick to come back.

- **Tag**: anyone caught joins the catchers. Last one free wins.
- **Only Up**: climb giant game items to the crown.
- **Weekly Parkour**: a new course every Monday, built from the week number. The board shows its difficulty from 1 to 5 stars.

## Vest
Two guns on the hips, three bombs on the chest, one shield on the back. In VR, grip at a slot to store or take. On a keyboard use 3 to 8.

## Helicopters
Four on the battle royale map. Grip the door (or E) to get in. VR: left stick flies, right stick turns and climbs, B or Y gets out. Keyboard: WASD, Space, Shift, E.

## Shop
Earn coins by freezing monkeys (50) and placing well (up to 300). In the airship, take an item from its slot, set it in the taped square, read the screen and press the green button. Coins are only earned in play and are saved in your browser.

## Files
- `js/world.js`: island, airship, collision
- `js/models.js`: monkey, guns, pickups. Gun damage, ammo and speed are in `GUNS`
- `js/modes.js`: Tag, Only Up, Weekly Parkour and the lobby portals
- `js/heli.js`: helicopters
- `js/shop.js`: the airship shop. Items and prices are in `WEAR` in `models.js`
- `js/surface.js`, `textures/`: realistic surfaces, baked by `tools/make_textures.py`
- `js/main.js`: movement, shooting, bots, storm (`PHASES`), menus
- `js/three.module.min.js`: three.js r170 (MIT)
