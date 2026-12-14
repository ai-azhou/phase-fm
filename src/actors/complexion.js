// Both original attachments and the body have positions in the same bind
// space. Express features relative to the orbital centre, in 1/1000 of height.
// Normals are in view space, so the shape of the light follows head turns.
export const portraitTools = /* glsl */`
  float fmOval(vec2 xy, vec2 radius) {
    vec2 q=xy/radius;
    return exp(-dot(q,q));
  }
  float fmLine(float d,float radius){
    float feather = max(.09, .61*fwidth(d));
    return 1. - smoothstep(radius-feather,radius+feather,abs(d));
  }
`
export const complexion = /* glsl */`
  vec3 faceMM = 1000.*fmBind - mix(vec3(10.55,886.,88.),vec3(1.1,903.75,43.),rix);
  vec2 facePos = faceMM.xy;
  float x=facePos.x,y=facePos.y,d=abs(x);
  float faceMask=flesh * smoothstep(-32.,-9.,faceMM.z)
      * (1.-smoothstep(33.,40.,d)) * (1.-smoothstep(23.,33.,y))
      * smoothstep(-58.,-48.,y);
  // Warm reflected light is restricted to skin. Preserve iris saturation,
  // blue-black liner, lip gloss, and the small painted catchlights.
  float isSkin = smoothstep(.23,.64,pigment.r) * smoothstep(.095,.33,pigment.g)
      * (1.-smoothstep(.48,.79,pigment.b-pigment.r));
  float skinWeight=faceMask*isSkin*(1.-smoothstep(16.,18.,faceMM.z));
  vec3 restN=normalize(fmBindNormal);
  float keySide=dot(normal,normalize(vec3(-.56,.48,.67)));
  // Ease the cheek into a broad lit plane. The mandible turns down quite
  // sharply on Rix. Follow the local surface, independent of camera roll.
  float lower=smoothstep(23.,38.,-y);
  float cheeks=smoothstep(2.,10.,d)+lower;
  float jawZone=lower*(1.-smoothstep(24.,36.,d))*smoothstep(-38.,-19.,faceMM.z);
  float down=smoothstep(.28,.93,-restN.y);
  float setback=-faceMM.z-.030*d*d;
  float turn=restN.z-.45*down;
  float aa=max(.052,.69*fwidth(turn));
  float slope=(1.-smoothstep(-.17-aa,.16+aa,turn))*smoothstep(.20,.66,-restN.y);
  float shade=max(slope,smoothstep(.64,6.7,setback)*smoothstep(32.,46.,-y));
  float sideSoft=smoothstep(-.33,.45,keySide);
  float blush=fmOval(vec2(d-22.,y+11.58),vec2(11.5,5.4));
  vec3 baseTone=mix(vec3(.934,.87,.91),vec3(1.,.943,.888),rix);
  vec3 lit=outgoingLight*baseTone;
  vec3 porcelain=fmLight*mix(vec3(.845,.552,.52),vec3(.938,.53,.405),rix);
  vec3 reflected=porcelain*mix(vec3(.91,.815,.825),vec3(1.,.99,1.),sideSoft);
  // Avoid duplicating the steep falloff of the stage key on a turning jaw.
  float plane=clamp(cheeks,0.,1.)*smoothstep(.04,.58,restN.z)*smoothstep(3.,20.,-y);
  lit=mix(lit,reflected,.29*plane);
  lit=mix(lit,reflected,.81*jawZone*(1.-shade));
  lit*=1.-vec3(.017,.082,.043)*blush;
  float valley=smoothstep(-2.,16.,setback);
  vec3 shadow=porcelain*mix(vec3(.304,.149,.161),vec3(.117,.060,.064),valley);
  lit=mix(lit,shadow,jawZone*shade*.96);
  float rimOnCheek=pow(1.-facing,3.)*smoothstep(.02,.67,normal.x);
  lit+=fmLight*vec3(.16,.098,.102)*rimOnCheek*(1.-shade);
  // Two distinct, curved nasal planes and a small light break at the ala.
  float dy=y+mix(15.8,18.52,rix);
  float noseSide=mix(-1.,1.,rix);
  float sx=noseSide*x;
  float flute=sx-1.76-.094*dy+.71*exp(-.17*dy*dy);
  float bridge=fmOval(vec2(flute-.67,dy-4.8),vec2(1.35+.063*max(0.,dy),6.0));
  float tip=dy+.89-.41*abs(x+.17);
  float nose=fmOval(vec2(x,dy+2.64),vec2(4.23,2.04));
  float underNose=(1.-smoothstep(-.58,.26,tip))*nose;
  float wing=fmOval(vec2(d-3.68,dy+2.22),vec2(1.65,1.82));
  float bridgeLine=fmLine(flute+.42,.17)*fmOval(vec2(sx-1.22,dy-1.92),vec2(1.33,3.51));
  float alarEdge=dy+2.35-.22*(d-3.)+.52*(d-3.35)*(d-3.35);
  float curl=fmLine(alarEdge-1.37,.18)*fmOval(vec2(d-3.9,dy+1.54),vec2(1.2,1.80));
  float noseShadow=.44*bridge+.42*bridgeLine+.45*underNose+
      .28*curl+wing*(.055+.52*smoothstep(-1.,2.3,sx));
  float noseLit=fmOval(vec2(x+.76,dy-1.45),vec2(.87,2.26))+.71*fmOval(vec2(sx+3.25,dy+1.23),vec2(1.26,.71));
  noseLit+=.95*fmLine(flute+.92,.25)*fmOval(vec2(sx-1.5,dy-2.32),vec2(1.14,2.11));
  float below=y+mix(33.8,37.04,rix);
  float underLip=fmOval(vec2(x-mix(1.21,-1.48,rix),below),vec2(4.76,.97));
  float philtrum=fmOval(vec2(x-mix(.33,-.74,rix),y+mix(25.42,26.28,rix)),vec2(1.68,1.5));
  float warm=clamp(noseShadow+.53*underLip+.16*philtrum,0.,1.);
  lit*=1.-vec3(.41,.62,.56)*warm;
  lit+=fmLight*(vec3(.18,.152,.118)*noseLit
      + vec3(.058,.051,.052)*fmOval(vec2(d-20.,y+6.7),vec2(8.14,1.3)));
  outgoingLight=mix(outgoingLight,lit,skinWeight);
  // The cast shadow continues across the throat, including the strip behind
  // the jaw where the texture switches from facial skin to the neck.
  float collar=flesh*(1.-smoothstep(20.,36.,d))*
      (1.-smoothstep(-58.,-44.,y))*smoothstep(-86.,-73.,y);
  float throat=(1.-smoothstep(-26.,-13.,faceMM.z))*smoothstep(39.,52.,-y)
      *smoothstep(-81.,-53.,y)*(1.-smoothstep(19.,31.,d))*flesh;
  // Keep the underside in occlusion all the way back to the neck.
  // The curved depth is measured from the arch around the chin.
  float occlusion=smoothstep(.5,8.,setback)*smoothstep(32.,46.,-y)
      *(1.-smoothstep(19.,34.,d))*smoothstep(-55.,-32.,faceMM.z)
      *smoothstep(-75.,-47.,y)*flesh;
  vec3 transmitted=porcelain*mix(vec3(.055,.017,.021),vec3(.54,.28,.239),smoothstep(43.,65.,-y));
  outgoingLight=mix(outgoingLight,transmitted,occlusion*mix(.22,.95,rix));
  outgoingLight*=1.-vec3(.34,.41,.38)*throat;
  outgoingLight*=vec3(1.)-vec3(.45,.63,.58)*collar*(1.-smoothstep(.07,.61,keySide));
`
