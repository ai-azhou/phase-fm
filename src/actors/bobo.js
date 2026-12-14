// 奶蛙 · two registered sheets. Keep pupil and earcup positions fixed;
// successive eyelids occlude the iris without ever compressing it.
export const radioDJ = /* glsl */`
#ifdef BOBO_DJ
  uniform float djTime, closeEyes;
  vec3 mascot(vec2 uv, vec3 base) {
    #ifdef BOBO_PORTRAIT
      const vec2 dims=vec2(1536.,1024.);
      const vec2 eyeRad=vec2(73.,84.);
      const vec2 eL=vec2(568.,243.), eR=vec2(956.,243.);
      const vec2 cupL=vec2(416.,754.), cupR=vec2(1104.,754.);
      const vec2 scale=vec2(114.,134.);
    #else
      const vec2 dims=vec2(1024.,1536.);
      const vec2 eyeRad=vec2(34.6,39.9);
      const vec2 eL=vec2(412.,140.), eR=vec2(593.,138.);
      const vec2 cupL=vec2(329.,390.), cupR=vec2(660.,390.);
      const vec2 scale=vec2(53.,63.);
    #endif
    vec2 pixel=uv*dims;
    bool leftSide=pixel.x<dims.x*.5;
    float side=leftSide?1.:-1.;
    vec2 eye=leftSide?eL:eR;
    vec2 rel=pixel-eye;
    vec2 q=mat2(.968,-.25*side,.25*side,.968)*rel/eyeRad;
    float r=length(q);
    float soft=clamp(fwidth(q.y),.009,.16);
    if(closeEyes>.001 && r<1.21) {
      // Recover the surrounding yellow from two points on the brow and cheek.
      float x=rel.x/eyeRad.x, y=rel.y/eyeRad.y;
      float eyeArc=sqrt(max(0.,1.27-.91*x*x));
      float seam=-.075+.217*x*x;
      float upper=mix(-1.13*eyeArc,seam,closeEyes);
      float lower=mix(1.13*eyeArc,seam,closeEyes);
      float d=min(y-upper,lower-y);
      float mask=(1.-smoothstep(1.03,1.21,r))*(1.-smoothstep(-soft,soft,d));
      vec2 offset=vec2(0.,eyeRad.y*1.22);
      vec2 at=vec2(eye.x+.41*rel.x,eye.y);
      vec3 a=textureLod(art,(at-offset)/dims,0.).rgb;
      vec3 b=textureLod(art,(at+offset)/dims,0.).rgb;
      vec3 lid=sRGBTransferEOTF(vec4(mix(a,b,clamp(.5+.41*y,0.,1.)),1.)).rgb;
      float arc=abs(y-upper);
      float line=(1.-smoothstep(.047-soft*.5,.047+soft*.5,arc))
                  *(1.-smoothstep(.78,.95,abs(x)))*smoothstep(.2,.65,closeEyes);
      base=mix(base,lid,mask);
      base=mix(base,vec3(.063,.018,.005),line);
    }
    // Modulate the inked VU ticks in 3.45 / 8 second beats. The glint
    // travels across machined faces separately from the emissive bars.
    vec2 ear=(pixel-(leftSide?cupL:cupR))/scale;
    float radius=length(ear);
    if(radius<1.18) {
      float beat=6.2831853*(djTime-1.8)/.43125;
      float kick=pow(.5+.5*cos(beat),4.);
      float amp=.38+.55*kick+.18*sin(beat*.5+side);
      float station=atan(side*ear.x,ear.y)/1.42;
      float on=1.-smoothstep(amp-.06,amp+.06,station);
      float led=smoothstep(.17,.51,min(base.g,base.b)-base.r);
      base=mix(base,base*(.127+on*1.27)+vec3(.018,.47,.52)*on,led);
      float lobe=abs(dot(ear,vec2(.76,-.58))-1.64*sin(1.98*djTime+.34*side));
      float edge=1.-smoothstep(.84,1.18,radius);
      base+=vec3(.165,.186,.231)*exp(-lobe*7.)*edge;
      base+=vec3(.015,.085,.121)*kick*edge*smoothstep(.46,.84,radius)*smoothstep(.0,.3,ear.y);
    }
    return base;
  }
#endif
`
