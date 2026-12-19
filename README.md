# Beyond Mk III

Dropnauts mod · [Download 0.7.7](https://github.com/celticarms/Beyond-Mk-III/releases/download/v0.7.7/Beyond-Mk-III-0.7.7.zip) · [Steam Workshop](https://steamcommunity.com/sharedfiles/filedetails/?id=3857945374) · [Version history](HISTORY.md)

## Compatibility

Tested on Dropnauts build **27524100** with mod API 2. After updating, check **Allow code** in Mods and restart the game. A local copy takes priority over the Workshop version.

Armor, sensors, loadout previews and Mk IV/V refits still use internal game functions. If a game update breaks the script, check Mods before saving over an existing campaign. The four weapons load from data files even when code is disabled.

For co-op, match mod versions, files, load order and code permissions on every computer. The lobby checks were tested offline.

## Armor

| Suit | Supply | Base HP | Head / torso / arms / legs | Sensors |
| --- | ---: | ---: | --- | --- |
| Bastion | 52 | 100 | 5 / 6 / 3 / 3 | Standard |
| Citadel | 80 | 100 | 6 / 7 / 4 / 4 | Standard |
| RX-4 Specter | 200 | 175 | 9 / 10 / 7 / 8 | Night vision, 55 m thermals |
| AX-7 Atlas | 3,000 | 500 | 12 / 14 / 10 / 11 | Full night vision, 100 m thermals, 150 m radar |

Nightfall is now **RX-4 Specter**. Existing loadouts carry over.

**AX-7 Atlas** increases movement speed by 40%. Its 300-point shield recharges at 60 points per second after 5 seconds without a hit.

Deploy one AX-7 Atlas to link all AX-7 Atlas suits, powered radar and sentry drone masts, crewed friendly vehicles and drones. Each sensor scans 150 m every 2 seconds. Allies can fire on shared contacts within weapon range if they have a clear shot.

Thermals require line of sight. Detected enemies glow orange with a blue edge.

## Primary weapons

| Weapon | Supply | Base damage | Mk V damage | Magazine | Roles |
| --- | ---: | ---: | ---: | ---: | ---: | --- |
| PR-8 Corona plasma rifle | 200 | 70 | 98 | 30 | All six roles |
| RG-12 Lancer railgun | 350 | 250 | 350 | 4 | Gunner, engineer, recon, rifleman |
| MG-6 Tempest minigun | 300 | 45 | 63 | 180 | Gunner |
| HS-14 Longwatch heavy sniper rifle | 250 | 200 | 280 | 6 | Recon |

The plasma rifle and railgun require Energy Weapons research.

## Firearm refits

| Upgrade | Supply per step | Damage vs. Mk I | Recoil vs. Mk I |
| --- | ---: | ---: | ---: |
| Mk IV | 60 | +30% | −40% |
| Mk V | 90 | +40% | −50% |

Build the **Armoury** and **Fabrication Workshop** for armor and refits. Select a Dropnaut in the barracks and open their loadout.

## Manual install on Windows

1. Close Dropnauts and extract **Beyond-Mk-III-0.7.7.zip**.
2. Copy the entire `local.deeprefit` folder to `%APPDATA%\Dropnauts\mods`. Include `data`, `props` and `registry.json`.
3. Enable **Beyond Mk III** in Mods, allow code execution and restart Dropnauts. Enable only one copy if you also subscribe on Steam.

## Why does it need code execution?

The [script](local.deeprefit/main.js) applies weapon bonuses above Mk III and handles armor, shields, sensors and loadout previews. The [weapon data](local.deeprefit/data/weapons.json) defines the four guns.

**Why are the comments so long?**

I wrote this mod so you can learn from it, even if it's your first one. The extra detail explains why each part works and what to expect when you change it.

## Tests

Run with Node.js 24 from the repository root. Adjust the Steam path if needed.

```powershell
node test-deeprefit.mjs "C:\Program Files (x86)\Steam\steamapps\common\Dropnauts\resources\app.asar"
```
