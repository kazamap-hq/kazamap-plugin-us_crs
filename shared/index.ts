// CRS pack for the United States (part of the us_all bundle): the SRID table, scoring candidates, datums, and .prj and file name hints for
// NAD83 / NAD83(2011) lon/lat, State Plane (SPCS83), UTM 1 to 19N and Albers.
// The state subdivisions (zone -> state, the state of an address) stay in the us pack.
import type { RegionPack } from "kazamap-plugin-api"
import { US_CRS_SRID } from "./srid"

/** The U.S. CRS pack. */
const pack: RegionPack = {
    srid: US_CRS_SRID,
}

export default pack
