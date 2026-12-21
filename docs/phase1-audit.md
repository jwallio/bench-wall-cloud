# Phase 1 audit · December 20, 2026

## National station losses

90-day temperature RMSE. Counts are excluded from the common ranking set, relative to the full inventory. A missing territory has no input records.

| Region | Inventory | Dropped D1 | Dropped D5 | Dropped D9 |
|---|---:|---:|---:|---:|
| Northeast | 200 | 14 | 14 | 17 |
| Midwest | 715 | 39 | 44 | 44 |
| South | 986 | 98 | 104 | 124 |
| West excluding AK/HI | 561 | 53 | 60 | 64 |
| Alaska | 175 | 175 | 39 | 44 |
| Hawaii | 13 | 13 | 0 | 0 |
| Puerto Rico | 0 | 0 | 0 | 0 |
| Total | 2650 | 392 | 261 | 293 |

## Sample count exclusions

Each denominator counts finite station × product × variable × metric × window × lead values before the national median-count filter. Baselines have already passed basic coverage. Hidden products are included. Review flags mark rates at least 25% above the pooled model-only rate. This descriptive screen excludes the two separately scored references from the comparison rate.

| Product | Excluded | Finite | Rate | Flag |
|---|---:|---:|---:|---|
| Google WeatherNext 3, 48 hour, 0.1 degree, virtual | 3,868 | 113,937 | 3.39% | Review |
| Google WeatherNext 3, 15 day, 0.1 degree, virtual | 19,211 | 570,093 | 3.37% | Review |
| Google WeatherNext 3, 15 day, 0.05 degree, station-trained, virtual | 6,815 | 261,801 | 2.60% |  |
| NOAA GFS | 35,857 | 1,386,320 | 2.59% |  |
| Google WeatherNext 3, 48 hour, 0.05 degree, station-trained, virtual | 1,348 | 52,318 | 2.58% |  |
| NOAA HRRR | 6,297 | 255,607 | 2.46% |  |
| NOAA REFS, virtual | 6,085 | 254,780 | 2.39% |  |
| NOAA RRFS, virtual | 9,130 | 383,248 | 2.38% |  |
| NOAA GEFS | 41,945 | 1,771,258 | 2.37% |  |
| NOAA RRFS ENS, virtual | 7,656 | 327,662 | 2.34% |  |
| ECMWF IFS ENS | 40,715 | 1,770,890 | 2.30% |  |
| ECMWF AIFS ENS | 39,104 | 1,773,607 | 2.20% |  |
| ECMWF AIFS Single | 30,240 | 1,385,170 | 2.18% |  |
| Google WeatherNext 2, virtual | 38,420 | 1,769,391 | 2.17% |  |
| ECCC HRDPS | 2,808 | 135,699 | 2.07% |  |
| Climatology | 0 | 1,324,640 | 0.00% |  |
| Persistence | 0 | 1,370,586 | 0.00% |  |
| Total | 289,499 | 14,907,007 | 1.94% |  |

Model-only total: 289,499 of 12,211,781 (2.37%).

## Climatology across leads

Station scores and counts are invariant. The following counts describe regional series with changing membership. They include changes in availability.

- US has 35 of 70 regional series varying across leads.
- NC has 44 of 70 regional series varying across leads.

## Skill horizons

Last consecutive lead day beating climatology from Day 0, original → Phase 1. A star means the next lead is unavailable, + means still positive at the Day 9 limit, and none means no initial advantage. Phase 1 uses matched model–climatology pairs. Endpoint counts are for the revised lead shown (Day 0 for none).

### Temperature RMSE

| US | 7 days (n) | 14 days (n) | 90 days (n) |
|---|---|---|---|
| ECMWF AIFS ENS | 6* → 9+ (2,427) | 9+ → 9+ (2,432) | 9+ → 9+ (2,442) |
| ECMWF AIFS Single | 6* → 9+ (2,427) | 9+ → 9+ (2,432) | 9+ → 9+ (2,442) |
| ECMWF IFS ENS | 6* → 9+ (2,427) | 9+ → 9+ (2,432) | 9+ → 9+ (2,442) |
| Google WeatherNext 2, virtual | 6* → 9+ (2,427) | 9+ → 9+ (2,432) | 9+ → 9+ (2,442) |
| NOAA GEFS | 6* → 9+ (2,427) | 9+ → 9+ (2,432) | 9+ → 9+ (2,442) |
| NOAA GFS | 4 → 9+ (2,427) | 8 → 9+ (2,432) | 7 → 7 (2,442) |
| NOAA HRRR | 1* → 1* (2,274) | 1* → 1* (2,277) | 1* → 1* (2,289) |
| NOAA REFS, virtual | 1* → 1* (2,274) | 1* → 1* (2,277) | 1* → 1* (2,289) |
| NOAA RRFS ENS, virtual | 1* → 1* (2,274) | 1* → 1* (2,277) | 1* → 1* (2,289) |
| NOAA RRFS, virtual | 2* → 2* (2,274) | 2* → 2* (2,277) | 2* → 2* (2,289) |
| Persistence | none → none (2,387) | 0 → 0 (2,399) | 0 → 0 (2,418) |

