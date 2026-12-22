// SRIDs for the U.S. (a SridProvider): NAD83 / NAD83(2011) lon/lat, State Plane (SPCS83, meters and feet), UTM 1 to 19N and Albers (CONUS, Alaska).
// The scoring itself is in the core (shared/ingest/srid.ts); this file only holds the table and how to read .prj and file name hints.
// This is the CRS pack. The state subdivisions (state names, zone -> state, the state of an address) are in the region pack us (us/shared/srid.ts).
//
// Known limits:
// - State Plane zones have different origins, but a value read with a neighboring state's zone often still falls inside the U.S. extent, so the
//   extent does not decide. The zone is decided by the .prj name (ESRI NAD_1983_StatePlane_..._FIPS_0403_Feet) or a state name in the file name.
//   With neither, the user picks on the map.
// - Meters and feet are different SRIDs of the same zone (values differ by a factor of 3.28). A unit in the .prj name decides; otherwise both are candidates.
// - NAD83 and NAD83(2011) differ by only 1 to 2 m, which a point extent cannot show (datumVariants lists the other as a candidate with the same score).
//   NAD83 and WGS84 differ by about the same, so a WGS84 hint is also treated as matching (same as JGD2011 in Japan).
// - NAD27 and NAD83(HARN) are not in the table (if the .prj has an EPSG code, the core reads it as that SRID).
import type { SridEntry, SridProvider } from "kazamap-plugin-api"
import { SPCS_ZONES } from "./spcs"

type Datum = "nad83" | "nad83_2011"
type Unit = "m" | "ftUS" | "ft"

const DATUM_LABELS: Record<Datum, { ja_JP: string, en_US: string }> = {
    nad83: { ja_JP: "NAD83", en_US: "NAD83" },
    nad83_2011: { ja_JP: "NAD83(2011)", en_US: "NAD83(2011)" },
}
const UNIT_LABELS: Record<Unit, { ja_JP: string, en_US: string }> = {
    m: { ja_JP: "メートル", en_US: "meters" },
    ftUS: { ja_JP: "US フィート", en_US: "US survey feet" },
    ft: { ja_JP: "国際フィート", en_US: "international feet" },
}

const GEOGRAPHIC: Record<Datum, number> = { nad83: 4269, nad83_2011: 6318 }
/** UTM 1 to 19N (Alaska, Hawaii, mainland). NAD83 is 26900 + zone; NAD83(2011) is 6329 + zone. */
const UTM_ZONES = Array.from({ length: 19 }, (_v, i) => i + 1)
const UTM_BASE: Record<Datum, number> = { nad83: 26900, nad83_2011: 6329 }
/** Albers equal-area (CONUS, Alaska), used by USGS 3DEP, NLCD and others. */
type BBox = [number, number, number, number]
const ALBERS: { id: string, label: string, srids: Record<Datum, number>, bbox: BBox }[] = [
    { id: "conus", label: "Conus Albers", srids: { nad83: 5070, nad83_2011: 6350 }, bbox: [-124.79, 24.41, -66.91, 49.38] },
    { id: "alaska", label: "Alaska Albers", srids: { nad83: 3338, nad83_2011: 6393 }, bbox: [172.42, 51.3, -129.99, 71.4] },
]
/** Extent of the UTM zones (south and north edges of the EPSG area of use of NAD83 / UTM 1 to 19N; longitude is a 6-degree band). */
const UTM_LATS: [number, number][] = [
    [47.88, 63.21], [48.66, 73.05], [49.52, 74.29], [15.57, 74.71], [15.56, 74.71], [54.05, 74.13], [52.05, 73.59], [48.06, 79.42], [35.38, 80.93],
    [30.54, 81.8], [30.88, 83.5], [31.33, 84], [28.98, 84], [25.83, 84], [25.61, 84], [23.97, 84], [23.81, 84], [28.28, 84], [14.92, 84],
]
const utmBBox = (zone: number): BBox => [-186 + zone * 6, UTM_LATS[zone - 1][0], -180 + zone * 6, UTM_LATS[zone - 1][1]]

interface SpcsZone {
    fips: number
    states: readonly string[]
    name: string
    srids: Record<Datum, Partial<Record<Unit, number>>>
    /** Extent (the EPSG area of use). */
    bbox: BBox
}

const unitsOf = (m: number, ftUS: number, ft: number): Partial<Record<Unit, number>> =>
    Object.fromEntries(([["m", m], ["ftUS", ftUS], ["ft", ft]] as const).filter(([, s]) => s > 0))

const ZONES: SpcsZone[] = SPCS_ZONES.map(([fips, states, name, m, ftUS, ft, m2011, ftUS2011, ft2011, bbox]) => ({
    fips, states, name, srids: { nad83: unitsOf(m, ftUS, ft), nad83_2011: unitsOf(m2011, ftUS2011, ft2011) }, bbox: [...bbox],
}))
const DATUMS: Datum[] = ["nad83", "nad83_2011"]
const UNITS: Unit[] = ["m", "ftUS", "ft"]

