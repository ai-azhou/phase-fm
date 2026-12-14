import {EXIT} from '../core/timing.js'

// One revolution, timed from the instant the back of the set faces the lens.
// Speeds are in degrees/s. The first and last 90° are deliberately asymmetric.
// Integrate the velocity instead of easing two separate camera positions. The
// overshoot on the incoming side is zero and the acceleration is continuous.
// Fit the departing orb and the approaching one separately in screen
// space. Only the 60 ms around the back wall gets the whip-pan peak.
// Solve one shoulder on each side to preserve exactly 180° per half.
const apex=1633
const stops=[
  [-EXIT,0],[-.45,140],[-.32,216],[-.23,304],[-.13,315],[-.07,548.8],[-.03,975],
  [0,apex],[.03,685],[.07,289],[.14,277],[.24,246],[.34,201],[.46,135.8846153846154],
  [.60,77],[.74,45],[.90,38],[1.04,24],[1.16,13],[1.25,0]
]
const segments=[]
let accumulated=0
for(let i=1;i<stops.length;i++){
  const [a,from]=stops[i-1], [b,to]=stops[i]
  segments.push({a,b,from,to,angle:accumulated})
  accumulated+=(b-a)*(from+to)/2
}

export function rotationAt(t){
  if(t<=-EXIT)return {degrees:0,speed:0,motion:0}
  for(const {a,b,from,to,angle} of segments){
    if(t>=b)continue
    const u=(t-a)/(b-a),u2=u*u
    const degrees=angle+(b-a)*(from*u+(to-from)*u2*u*(1-.5*u))
    const speed=from+(to-from)*u2*(3-2*u)
    return {degrees,speed,motion:speed/apex}
  }
  return {degrees:360,speed:0,motion:0}
}
