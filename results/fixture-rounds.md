# Fixture results (local copy of the site)

Each run loads the episode page for 15 s and taps the player like a person (up to 10 taps).
Generated 2026-12-25T16:51:06.230Z. Mode: emulated.

## Totals per round (all profiles and servers added up)

| Round | What is on | Requests | Ad / unknown-host requests | Hidden frames loaded | Frame elements created | Pop-up tabs | CPU s | Memory MB (avg) | Video played | Taps to play (max) |
|---|---|---:|---:|---:|---:|---:|---:|---:|---|---:|
| -1 | Reference: the player alone, no site around it | 54 | 32 | 0 | 10 | 8 | 30.9 | 190 | 10/10 | 4 |
| 0 | No extension (baseline) | 52633 | 51771 | 13528 | 14824 | 28 | 859.9 | 1323 | 0/10 | - |
| 1 | Short block list from the first test | 8889 | 8029 | 850 | 1700 | 0 | 240.3 | 492 | 0/10 | - |
| 2 | + block hidden site copies and allowlist | 20 | 0 | 0 | 60 | 0 | 169.1 | 218 | 0/10 | - |
| 3 | + pop-up guard and tap-layer cleaner | 20 | 0 | 0 | 62 | 0 | 31.2 | 204 | 10/10 | 1 |
| 4 | + strict policy header (full extension) | 20 | 0 | 0 | 62 | 0 | 31.5 | 206 | 10/10 | 1 |

## Every run