const geographic = (datum: Datum): SridEntry => ({
    srid: GEOGRAPHIC[datum], kind: "geographic", datum, zone: null,
    label: { ja_JP: `${DATUM_LABELS[datum].ja_JP} 緯度経度`, en_US: `${DATUM_LABELS[datum].en_US} lon/lat` },
})
const spcs = (z: SpcsZone, datum: Datum, unit: Unit, srid: number): SridEntry => ({
    srid, kind: "plane", datum, zone: z.fips, bbox: z.bbox,
    label: {
        ja_JP: `${DATUM_LABELS[datum].ja_JP} 州平面座標系 ${z.name}（${UNIT_LABELS[unit].ja_JP}）`,
        en_US: `${DATUM_LABELS[datum].en_US} State Plane ${z.name} (${UNIT_LABELS[unit].en_US})`,
    },
})
const utm = (datum: Datum, zone: number): SridEntry => ({
    srid: UTM_BASE[datum] + zone, kind: "utm", datum, zone, bbox: utmBBox(zone),
    label: { ja_JP: `${DATUM_LABELS[datum].ja_JP} UTM ${zone}N`, en_US: `${DATUM_LABELS[datum].en_US} UTM ${zone}N` },
})
const albers = (a: typeof ALBERS[number], datum: Datum): SridEntry => ({
    srid: a.srids[datum], kind: "plane", datum, zone: null, bbox: a.bbox,
    label: { ja_JP: `${DATUM_LABELS[datum].ja_JP} ${a.label}`, en_US: `${DATUM_LABELS[datum].en_US} / ${a.label}` },
})

const zoneByFips = new Map(ZONES.map(z => [z.fips, z]))

/** How names are compared (ignoring case, whitespace and symbols). */
const flat = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "")

/** Unit word (the end of an ESRI name: _Feet = ftUS, _Feet_Intl = ft, none = meters). */
const esriUnit = (suffix: string | undefined): Unit => !suffix ? "m" : /intl/i.test(suffix) ? "ft" : "ftUS"

/**
 * Reads SRIDs, zones and datums from text (the .prj contents or the file name; the core passes it NFKC-normalized).
 * The core reads EPSG codes (AUTHORITY). This reads ESRI names (the .prj has no EPSG code, as in most TIGER, state and county data)
 * and words such as "NAD83" and "State Plane".
 */
const hints = (s: string): { srids?: number[], zones: number[], datum: string | null } => {
    const srids = new Set<number>()
    const zones = new Set<number>()
    const datumOf = (name: string): Datum | null =>
        /NAD[\s_-]*(?:19)?83[\s_-]*\(?2011\)?|North[\s_]American[\s_]1983[\s_]2011/i.test(name) ? "nad83_2011"
            : /NAD[\s_-]*(?:19)?83(?![\s_-]*\(?(?:HARN|NSRS|CSRS|MA11|PA11))|North[\s_]American[\s_](?:Datum[\s_])?1983(?![\s_](?:HARN|NSRS|CSRS))/i.test(name) ? "nad83"
                : null
    // ESRI State Plane: NAD_1983_StatePlane_California_III_FIPS_0403_Feet, NAD_1983_2011_StatePlane_...
    for (const m of s.matchAll(/(NAD_1983(?:_2011|_HARN|_NSRS2007|_CORS96)?)_StatePlane_[A-Za-z_]+?_FIPS_(\d{4})(_Feet_Intl|_Feet|_Ft_US)?(?![A-Za-z0-9])/g)) {
        const zone = zoneByFips.get(Number(m[2]))
        if (!zone) { continue }
        zones.add(zone.fips)
        const datum: Datum | null = m[1] === "NAD_1983" ? "nad83" : m[1] === "NAD_1983_2011" ? "nad83_2011" : null
        const srid = datum ? zone.srids[datum][esriUnit(m[3])] : undefined
        if (srid) { srids.add(srid) }
    }
    // A state zone written as a FIPS number ("FIPS 0403", "spcs_0403").
    for (const m of s.matchAll(/(?:FIPS|SPCS)[\s_-]*(\d{4})(?!\d)/gi)) {
        const zone = zoneByFips.get(Number(m[1]))
        if (zone) { zones.add(zone.fips) }
    }
    // ESRI UTM and Albers.
    for (const m of s.matchAll(/(NAD_1983(?:_2011)?)_UTM_Zone_(\d{1,2})N(?![A-Za-z0-9])/g)) {
        const zone = Number(m[2])
        if (UTM_ZONES.includes(zone)) { srids.add(UTM_BASE[m[1] === "NAD_1983" ? "nad83" : "nad83_2011"] + zone) }
    }
    for (const a of ALBERS) {
        const re = new RegExp(`(NAD_1983(?:_2011)?)_(?:Contiguous_USA|${a.id})_Albers`, "gi")
        for (const m of s.matchAll(re)) {
            if (a.id === "conus" || /alaska/i.test(m[0])) { srids.add(a.srids[/2011/.test(m[1]) ? "nad83_2011" : "nad83"]) }
        }
    }
    // A .prj with lon/lat only (starting with GEOGCS; a GEOGCS inside PROJCS belongs to a projected CRS and is ignored).
    const geogcs = /^\s*GEOGCS\s*\[\s*"([^"]+)"/i.exec(s)
    const geoDatum = geogcs ? datumOf(geogcs[1]) : null
    if (geoDatum && !/_(?:HARN|NSRS|CORS)/i.test(geogcs![1])) { srids.add(GEOGRAPHIC[geoDatum]) }
    // Zone names (EPSG spelling, e.g. "California zone 3", "Texas North Central"), only when no FIPS number decided it.
    // Longer names are matched first and the matched part is removed (so Texas North Central does not also match Texas North).
    // A bare state name (e.g. "Kentucky") is left to the subdivision hint.
    let text = flat(s)
    if (zones.size === 0 && (/stateplane|spcs|州平面/.test(text) || /zone\s*\d/i.test(s))) {
        for (const z of [...ZONES].sort((a, b) => b.name.length - a.name.length)) {
            const name = flat(z.name)
            if (z.name !== z.states[0] && text.includes(name)) {
                zones.add(z.fips)
                text = text.replaceAll(name, " ")
            }
        }
    }
    const datum = geoDatum ?? datumOf(s)
    return { srids: [...srids], zones: [...zones], datum }
}