| NC | 7 days (n) | 14 days (n) | 90 days (n) |
|---|---|---|---|
| ECMWF AIFS ENS | 6* → 9+ (75) | 9+ → 9+ (74) | 9+ → 9+ (73) |
| ECMWF AIFS Single | 6* → 9+ (75) | 9+ → 9+ (74) | 9+ → 9+ (73) |
| ECMWF IFS ENS | 6* → 9+ (75) | 9+ → 9+ (74) | 9+ → 9+ (73) |
| Google WeatherNext 2, virtual | 6* → 9+ (75) | 9+ → 9+ (74) | 9+ → 9+ (73) |
| NOAA GEFS | 6* → 9+ (75) | 9+ → 9+ (74) | 9+ → 9+ (73) |
| NOAA GFS | 4 → 9+ (75) | 9+ → 9+ (74) | 8 → 8 (73) |
| NOAA HRRR | 1* → 1* (75) | 1* → 1* (74) | 1* → 1* (73) |
| NOAA REFS, virtual | 1* → 1* (75) | 1* → 1* (74) | 1* → 1* (73) |
| NOAA RRFS ENS, virtual | 1* → 1* (75) | 1* → 1* (74) | 1* → 1* (73) |
| NOAA RRFS, virtual | 2* → 2* (75) | 2* → 2* (74) | 2* → 2* (73) |
| Persistence | none → none (75) | none → none (74) | 0 → 0 (73) |

### Temperature MAE

| US | 7 days (n) | 14 days (n) | 90 days (n) |
|---|---|---|---|
| ECMWF AIFS ENS | 6* → 9+ (2,427) | 9+ → 9+ (2,432) | 9+ → 9+ (2,442) |
| ECMWF AIFS Single | 6* → 9+ (2,427) | 9+ → 9+ (2,432) | 9+ → 9+ (2,442) |
| ECMWF IFS ENS | 6* → 9+ (2,427) | 9+ → 9+ (2,432) | 9+ → 9+ (2,442) |
| Google WeatherNext 2, virtual | 6* → 9+ (2,427) | 9+ → 9+ (2,432) | 9+ → 9+ (2,442) |
| NOAA GEFS | 6* → 9+ (2,427) | 9+ → 9+ (2,432) | 9+ → 9+ (2,442) |
| NOAA GFS | 6* → 8 (2,427) | 9+ → 9+ (2,432) | 8 → 7 (2,442) |
| NOAA HRRR | 1* → 1* (2,274) | 1* → 1* (2,277) | 1* → 1* (2,289) |
| NOAA REFS, virtual | 1* → 1* (2,274) | 1* → 1* (2,277) | 1* → 1* (2,289) |
| NOAA RRFS ENS, virtual | 1* → 1* (2,274) | 1* → 1* (2,277) | 1* → 1* (2,289) |
| NOAA RRFS, virtual | 2* → 2* (2,274) | 2* → 2* (2,277) | 2* → 2* (2,289) |
| Persistence | none → none (2,387) | 0 → 0 (2,399) | 0 → 0 (2,418) |

| NC | 7 days (n) | 14 days (n) | 90 days (n) |
|---|---|---|---|
| ECMWF AIFS ENS | 6* → 9+ (75) | 9+ → 9+ (74) | 9+ → 9+ (73) |
| ECMWF AIFS Single | 6* → 9+ (75) | 9+ → 9+ (74) | 9+ → 9+ (73) |
| ECMWF IFS ENS | 6* → 9+ (75) | 9+ → 9+ (74) | 9+ → 9+ (73) |
| Google WeatherNext 2, virtual | 6* → 9+ (75) | 9+ → 9+ (74) | 9+ → 9+ (73) |
| NOAA GEFS | 6* → 9+ (75) | 9+ → 9+ (74) | 9+ → 9+ (73) |
| NOAA GFS | 4 → 9+ (75) | 9+ → 9+ (74) | 8 → 8 (73) |
| NOAA HRRR | 1* → 1* (75) | 1* → 1* (74) | 1* → 1* (73) |
| NOAA REFS, virtual | 1* → 1* (75) | 1* → 1* (74) | 1* → 1* (73) |
| NOAA RRFS ENS, virtual | 1* → 1* (75) | 1* → 1* (74) | 1* → 1* (73) |
| NOAA RRFS, virtual | 2* → 2* (75) | 2* → 2* (74) | 2* → 2* (73) |
| Persistence | none → none (75) | none → none (74) | 0 → 0 (73) |
