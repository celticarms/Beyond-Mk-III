# Beyond Mk III

Dropnauts mod · [Download 0.9.2](https://github.com/celticarms/Beyond-Mk-III/releases/download/v0.9.2/Beyond-Mk-III-0.9.2.zip) · [Steam Workshop](https://steamcommunity.com/sharedfiles/filedetails/?id=3857945374) · [Version history](HISTORY.md)

Open **Ship → Crew → Special Forces** to manage operators and switch damage settings.

## 0.9.2

- Fixed armor, refits and night vision after the game renamed its internal functions.
- The mod now checks for the functions it needs at startup. Special Forces lists any optional features that could not load.
- Kept the equipment checks that protect saved armor and weapon marks. No changes to stats, prices or save data.

![Four armor sets and four primary weapons](docs/equipment.png)

*Blender render of the equipment models. Only the base game is required to play.*

## Special Forces

Research **Combat Training** and build a **Training Hall**. Select **Train** beside an available soldier aboard the ship. Training is immediate and costs no extra supply. The roster uses existing soldiers and keeps their roles, injuries and party assignments.

| Kit | Armor | Weapon | Roles |
| --- | --- | --- | --- |
| Assault | RX-4 Specter | Corona | All six roles |
| Anti-armor | AX-7 Atlas | Lancer | Rifleman, engineer, gunner, recon |
| Support | AX-7 Atlas | Tempest | Gunner |
| Overwatch | RX-4 Specter | Longwatch | Recon |

A kit opens a preview in the game's loadout editor. Check the total, including refits, before selecting **Apply**. Closing the preview spends nothing. **Stand down** returns an operator to the regular roster with their equipment intact.

Normal equipment requirements still apply. Armor and refits need the Armoury and Fabrication Workshop. Corona and Lancer also need Energy Weapons research.

## Augmentation Bay

Research Combat Training and Field Medicine. Build a Training Hall, Med Bay, Fabrication Workshop and Augmentation Bay. The new room costs 300 supply, uses 12 crew and 18 power, and takes two minutes to build.

Open **Crew → Special Forces**. Train a soldier aboard the ship, select **Augment**, then review and confirm a procedure. The bay treats one operator at a time. They cannot deploy during recovery. Standing down keeps upgrades. Death removes them.

| Procedure | Cost | Campaign time | Effect |
| --- | ---: | ---: | --- |
| Vitality | 300 supply | 3 min | +30 max HP |
| Clotting | 300 supply | 3 min | 40% less new bleeding |
| Composure | 300 supply | 3 min | 30% less new suppression |
| Stabilizer | 450 supply | 2 min | 15% less primary recoil |
| Loader | 450 supply | 2 min | 15% shorter primary reloads |
| Servo legs | 450 supply | 2 min | +12% speed. Atlas stays at +40%. |

Choose one permanent genetic trait from the first three rows. Choose one implant from the last three. Replacing an implant costs full price.

**Conditioning** unlocks after all research and a genetic trait. Each rank adds 10 permanent max HP to that operator. Rank 1 costs 500 RP and takes 30 campaign seconds. Cost and time double every rank with no rank limit. Payment uses unallocated RP first, then RP banked for food, supply and credits. The selected research allocation stays in place.

Recovery uses campaign time. You can save and reload during treatment. An operator with Vitality and five Conditioning ranks has 80 extra max HP in any suit.

## Compatibility

Tested on Dropnauts build **27638004** with mod API 2. A Steam campaign confirmed all eight armor tiers, five weapon marks, Special Forces and the Augmentation Bay. The Steam campaign also confirmed Mk IV/V pickups, treatment recovery and save/load. Combat calculations were tested offline. After updating, select **Allow code** in Mods and press **Reload mods** before loading a campaign. A local copy takes priority over the Workshop version.

Augmentation effects, recovery, surplus RP, equipment lighting, armor, sensors, unit portraits, loadout previews and Mk IV/V refits still use internal game functions. If a game update breaks the script, check Mods before saving over an existing campaign. With code disabled, the four weapons load with Enhanced damage. Special Forces, augmentations, armor and extra refits require code.

For co-op, match mod versions, files, load order and code permissions on every computer. Lobby checks and guest orders were tested offline with the game’s own order handling. Live multiplayer remains untested.

## Armor

![Bastion, Citadel, RX-4 Specter and AX-7 Atlas](docs/unit-cards.png)

Unit portraits and armor labels update when you apply a loadout.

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

New campaigns start on **Standard**. Saves made before 0.8.0 keep **Enhanced**, the 0.7.7 values. You can switch at any time. The choice applies to all four weapons across the campaign, including weapons already equipped.

| Weapon | Standard | Standard Mk V | Enhanced | Enhanced Mk V | Supply |
| --- | ---: | ---: | ---: | ---: | ---: |
| PR-8 Corona | 50 | 70 | 70 | 98 | 200 |
| RG-12 Lancer | 150 | 210 | 250 | 350 | 350 |
| MG-6 Tempest | 24 | 33.6 | 45 | 63 | 300 |
| HS-14 Longwatch | 145 | 203 | 200 | 280 | 250 |

Values are damage per round before armor. The Tempest fires much faster than the vanilla heavy machine gun, so Standard reduces its per-round damage further. Both modes keep the same prices, magazine sizes and reload times. The Corona still uses 30-round cells with six spares.

The plasma rifle and railgun require Energy Weapons research.

| Weapon | Rounds per magazine | Roles |
| --- | ---: | --- |
| Corona | 30 | All six roles |
| Lancer | 4 | Gunner, engineer, recon, rifleman |
| Tempest | 180 | Gunner |
| Longwatch | 6 | Recon |

## Firearm refits

| Upgrade | Supply per step | Damage vs. Mk I | Recoil vs. Mk I |
| --- | ---: | ---: | ---: |
| Mk IV | 60 | +30% | −40% |
| Mk V | 90 | +40% | −50% |

Build the **Armoury** and **Fabrication Workshop** for armor and refits. Select a Dropnaut in the barracks and open their loadout.

## Manual install on Windows

1. Close Dropnauts and extract **Beyond-Mk-III-0.9.2.zip**.
2. Copy the entire `local.deeprefit` folder to `%APPDATA%\Dropnauts\mods`. Include `data`, `props` and `registry.json`.
3. Enable **Beyond Mk III** in Mods, select **Allow code** and press **Reload mods**. Enable only one copy if you also subscribe on Steam.

## Why does it need code execution?

The [script](local.deeprefit/main.js) applies weapon bonuses above Mk III and handles armor, shields, sensors and loadout previews. The [Special Forces script](local.deeprefit/forces.js) manages the roster, kit previews and damage settings. The [augmentation script](local.deeprefit/augmentation.js) tracks procedures, costs, recovery and upgrades for each operator. The [room definition](local.deeprefit/data/augmentation.json) adds the Augmentation Bay to the Megaship. [Weapon cards](local.deeprefit/cards.js) display the upgraded stats. [Unit portraits](local.deeprefit/portraits.js) follow each soldier’s equipped suit. The [lighting script](local.deeprefit/glow.js) draws the glow on suits and weapons. It does not change visibility or detection range. The [weapon data](local.deeprefit/data/weapons.json) defines the four guns.

**Why are the comments so long?**

I wrote this mod so you can learn from it, even if it's your first one. The extra detail explains why each part works and what to expect when you change it.

## Tests

Run with Node.js 24 from the repository root. Adjust the Steam path if needed.

```powershell
$game = "C:\Program Files (x86)\Steam\steamapps\common\Dropnauts\resources\app.asar"
node test-deeprefit.mjs $game
node test-cards.mjs $game
node test-guest.mjs $game
node test-portraits.mjs
node test-augmentation.mjs
```
