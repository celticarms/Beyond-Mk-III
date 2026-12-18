# Beyond Mk III

A Dropnauts mod for anyone who wants to keep upgrading their squad after Mk III. It adds two refits for existing firearms and three suits of armor. Build the **Armoury** and **Fabrication Workshop** to unlock them in the loadout screen.

[Download 0.6.0](https://github.com/celticarms/Beyond-Mk-III/releases/download/v0.6.0/Beyond-Mk-III-0.6.0.zip) · [Read the annotated code](local.deeprefit/main.js) · [Browse all 14 versions](HISTORY.md)

**Why are the comments so long?**

I wrote this mod so you can learn from it, even if it's your first one. The extra detail explains why each part works and what to expect when you change it.

## What's new in 0.6.0

Bastion and Citadel now have their own 3D models on the battlefield. Bastion has olive plates and a narrow amber visor. Citadel has slate-blue armor, broader shoulders and a wide cyan visor. Both match their loadout portraits, and the leg guards move with each stride.

Armor ratings, supply costs and Nightfall's abilities are unchanged.

![Bastion above Citadel. Each loadout portrait appears beside front, side and rear views of the suit in Dropnauts.](docs/bastion-citadel.jpg)

## Loadout previews

Bastion, Citadel and Nightfall now have distinct loadout portraits. Pick a suit to preview it. Press **Apply** and the four armor ratings stay on the selected suit. Cancel a change to see the previous loadout again.

![Loadout portraits from left to right showing Hardshell, Bastion, Citadel and Nightfall](docs/loadout.jpg)

Version 0.5.2 also fixed a startup failure after a game update renamed a file.

## Nightfall thermals

Enemies picked up by Nightfall glow orange with a soft blue edge. The top row shows the enemies before the scan. The bottom row shows them with thermals active.

![Four enemies before and during a Nightfall scan](docs/thermal.jpg)

Nightfall can spot enemies up to 55 meters away, day or night. The wearer needs a clear line of sight. The glow fades within half a second of the last scan, even if your squad can still see the enemy. Your gun's range stays the same.

## Upgrades

| Upgrade | Supply | What you get |
| --- | ---: | --- |
| Mk IV | 60 | 30% more damage and 40% less recoil than Mk I |
| Mk V | 90 | 40% more damage and 50% less recoil than Mk I |
| Bastion | 52 | 100 base HP and a torso armor rating of 6 |
| Citadel | 80 | 100 base HP and a torso armor rating of 7 |
| Nightfall | 200 | 175 base HP, a torso armor rating of 10, night vision and thermals |

Refit prices are per step. Going from Mk III to Mk V costs 150 supply. The damage and recoil bonuses apply to regular primary firearms.

Nightfall also cuts the damage that gets through your armor by 40% for regular hits and 60% for blasts. Bleeding builds up 75% more slowly and suppression builds up 50% more slowly. Ongoing bleed damage stays the same.

## Why does it ask to run code?

Dropnauts normally stops applying weapon bonuses at Mk III. The [mod script](local.deeprefit/main.js) makes the extra tiers work in combat, applies Nightfall's protection and draws the suit and thermal glow. It uses the game's own equipment lists and rendering tools. It doesn't edit the original game files or make network requests.

## Manual install on Windows

1. Close Dropnauts and extract the ZIP.
2. Copy [the mod folder](local.deeprefit) into `%APPDATA%\Dropnauts\mods`. Open the copied folder to check that you see `mod.json`, `main.js` and `preview.png` directly inside.
3. Start Dropnauts, enable **Beyond Mk III** in the Mods menu and allow it to run code. Use one copy of the mod at a time if you also subscribe on Steam.

## Running the tests

The [test script](test-deeprefit.mjs) is for contributors. It reads game code from your own Dropnauts installation and checks the upgrades, armor, thermal scans and loadout preview. The game files are separate from this project.

With Node.js 24, run this from the project folder. Adjust the path if you installed Steam elsewhere.

```powershell
node test-deeprefit.mjs "C:\Program Files (x86)\Steam\steamapps\common\Dropnauts\resources\app.asar"
```

The mod and tests rely on the equipment lists and code in Dropnauts 0.1.0. A game update that changes those can break compatibility.