/** The SRID provider of the U.S. CRS pack (table, hints and datum variants). */
export const US_CRS_SRID: SridProvider = {
    srids: [
        ...DATUMS.map(geographic),
        ...DATUMS.flatMap(d => ZONES.flatMap(z => UNITS.flatMap(u => z.srids[d][u] ? [spcs(z, d, u, z.srids[d][u]!)] : []))),
        ...DATUMS.flatMap(d => UTM_ZONES.map(z => utm(d, z))),
        ...DATUMS.flatMap(d => ALBERS.map(a => albers(a, d))),
    ],
    // Only the representative datum (NAD83) is converted; NAD83(2011) is added later through datumVariants. State Plane is per unit (the value scale differs).
    // U.S. surveying convention is x = east, so axis swapping is not a candidate.
    candidates: [
        ...ZONES.flatMap(z => UNITS.flatMap(u => z.srids.nad83[u] ? [{ srid: z.srids.nad83[u]!, swap: false }] : [])),
        ...UTM_ZONES.map(z => ({ srid: UTM_BASE.nad83 + z, swap: false })),
        ...ALBERS.map(a => ({ srid: a.srids.nad83, swap: false })),
    ],
    datumVariants: {
        // Lon/lat: NAD83 / NAD83(2011) (added to the core's 4326 candidates).
        4326: DATUMS.map(d => GEOGRAPHIC[d]),
        ...Object.fromEntries(ZONES.flatMap(z => UNITS.flatMap(u => z.srids.nad83[u] && z.srids.nad83_2011[u] ? [[z.srids.nad83[u]!, [z.srids.nad83_2011[u]!]]] : []))),
        ...Object.fromEntries(UTM_ZONES.map(z => [UTM_BASE.nad83 + z, [UTM_BASE.nad83_2011 + z]])),
        ...Object.fromEntries(ALBERS.map(a => [a.srids.nad83, [a.srids.nad83_2011]])),
    },
    datums: [
        // Most federal data (TIGER, NHD, 3DEP) is NAD83 (4269). Newer surveys are NAD83(2011).
        { id: "nad83", label: DATUM_LABELS.nad83, factor: 0.99, wgs84Equivalent: true },
        { id: "nad83_2011", label: DATUM_LABELS.nad83_2011, factor: 0.98, wgs84Equivalent: true },
    ],
    hints,
    ai: "Common in the United States: 4269 (NAD83 lon/lat; TIGER/Line and most federal data), 6318 (NAD83(2011) lon/lat), State Plane (SPCS83) zones in meters (e.g. 26943 = NAD83 / California zone 3) and US survey feet (e.g. 2227 = NAD83 / California zone 3 (ftUS); local government data is usually in feet), 26901-26919 (NAD83 / UTM 1N-19N), 5070 (NAD83 / Conus Albers). An ESRI .prj name like NAD_1983_StatePlane_California_III_FIPS_0403_Feet means FIPS zone 0403 in US survey feet",
}
