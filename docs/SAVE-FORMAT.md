# Princess Explorer save format

Captain Adventure can read and write this same envelope. The game keeps the live save in `localStorage` under `princess-explorer-save-v1`. Export wraps that object. Import never writes unless the file passes the checks below.

## Envelope

```json
{
  "format": "princess-explorer-save",
  "formatVersion": 1,
  "game": "princess-explorer",
  "exportedAt": "2026-11-30T21:00:00.000Z",
  "save": {}
}
```

`format` must be `princess-explorer-save`. `formatVersion` is a number, at least 1. A higher version still imports when `save` itself is valid, and unknown fields on the envelope and inside `save` are kept. That is the forward-compatible rule: do not drop keys you do not recognize.

A raw save object, the value stored under `princess-explorer-save-v1` with no envelope, is also accepted. It must still pass the save checks.

## Save object

`save` is a plain object. These fields are the ones a backup must keep:

| Field | Meaning |
| --- | --- |
| `score` | Coins. A finite number from 0 through 1000000000. Required. |
| `shop.owned` | Bought items and outfits. Keys are item ids, values are true. |
| `shop.equip` | Worn outfit slots, such as `outfit`, `hat`, `hair`, `shoes`, `acc`. |
| `badges` | Stars and other badges already earned. |
| `answered` | Practice questions already answered. |
| `sound` | Sound on or off. |
| `bigText` | Bigger text switch. |
| `reduceMotion` | Reduce motion switch. |
| `howPlayed` | 1 after the first-run how-to has been stored. |
| `v45` | Quest, castle builds, and weekly review. |
| `v47` | Learn & Build progress. |
| `v55.passport` | Frostmere stamp, and `watcher` when the Master Weather Watcher souvenir is earned. |
| `v56.passport` | Coral Cove stamp. |
| `v57.passport` | Blossomvale stamp, and `gardener` when the Master Gardener souvenir is earned. |

Other keys (`pos`, `streak`, `ver`, kingdom fields) travel with the file. Leave them in place.

## Rejected files

A rejected file does not change the current save. Reject when:

- the text is not JSON
- the envelope name is wrong, or `formatVersion` is missing or below 1
- `save` is missing, an array, or not an object
- `score` is missing, not a number, negative, or above 1000000000
- `shop` is present and is not an object

The write itself is checked. If the stored text cannot be read back, the previous `princess-explorer-save-v1` string is put back.