| Round | Profile | Server | Requests | Ad requests | Blocked | Hidden frames loaded | Frame elements | Max live frames | Pop-ups | Played | Taps | CPU s | Memory MB | JS heap MB |
|---:|---|---|---:|---:|---:|---:|---:|---:|---:|---|---:|---:|---:|---:|
| -1 | desktop | Dailymotion | 2 | 0 | 0 | 0 | 1 | 1 | 0 | yes | 1 | 3.59 | 182 | 2.8 |
| -1 | desktop | Rumble | 2 | 0 | 0 | 0 | 1 | 1 | 0 | yes | 1 | 3.54 | 186 | 2.8 |
| -1 | desktop | Vid Hide | 18 | 16 | 0 | 0 | 1 | 1 | 3 | yes | 4 | 3.9 | 210 | 5.4 |
| -1 | desktop | OK.ru | 2 | 0 | 0 | 0 | 1 | 1 | 0 | yes | 1 | 3.52 | 187 | 2.8 |
| -1 | desktop | lulu | 3 | 0 | 0 | 0 | 1 | 1 | 1 | yes | 1 | 3.82 | 196 | 3.8 |
| -1 | phone | Dailymotion | 2 | 0 | 0 | 0 | 1 | 1 | 0 | yes | 1 | 2.41 | 184 | 3.1 |
| -1 | phone | Rumble | 2 | 0 | 0 | 0 | 1 | 1 | 0 | yes | 1 | 2.39 | 184 | 3.1 |
| -1 | phone | Vid Hide | 18 | 16 | 0 | 0 | 1 | 1 | 3 | yes | 4 | 2.73 | 197 | 6.6 |
| -1 | phone | OK.ru | 2 | 0 | 0 | 0 | 1 | 1 | 0 | yes | 1 | 2.37 | 184 | 3.1 |
| -1 | phone | lulu | 3 | 0 | 0 | 0 | 1 | 1 | 1 | yes | 1 | 2.64 | 194 | 4.4 |
| 0 | desktop | Dailymotion | 4926 | 4840 | 0 | 1385 | 1520 | 401 | 3 | no | - | 91.55 | 1270 | 140.6 |
| 0 | desktop | Rumble | 4871 | 4785 | 0 | 1409 | 1534 | 401 | 3 | no | - | 92.64 | 1282 | 130 |
| 0 | desktop | Vid Hide | 4794 | 4708 | 0 | 1412 | 1578 | 405 | 3 | no | - | 91.43 | 1381 | 133.9 |
| 0 | desktop | OK.ru | 5051 | 4965 | 0 | 1428 | 1569 | 400 | 3 | no | - | 87.57 | 1296 | 130.1 |
| 0 | desktop | lulu | 5094 | 5007 | 0 | 1479 | 1632 | 399 | 3 | no | - | 87.66 | 1349 | 141.1 |
| 0 | phone | Dailymotion | 5948 | 5862 | 0 | 1451 | 1561 | 413 | 3 | no | - | 92.63 | 1407 | 186.9 |
| 0 | phone | Rumble | 6312 | 6226 | 0 | 1433 | 1524 | 396 | 3 | no | - | 90.2 | 1399 | 134.7 |
| 0 | phone | Vid Hide | 6321 | 6235 | 0 | 1425 | 1560 | 404 | 3 | no | - | 91.11 | 1384 | 163.9 |
| 0 | phone | OK.ru | 4954 | 4868 | 0 | 1096 | 1189 | 377 | 2 | no | - | 66.43 | 1245 | 161 |
| 0 | phone | lulu | 4362 | 4275 | 0 | 1010 | 1157 | 382 | 2 | no | - | 68.64 | 1212 | 208.4 |
| 1 | desktop | Dailymotion | 899 | 813 | 424 | 85 | 170 | 170 | 0 | no | - | 24.12 | 451 | 61.4 |
| 1 | desktop | Rumble | 887 | 801 | 424 | 85 | 170 | 170 | 0 | no | - | 23.97 | 492 | 65.5 |
| 1 | desktop | Vid Hide | 887 | 801 | 426 | 85 | 170 | 170 | 0 | no | - | 23.63 | 470 | 67.9 |
| 1 | desktop | OK.ru | 888 | 802 | 424 | 85 | 170 | 170 | 0 | no | - | 24.21 | 463 | 67.4 |
| 1 | desktop | lulu | 887 | 801 | 424 | 85 | 170 | 170 | 0 | no | - | 24.16 | 488 | 64.7 |
| 1 | phone | Dailymotion | 893 | 807 | 509 | 85 | 170 | 170 | 0 | no | - | 24.48 | 521 | 84.2 |
| 1 | phone | Rumble | 887 | 801 | 509 | 85 | 170 | 170 | 0 | no | - | 23.87 | 504 | 80.4 |
| 1 | phone | Vid Hide | 887 | 801 | 511 | 85 | 170 | 170 | 0 | no | - | 23.8 | 510 | 76.3 |
| 1 | phone | OK.ru | 887 | 801 | 509 | 85 | 170 | 170 | 0 | no | - | 24.35 | 509 | 79.4 |
| 1 | phone | lulu | 887 | 801 | 509 | 85 | 170 | 170 | 0 | no | - | 23.73 | 513 | 86.9 |
| 2 | desktop | Dailymotion | 2 | 0 | 10 | 0 | 6 | 6 | 0 | no | - | 16.84 | 220 | 5 |
| 2 | desktop | Rumble | 2 | 0 | 10 | 0 | 6 | 6 | 0 | no | - | 16.85 | 220 | 5 |
| 2 | desktop | Vid Hide | 2 | 0 | 12 | 0 | 6 | 6 | 0 | no | - | 16.93 | 221 | 5 |
| 2 | desktop | OK.ru | 2 | 0 | 10 | 0 | 6 | 6 | 0 | no | - | 16.91 | 220 | 5 |
| 2 | desktop | lulu | 2 | 0 | 10 | 0 | 6 | 6 | 0 | no | - | 16.93 | 222 | 5 |
| 2 | phone | Dailymotion | 2 | 0 | 11 | 0 | 6 | 6 | 0 | no | - | 16.96 | 216 | 5.8 |
| 2 | phone | Rumble | 2 | 0 | 11 | 0 | 6 | 6 | 0 | no | - | 16.93 | 215 | 5.7 |
| 2 | phone | Vid Hide | 2 | 0 | 13 | 0 | 6 | 6 | 0 | no | - | 16.94 | 216 | 5.8 |
| 2 | phone | OK.ru | 2 | 0 | 11 | 0 | 6 | 6 | 0 | no | - | 16.87 | 217 | 5.7 |
| 2 | phone | lulu | 2 | 0 | 11 | 0 | 6 | 6 | 0 | no | - | 16.94 | 217 | 5.8 |
| 3 | desktop | Dailymotion | 2 | 0 | 10 | 0 | 6 | 1 | 0 | yes | 1 | 3.66 | 208 | 3.1 |
| 3 | desktop | Rumble | 2 | 0 | 10 | 0 | 6 | 1 | 0 | yes | 1 | 3.58 | 202 | 3.1 |
| 3 | desktop | Vid Hide | 2 | 0 | 12 | 0 | 6 | 1 | 0 | yes | 1 | 3.66 | 204 | 3.1 |
| 3 | desktop | OK.ru | 2 | 0 | 10 | 0 | 6 | 1 | 0 | yes | 1 | 3.79 | 210 | 3 |
| 3 | desktop | lulu | 2 | 0 | 10 | 0 | 7 | 2 | 0 | yes | 1 | 3.72 | 211 | 3.3 |
| 3 | phone | Dailymotion | 2 | 0 | 11 | 0 | 6 | 1 | 0 | yes | 1 | 2.42 | 197 | 3.7 |
| 3 | phone | Rumble | 2 | 0 | 11 | 0 | 6 | 1 | 0 | yes | 1 | 2.58 | 199 | 3.7 |
| 3 | phone | Vid Hide | 2 | 0 | 13 | 0 | 6 | 1 | 0 | yes | 1 | 2.52 | 200 | 3.7 |
| 3 | phone | OK.ru | 2 | 0 | 11 | 0 | 6 | 1 | 0 | yes | 1 | 2.54 | 200 | 3.7 |
| 3 | phone | lulu | 2 | 0 | 11 | 0 | 7 | 2 | 0 | yes | 1 | 2.71 | 204 | 3.7 |
| 4 | desktop | Dailymotion | 2 | 0 | 10 | 0 | 6 | 1 | 0 | yes | 1 | 3.83 | 208 | 3.1 |
| 4 | desktop | Rumble | 2 | 0 | 10 | 0 | 6 | 1 | 0 | yes | 1 | 3.82 | 208 | 3 |
| 4 | desktop | Vid Hide | 2 | 0 | 12 | 0 | 6 | 1 | 0 | yes | 1 | 3.78 | 210 | 3.1 |
| 4 | desktop | OK.ru | 2 | 0 | 10 | 0 | 6 | 1 | 0 | yes | 1 | 3.76 | 216 | 5.5 |
| 4 | desktop | lulu | 2 | 0 | 10 | 0 | 7 | 2 | 0 | yes | 1 | 3.71 | 212 | 3.3 |
| 4 | phone | Dailymotion | 2 | 0 | 11 | 0 | 6 | 1 | 0 | yes | 1 | 2.41 | 196 | 3.7 |
| 4 | phone | Rumble | 2 | 0 | 11 | 0 | 6 | 1 | 0 | yes | 1 | 2.51 | 199 | 3.7 |
| 4 | phone | Vid Hide | 2 | 0 | 13 | 0 | 6 | 1 | 0 | yes | 1 | 2.56 | 201 | 3.7 |
| 4 | phone | OK.ru | 2 | 0 | 11 | 0 | 6 | 1 | 0 | yes | 1 | 2.56 | 201 | 3.7 |
| 4 | phone | lulu | 2 | 0 | 11 | 0 | 7 | 2 | 0 | yes | 1 | 2.61 | 204 | 3.7 |
