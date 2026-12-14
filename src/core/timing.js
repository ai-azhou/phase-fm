export const LEAD=.80
export const PRESS=.65
export const REEL=6.10
export const TOWER=5.25
export const BEGIN=PRESS+REEL+TOWER
export const EXIT=.55
export const RESULT=3.5
// Cut from the S portrait to the unlit wide before the turn. In a film this
// uses the tail of the existing S hold, so the next downbeat does not drift.
export const SHOTS=[4.30,9.30,14.30,19.30]
export const resetTime=(card,t=Infinity)=>card.grade==='S'&&t>=SHOTS[0]?.35:0
// Clock of the new scene when the tower passes the lens. Keep all music
// and voice downbeats fixed while the previous result remains up longer.
export const crossAt=card=>!card?0:card.grade==='S'?.30:.20
export const hit=card=>card.grade==='S'?1.8:1.55
export const hold=card=>card.grade==='S'?24.30:2.90
export const clickTime=card=>hit(card)+.24
export const PROFILES={
  high:{width:1920,height:1080,fps:60,label:'高清'}, standard:{width:1536,height:864,fps:30,label:'标准'}
}
export function score(run) {
  let elapsed=LEAD+BEGIN
  const cards=run.cards.map((card,i)=>{
    const start=elapsed, impact=start+hit(card), cross=i?crossAt(card):0
    elapsed=start+hold(card)+EXIT
    const until=elapsed+crossAt(run.cards[i+1]),end=until-EXIT
    return {card,index:i,start,cross,impact,end,until,seed:run.seeds[i]}
  })
  return {cards,grades:run.cards.map(c=>c.grade),results:elapsed,duration:Math.round((elapsed+RESULT)*1e6)/1e6}
}
export function at(timeline,t) {
  // Frame boundaries are inclusive on entrance for every frame rate. Avoid
  // accumulating sub-frame rounding when 3.45s spans 103.5 frames at 30 Hz.
  const time=t+1e-7,p=time-LEAD
  if(p<PRESS)return {mode:'cover',t:time,pressed:p}
  if(p<PRESS+REEL)return {mode:'reel',t:p-PRESS}
  if(p<BEGIN)return {mode:'tower',t:p-PRESS-REEL,grades:timeline.grades}
  if(time>=timeline.results)return {mode:'result',t:time-timeline.results}
  const a=timeline.cards.find(k=>time<k.until)
  return {mode:'card',card:a.card,index:a.index,seed:a.seed,grades:timeline.grades,
    t:time-a.start,cross:a.cross,world:p-PRESS-REEL,leave:time-a.end+resetTime(a.card),
    exit:Math.max(0,Math.min(1,(time-a.end)/EXIT))}
}
