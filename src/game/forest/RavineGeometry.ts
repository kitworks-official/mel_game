/** One shared definition for render cutouts, physics, actors, map and route planning. */
export const CHASM={minX:76,maxX:100,minZ:-140,maxZ:82,depth:24,killY:-6};
export const RAVINE_ARENA={minX:105.5,maxX:120,minZ:-74,maxZ:-50};
export const BRIDGE={x:87,z:-86,width:34,depth:3.6,top:.12};
export function ravineArena(id:string){return id.startsWith('ravine-')?RAVINE_ARENA:null;}
