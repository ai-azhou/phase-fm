import {complexion,portraitTools} from './complexion.js'

// The two local stage models carry an independent material mask. Strand
// directions live in the rest pose so that head turns and ponytail bones do
// not slide the highlights over the albedo. All other models use stock PBR.
const controls = /* glsl */`
  uniform float fmLight;
  uniform vec3 phaseRim;
  float antialiasedInk(float wave){
    return 1. - smoothstep(.53,2.91,fwidth(wave));
  }
`
const setup = /* glsl */`
  varying vec4 fmFabric;
`
const fabric = /* glsl */`
  float mane=fmFabric.r;
  float flesh=fmFabric.g;
  float hardware=fmFabric.b;
  float rix=fmFabric.a;
  // Comb the strands in bind coordinates. The central forelock follows a
  // different arc from the temple sweep. Straight bangs fan from the crown.
  vec3 strandPoint=fmBind*1000.-mix(vec3(10.55,886.,88.),vec3(1.1,903.75,43.),rix);
  float strandX=strandPoint.x, strandY=strandPoint.y, strandZ=strandPoint.z;
  float crown=smoothstep(9.,69.,strandY);
  float loose=smoothstep(-60.,-4.,strandZ+.84*max(0.,strandY-22.))*smoothstep(-41.,-1.,strandY);
  float fringe=smoothstep(-11.,8.,strandZ)*smoothstep(-18.,11.,strandY)
      *(1.-smoothstep(33.,56.,abs(strandX)))*mane;
  // Reject interpolated hair weights on the forehead and glove seams.
  float skinLeak=smoothstep(.12,.36,diffuseColor.r-diffuseColor.b)*smoothstep(.12,.27,diffuseColor.g);
  fringe*=1.-skinLeak;
  float bang=(strandX-2.8)*(.86+.64*crown+.78*crown*crown)
      +1.2*sin(strandY*.082+strandX*.053)+.11*strandZ;
  float part=1.-smoothstep(-22.,-14.,strandX-.23*(strandY-20.));
  float waveCentre=strandX-.0095*(strandY-34.)*(strandY-34.)+.072*strandZ;
  float waveSide=strandX+.0044*(strandY-56.)*(strandY-56.)-.40*strandY+.11*strandZ;
  float waveSweep=strandX+.93*strandY+.02*strandZ+1.2*sin(.12*strandY);
  float waveFront=mix(waveCentre,waveSide+7.,part);
  waveFront=mix(waveFront,waveSweep-34.,smoothstep(1.,14.,strandX));
  float tail=smoothstep(44.,74.,abs(strandX))*(1.-smoothstep(-82.,-55.,strandZ));
  float stream=mix(strandX+sin(.056*strandY+.021*strandZ)*8.,mix(waveFront,bang,rix),loose);
  stream=mix(stream,strandY+.60*strandZ+.31*abs(strandX),tail*rix);
  float flow=stream+.21*sin(.25*stream+.08*strandY)+.55*sin(.10*stream+.045*strandY);
  float stroke=flow*3.22+.78*sin(1.03*stream+.023*strandY);
  float lock=flow*.61+.47*sin(flow*.39+strandZ*.015);
  float fine=stroke*2.127+.95*sin(.78*flow+.036*strandY);
  float k=antialiasedInk(stroke), kk=antialiasedInk(fine);
  float fibre=k*(.062*sin(stroke)+.036*sin(1.42*stroke+.63))
           +kk*.077*sin(fine)+.132*sin(lock)*antialiasedInk(lock);
  vec3 spark=mix(vec3(.84,.82,1.),vec3(1.,.38,.51),rix);
`
const ink = /* glsl */`
  float facing = clamp(dot(normalize(vViewPosition),normal),0.,1.);
  float silhouette = pow(1.-facing,3.2);
  vec3 pigment=diffuseColor.rgb;
  float key = dot(normal,normalize(vec3(-.48,.47,.81)));
  float soft = clamp(key*.68+.40,0.,1.);
  float lightBand = smoothstep(.001+.024*flesh,.26+.115*flesh,key);
  float fill = .24*soft + .76*lightBand;
  vec3 side=mix(vec3(.44,.43,.67),vec3(.79,.55,.56),flesh);
  vec3 value=mix(side,vec3(1.03,.994,.998),fill);
  vec3 inkColor=pigment*(value+vec3(.055,.016,.01)*flesh)*fmLight;
  float mixAmount = clamp(.36 + .17*mane + .46*flesh - .34*hardware,.08,.85);
  outgoingLight=mix(outgoingLight,inkColor,mixAmount);
  float grey=dot(outgoingLight,vec3(.22,.69,.09));
  outgoingLight=max(vec3(0.),mix(vec3(grey),outgoingLight,1.095+.022*mane));
  outgoingLight*=.925+.048*flesh+.047*hardware;
  float outer=1.-smoothstep(.045,.39,facing);
  outgoingLight*=1.-outer*(.37-.27*hardware);
`
const hair = /* glsl */`
  float weft=(fmBind.y+.23*fmBind.z)*3880.+.77*sin(fmBind.x*590.);
  float yarn=(fmBind.x+.43*fmBind.z)*3930.+.61*sin(fmBind.y*526.);
  float warmSkin=smoothstep(.22,.51,pigment.r)*smoothstep(.086,.22,pigment.g)
        *smoothstep(.061,.23,pigment.r-pigment.b);
  float cotton=(1.-max(max(hardware,flesh),mane))*(1.-warmSkin);
  float textile=(sin(weft)*antialiasedInk(weft)+.56*sin(yarn)*antialiasedInk(yarn))*.035;
  outgoingLight*=1.+cotton*textile;
  // Keep the inked parting and the sliver of light on its lip registered
  // to the lock, even when the specular lobe shifts on a turn.
  float parting=antialiasedInk(lock)*smoothstep(.61,.995,cos(lock));
  float glint=antialiasedInk(lock)*smoothstep(.74,.99,cos(lock-.82));
  float thin=k*smoothstep(.84,.99,sin(stroke+.11));
  float litSide=dot(normal,normalize(vec3(-.27,.49,.87)));
  float broad=smoothstep(.10,.88,litSide);
  float broken=sin(.55*flow+.36*sin(1.3*flow));
  float cut=smoothstep(.19,.55,.34+broken*.18+.42*sin(stroke)*k+.26*cos(fine)*kk);
  float layer=mix(1.,.27,parting)*(.64+.36*broad);
  float height=strandY-mix(32.8,36.,rix)+.007*strandX*strandX-.019*strandX
      +mix(1.9,.59,rix)*broken+.22*sin(stroke*.95)*k+2.4*(litSide-.74);
  float slash=fmLine(height,1.2+.55*broken+.46*cos(fine)*kk);
  float bloom=exp(-.048*height*height);
  float root=1.-smoothstep(.08,.6,abs((strandY-59.)*.048)+.032*abs(strandX));
  // The lower section of each blunt-cut bang is in contact shadow.
  float edge=(1.-smoothstep(9.,22.,strandY))*.6+root;
  float lightRim=smoothstep(.41,.81,litSide);
  vec3 fringeTone=mix(vec3(.42,.35,.68),vec3(.87,.002,.122),rix);
  float electric=(1.-rix)*smoothstep(.10,.36,pigment.b-pigment.r)*smoothstep(.1,.68,1.-pigment.r*4.);
  fringeTone=mix(fringeTone,vec3(.006,.033,.98),electric);
  float valueHair=dot(pigment,mix(vec3(.28,.35,.37),vec3(.87,.04,.09),rix));
  vec3 painted=fringeTone*mix(.39,1.33,smoothstep(.02,.78,valueHair))*(.64+.41*broad);
  outgoingLight=mix(outgoingLight,painted*fmLight,fringe*mix(.55,.76,rix));
  float colourShift=.26*(1.-broad)+.33*parting+.29*edge*fringe-.18*glint;
  outgoingLight*=1.+mane*(fibre-.10-colourShift);
  outgoingLight+=spark*mane*fmLight*(.058*thin+.035*glint)*(.20+.80*broad);
  float brightest=slash*cut*(.19+.81*layer);
  float secondCut=fmLine(height-3.15,.64)*smoothstep(.0,.53,broken)*cut;
  vec3 keySpark=mix(vec3(.87,.82,1.),vec3(1.,.75,.71),rix);
  outgoingLight+=fringe*fmLight*(spark*(.042*bloom+.092*bloom*cut)
       +keySpark*(1.01*brightest+.38*secondCut))*(.48+.52*lightRim);
  float glancing=pow(1.-facing,4.6);
  float edgeCatch=smoothstep(-.18,.56,normal.x+.3*normal.y);
  vec3 backlight=mix(vec3(.32,.42,.82),phaseRim*12.,edgeCatch);
  outgoingLight+=glancing*backlight*fmLight*(.062+.184*mane+.074*hardware);
  // Broad strip lights reflected in the moving wrist chains. Keep the highlight
  // within the physical rings and leave gold earrings and headphone shells alone.
  float cuff=rix*hardware*smoothstep(.162,.185,abs(fmBind.x));
  float reflection=dot(reflect(-normalize(vViewPosition),normal),normalize(vec3(.07,.88,.48)));
  float strip=pow(max(0.,1.-abs(reflection-.37)),8.);
  outgoingLight+=cuff*fmLight*vec3(.51,.54,.63)*(.054+.345*strip);
`
const expression = /* glsl */`
  float mane=0.,flesh=1.,hardware=0.;
`
// Hold the dark lash line and pupil against the coloured stage fill.
// The local bound includes the closed lids and excludes brows and lips.
const eyeInk = /* glsl */`
  float orbit=(1.-smoothstep(5.4,8.3,abs(y)))*smoothstep(5.,9.,d)
             *(1.-smoothstep(36.,40.,d))*smoothstep(-25.,-14.,faceMM.z);
  float valueEye=max(max(pigment.r,pigment.g),pigment.b);
  float graphite=1.-smoothstep(.018,.14,valueEye);
  outgoingLight=mix(outgoingLight,pigment*fmLight*.68,orbit*graphite*.91);
`
const finish = /* glsl */`
  outgoingLight = phaseScan(outgoingLight,silhouette,-vViewPosition.xy);
  #include <opaque_fragment>
`
export function performerShader(shader,light,isBody,character){
  shader.uniforms.fmLight=light
  const bind='varying vec3 fmBind;\nvarying vec3 fmBindNormal;\n'
  const fabricAttr=isBody ? 'attribute vec4 _fm_shade;\n'+setup : ''
  const origin='fmBind = position; fmBindNormal = normal;' + (isBody ? ' fmFabric = _fm_shade;' : '')
  shader.vertexShader=bind+fabricAttr+shader.vertexShader.replace(
    '#include <begin_vertex>', '#include <begin_vertex>\n'+origin
  )
  const face=expression+(character==='rix'?'float rix=1.;':'float rix=0.;')
  shader.fragmentShader=bind+controls+portraitTools+(isBody?setup:'')+shader.fragmentShader.replace(
    '#include <opaque_fragment>', (isBody?fabric:face)+ink+(isBody?hair:'')+complexion+(isBody?'':eyeInk)+finish)
}
