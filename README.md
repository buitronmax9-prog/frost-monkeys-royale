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
| Grip near a gun | Walk over it, or E | Pick up |
| Trigger | Click | Shoot |
| A / X | R | Reload |
| B / Y | Q swaps | Drop gun |
| Grip on snow, then throw | Click with no gun | Snowball |
| Right stick | Mouse | Turn |

## Files
- `js/world.js`: island, airship, collision
- `js/models.js`: monkey, guns, pickups. Gun damage, ammo and speed are in `GUNS`
- `js/main.js`: movement, shooting, bots, storm (`PHASES`), menus
- `js/three.module.min.js`: three.js r170 (MIT)
