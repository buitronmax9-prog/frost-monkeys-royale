# Frost Monkeys Royale

A fan-made VR battle royale. 16 monkeys jump from an airship onto a muddy trench battlefield; the last one standing wins. Play alone against 15 computer monkeys, or bring up to 7 friends with a private code.
Not affiliated with Gorilla Tag or Penguin Paradise. All models, sounds and maps are original and made in code.

## Play in a Quest
Headset browsers only allow VR on `https://` pages, so host this folder (it needs no build step). GitHub Pages, Netlify Drop or itch.io (upload as a zip, "played in the browser") all work.
Open the link in the Quest browser and press **Enter VR**.

## Controls
| VR | Computer | Does |
| --- | --- | --- |
| Push off the world with your hands | WASD, Space | Move, jump, climb |
| Hold grip in the air | Hold Shift | Parachute open; let go to close |
| Press the button on a chest's front | Look at it, E | Open: gun, grenades, sometimes a riot shield |
| Grip near loot | Walk over it, or E | Pick up |
| Let go of grip | Click | Throw a grenade |
| Hold a shield up | Keep one in your other slot | Blocks shots from the front |
| Left stick up/down (airship only) | | Longer or shorter arms |
| Trigger | Click | Shoot |
| By hand, see below | R | Reload |
| B / Y | Q swaps | Drop gun |
| Grip on the ground, then throw | Click with no gun | Clod of mud |
| Right stick | Mouse | Turn |

## Reloading in VR
1. Press **A** or **X** on the hand holding the gun: the empty magazine drops out.
2. Grip at your **chest** with the other hand to take a magazine, and push it into the gun. A yellow dot shows where.
3. Work the action with that hand: grip it, pull back, push forward or let go. Assault rifle: charging handle at the back. SMG: knob on the side. Pistol: slide. Sniper: bolt, after every shot too. Shotgun: no magazine, push in shells from your chest (two at a time), then pump the wooden grip, after every shot too.

With something in your other hand, the pump and the bolt work themselves, only slower.

## Friends and voice
Use the war computer beside the spawn point, or the Friends button (T). One player makes a room and gives the six-character code to friends, who type it in. Everybody shares the lobby, Tag and the battle royale.

- Rooms are never listed anywhere. Only share a code with people you know.
- The microphone is off until you turn it on (M, the Friends panel or the war computer). In a headset, allow it from the Friends panel **before** entering VR. You can mute anyone.
- The host's device runs the match, so keep that game open. If the host leaves, the room closes.
- Devices connect straight to each other (WebRTC). The free [PeerJS](https://peerjs.com) service introduces them; some school or work networks block it.

## Lobby and modes
You start in the lobby inside the airship's balloon. The tunnel in the floor leads down to the cabin, the shop and the battle royale. Press H, tap Lobby or click the left stick to come back, or walk into a Leave portal.

- **Tag**: anyone caught joins the catchers. Last one free wins.
- **Only Up**: climb giant game items to the crown.
- **Weekly Parkour**: a new course every Monday, built from the week number. The board shows its difficulty from 1 to 5 stars.

## Vest
Two guns on the hips, three grenades on the belt, spare magazines on the chest, one shield on the back. In VR, grip at a slot to store or take. On a keyboard use 3 to 8.

## Helicopters
Four on the battle royale map. Grip the door (or E) to get in. VR: left stick flies, right stick turns and climbs, B or Y gets out. Keyboard: WASD, Space, Shift, E.

## Shop
Earn coins by knocking out monkeys (50) and placing well (up to 300). In the airship, take an item from its slot, set it in the taped square, read the screen and press the green button. Coins are only earned in play and are saved in your browser.

## Files
- `js/world.js`: battlefield, airship, collision
- `js/models.js`: monkey, guns, pickups. Gun damage, ammo and speed are in `GUNS`
- `js/modes.js`: Tag, Only Up, Weekly Parkour and the lobby portals
- `js/heli.js`: helicopters
- `js/shop.js`: the airship shop. Items and prices are in `WEAR` in `models.js`
- `js/surface.js`, `textures/`: realistic surfaces, baked by `tools/make_textures.py`
- `js/main.js`: movement, shooting, reloading, bots, gas (`PHASES`), friends, menus
- `js/net.js`: private rooms and voice. `js/peerjs.min.js`: PeerJS (MIT)
- `js/comms.js`: the war computer
- `js/three.module.min.js`: three.js r170 (MIT)
