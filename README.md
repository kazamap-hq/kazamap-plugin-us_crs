# kazamap-plugin-us_crs

The U.S. coordinate systems pack for [kazamap](https://github.com/kazamap-hq/kazamap), part of the bundle `kazamap-plugin-us` (`plugins/us_all/us_crs`).

| What | File |
|---|---|
| SRIDs: NAD83 / NAD83(2011) lon/lat, State Plane (SPCS83: 124 zones × meters, US survey feet, international feet), UTM 1N–19N, Albers (CONUS, Alaska) | `shared/srid.ts`, `shared/spcs.ts` |
| Hints: ESRI `.prj` names (`NAD_1983_StatePlane_California_III_FIPS_0403_Feet`), FIPS zone numbers and zone names in file names | `shared/srid.ts` |

Which state a zone belongs to, and reading the state at the end of an address, are in the region pack `us` (`us/shared/srid.ts`).

The zone table was made from PROJ's database (EPSG); see the comment at the top of `shared/spcs.ts` to remake it.

Check from kazamap's `api` folder:

```bash
npx tsx ../plugin-api/check.ts ../plugins/us_all/us_crs --official && npx tsx ../plugin-api/harness/run.ts ../plugins/us_all/us_crs
```

License: Apache-2.0. The SRID definitions come from the EPSG dataset (via PROJ).
