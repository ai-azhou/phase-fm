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
  vec3 basePoint=fmBind - mix(vec3(.010,.925,.045),vec3(.001,.934,-.013),rix);
  // Follow the diverging fringe, with the parting just above the temple.
  float sweep=mix(-.84,.42,smoothstep(-.015,.018,basePoint.x-.007));
  float swept=basePoint.x+(basePoint.y+.006)*sweep
      +sin(basePoint.y*60.+basePoint.z*18.)*.0016+.086*basePoint.z;
  float stream=mix(basePoint.x+sin(27.*basePoint.y+50.*basePoint.z)*.008,swept,
      smoothstep(-.022,.021,basePoint.z));
  float locks=basePoint.x*(1.+smoothstep(-.02,.055,basePoint.y)*1.59)
      +basePoint.z*.11+basePoint.y*.024;
  float tail=smoothstep(.045,.076,abs(basePoint.x))*(1.-smoothstep(-.083,-.05,basePoint.z));
  locks=mix(locks,basePoint.y+.6*basePoint.z+.31*abs(basePoint.x),tail);
  float flow=mix(stream,locks,rix);
  flow+=.00052*sin(135.*flow+18.*basePoint.y+4.*sin(basePoint.z*29.));
  float stroke=flow*2330.+4.1*sin(138.*flow+38.*basePoint.y)+9.*basePoint.z;
  float fine=stroke*2.074 + sin(8.33*stroke*.1)+.38*cos(basePoint.y*142.);
  float k=antialiasedInk(stroke), kk=antialiasedInk(fine);
  float fibre=(.051*sin(stroke)+.038*sin(stroke*1.618+.63))*k
             +.043*(sin(fine)+.38*cos(1.38*fine))*kk;
  float strandGleam=smoothstep(.80,.994,sin(stroke*1.21-.23))*k;
  float highlight=dot(normal,normalize(vec3(-.34,.49,.81)));
  float band=smoothstep(.64,.895,highlight+.054*sin(flow*231.7)-.045*normal.y);
  float crescent=exp(-abs(basePoint.y-.021*sin(flow*57.7+1.38)+.005)*177.);
  vec3 spark=mix(vec3(.57,.63,1.),vec3(1.,.37,.51),rix);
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
  outgoingLight*=1.+mane*fibre+cotton*textile;
  vec3 streak=spark*(.012*strandGleam+.041*band*strandGleam+.058*band*crescent);
  float strandOcclusion=(.46-.26*sin(stroke*.33)-.20*cos(stroke*.71))*k;
  float darkHair=1.-smoothstep(.025,.24,key);
  outgoingLight*=1.-mane*(.135+.19*darkHair+.097*strandOcclusion);
  outgoingLight+=streak*mane*fmLight;
  // Directed glints on the curved fringe. Follow the lock normals and
  // break the band into fine strokes, with derivatives for the wide shots.
  vec3 q=basePoint*1000.;
  float fringe=smoothstep(-37.,-12.,q.y)*smoothstep(-11.,7.,q.z)*
      (1.-smoothstep(34.,57.,abs(q.x)))*mane;
  float phase=(q.x+.008*q.x*q.y-.0019*q.y*q.y)*2.8+.65*sin(.61*q.y+.176*q.x);
  float teeth=antialiasedInk(phase);
  float groove=.59+.41*sin(phase+.32*sin(phase*1.732));
  float taper=dot(normal,normalize(vec3(-.19,.39,.9)))+.03*sin(phase*.28);
  float height=q.y-mix(1.4,6.4,rix)+q.x*q.x*.0065-.065*q.x+.37*sin(.52*q.x);
  float groups=sin(.55*q.x+.34*sin(1.8*q.x));
  float shard=sin(phase*.62+.58*groups);
  float stripe=fmLine(height+.59*groups+.26*shard,.52+.21*shard);
  stripe+=.28*exp(-height*height*.14);
  float hairs=teeth*groove;
  float lustre=(.16+.84*hairs)*stripe*smoothstep(.60,.9,taper)*(.59+.41*groups);
  outgoingLight*=1.-fringe*.21*hairs;
  outgoingLight+=fringe*mix(vec3(.58,.64,.94),vec3(1.,.44,.54),rix)*lustre*fmLight*.65;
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
const finish = /* glsl */`
  outgoingLight = phaseScan(outgoingLight,silhouette,-vViewPosition.xy);
  #include <opaque_fragment>
`
export function performerShader(shader,light,isBody,character){
  shader.uniforms.fmLight=light
  const bind='varying vec3 fmBind;\n'
  const fabricAttr=isBody ? 'attribute vec4 _fm_shade;\n'+setup : ''
  const origin=isBody ? 'fmBind = position; fmFabric = _fm_shade;' : 'fmBind = position;'
  shader.vertexShader=bind+fabricAttr+shader.vertexShader.replace(
    '#include <begin_vertex>', '#include <begin_vertex>\n'+origin
  )
  const face=expression+(character==='rix'?'float rix=1.;':'float rix=0.;')
  shader.fragmentShader=bind+controls+portraitTools+(isBody?setup:'')+shader.fragmentShader.replace(
    '#include <opaque_fragment>', (isBody?fabric:face)+ink+(isBody?hair:'')+complexion+finish)
}
