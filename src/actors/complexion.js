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
  float dy=y+mix(16.3,17.43,rix);
  float noseLight=smoothstep(-.72,.7,-normal.x+.03);
  // A tapered side plane, then a short angular edge where the bridge
  // meets the tip. Separate the two shadow regions at the nostril.
  float sideOfNose=x-1.28-.04*dy-.63*smoothstep(-.4,4.,dy);
  float planeWidth=.85+.94*smoothstep(-.6,3.,dy)+.65*smoothstep(7.,14.,dy);
  float bridge=fmOval(vec2(sideOfNose-.54,dy-5.5),vec2(planeWidth,6.6));
  float tip=dy+.94-.54*abs(x+.27);
  float noseWing=fmOval(vec2(x-.36,dy+2.16),vec2(3.54,2.07));
  float tipPlane=(1.-smoothstep(-.36,.22,tip))*noseWing;
  float tipLine=fmLine(tip+.07,.20)*fmOval(vec2(x-1.,dy),vec2(1.92,1.66));
  float underLip=fmOval(vec2(x-mix(1.23,-.3,rix),y+mix(33.58,34.84,rix)),vec2(4.16,.82));
  float philtrum=fmOval(vec2(x-mix(.33,-.74,rix),y+mix(25.72,25.64,rix)),vec2(1.68,1.36));
  float chin=smoothstep(.43,.96,-normal.y)*smoothstep(31.,48.,-y);
  float keySide=dot(normal,normalize(vec3(-.56,.48,.67)));
  float contour=(1.-smoothstep(.03,.28,keySide))*.69+.31*(1.-smoothstep(-.17,.70,keySide));
  float cheek=fmOval(vec2(d-23.,y+11.46),vec2(11.,5.7));
  float planeEdge = fmLine(sideOfNose-1.02,.14)*fmOval(vec2(x-2.94,dy-1.97),vec2(.85,1.48));
  float warm=clamp(.27*bridge+.64*tipPlane+.73*tipLine+.55*underLip+.13*philtrum+.29*planeEdge,0.,1.);
  vec3 faceTone=mix(vec3(.925,.889,.913),vec3(.989,.945,.915),rix);
  faceTone*=1.-vec3(.11,.19,.16)*contour;
  faceTone*=1.-vec3(.47,.64,.63)*warm;
  faceTone*=1.-vec3(.139,.235,.195)*chin;
  faceTone*=1.-vec3(.025,.072,.04)*cheek;
  vec3 bounce=mix(vec3(.083,.04,.071),vec3(.115,.046,.021),rix);
  float rimOnCheek=pow(1.-facing,3.)*smoothstep(.02,.67,normal.x);
  vec3 lit=outgoingLight*faceTone + fmLight*(
    vec3(.107,.093,.075)*fmOval(vec2(x+.86,dy-1.64),vec2(.83,2.7))*noseLight
    + bounce*rimOnCheek
    + vec3(.036,.035,.042)*fmOval(vec2(d-20.,y+7.),vec2(8.14,1.63))
  );
  // Follow the curved turn under the jaw in bind space. Keep the cheek
  // bright up to the grazing contour when the chin is lifted.
  float jawHeight = y+mix(46.8-.026*d*d,48.8-.016*d*d,rix);
  float jawDepth = jawHeight + .32*(faceMM.z-mix(1.,2.,rix));
  float jawMask = (1.-smoothstep(3.,14.,jawHeight))*(1.-smoothstep(20.,32.,d));
  float under = (1.-smoothstep(-1.25,.52,jawDepth))*jawMask;
  float edgeInk = fmLine(jawDepth+.12,.23)*jawMask;
  lit *= 1.-vec3(.43,.62,.59)*under;
  lit *= 1.-vec3(.42,.63,.58)*edgeInk;
  outgoingLight=mix(outgoingLight,lit,skinWeight);
  float collar=flesh*(1.-smoothstep(.016,.036,abs(fmBind.x-.005)))*
      (1.-smoothstep(-48.,-39.,y))*smoothstep(-86.,-73.,y);
  outgoingLight*=vec3(1.)-vec3(.45,.63,.58)*collar*(1.-smoothstep(.07,.61,keySide));
`
