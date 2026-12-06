export const FOG_CONFIG={health:{tutorial:5,normal:6,late:7},poiseRecovery:3.6,awareness:27,forgetAfter:7,maxLeash:30,bodyHeight:2.85,bodyRadius:.72,fixedStep:1/60} as const;
export function fogHealth(id:string){return id==='first'?FOG_CONFIG.health.tutorial:id.startsWith('wave-2')||id.startsWith('ravine-')?FOG_CONFIG.health.late:FOG_CONFIG.health.normal;}
