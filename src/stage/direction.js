import {bell, ease, expo, mix} from './core.js'

// All times are in seconds relative to the first frame of grade light.
// Flash, lens response, and settling are deliberately separate. In particular
// the monochrome exposure must remain sharp between the two defocus lobes.
export function revealCue(rank,p) {
  const b=(center,width)=>bell(center,width,p)
  const window=(lo,hi,edge)=>ease(lo-edge,lo,p)*(1-ease(hi,hi+edge,p))
  if(rank===2)return {
    blackout:.735*ease(-.847,-.592,p)*(1-ease(-.345,-.247,p)),
    mono:window(-.195,-.162,.018),
    blur:3.46*b(-.273,.048)+3.48*b(-.075,.047)+2.92*b(.116,.047),
    burst:.88*b(.031,.087)+.39*b(.268,.249),
    halo:.77*b(.409,.257)+.23*b(.68,.411),
    wash:ease(-.016,.011,p)*(1-.953*ease(.39,1.38,p)),
    // The rising backlight outlines the performers before the key comes on.
    key:.28+.72*ease(.087,.412,p),
    punch:.41*b(.092,.13)-.089*b(.265,.103),
    nod:.006*b(.115,.115)-.0024*b(.29,.11),
    display:ease(.011,.158,p)
  }
  if(rank===1)return {
    mono:window(-.065,-.036,.021),
    blur:3.27*b(-.112,.036)+3.18*b(.064,.045)+1.31*b(.224,.046),
    burst:.57*b(.045,.092)+.147*b(.203,.143),
    halo:.55*b(.357,.247),
    wash:ease(-.018,.015,p)*(.58+.33*(1-ease(.19,.74,p))),
    key:.14+.86*ease(.16,.498,p),
    punch:.276*b(.105,.108)-.049*b(.268,.114),
    nod:.01*b(.101,.128),
    display:ease(.082,.438,p)
  }
  return {
    mono:Math.max(.85*window(-.26,-.104,.084),window(-.056,-.024,.019),.94*b(.252,.026)),
    blur:3.71*b(-.158,.066)+3.27*b(.048,.067)+1.94*b(.197,.043),
    burst:.33*b(.023,.075)+.165*b(.164,.138),
    halo:-.127,
    wash:ease(-.022,.03,p)*(.30+.108*(1-ease(.071,.453,p))),
    key:1, punch:.147*b(.047,.08)-.037*b(.161,.073),
    nod:-.012*b(.093,.068)+.0037*b(.255,.082),
    display:ease(-.01,.072,p)
  }
}

// First shot starts on the crown of the stack. Pull down over the blank
// cabinets before their grades lock, and let the last channel breathe.
export function towerCue(t,rank){
  const pull=1-(1-Math.min(1,Math.max(0,(t-.055)/1.91)))**2.38
  const lock=rank===2?bell(3.456,.155,t)+.42*bell(3.718,.16,t):0
  return {
    pull,
    pitch:mix(1.025,.347,pull)+.007*lock,
    blur:rank===2?3.66*bell(3.031,.148,t)+2.34*bell(3.55,.108,t):1.28*bell(2.984,.099,t),
    exposure:lock,
    focus:rank===2?1-ease(3.61,4.14,t):0
  }
}

// The very first orbit has no departing card. Lead with the tower, not
// a crop of a result. Integrate the kick over the first third of the move.
export function firstTurn(t) {
  const start=ease(.018,.54,t)
  const land=expo((t-.27)/1.013)
  return .56*start+.44*land
}
