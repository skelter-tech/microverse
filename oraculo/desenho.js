'use strict';
/* Luz e cores da cidade, iguais às da nave (../nave/nave.js), e o sorteio com semente que a cidade usa. */
const Mundo = (() => {
  function sorteador(s) { s = s >>> 0; return () => { s = (Math.imul(1664525, s) + 1013904223) >>> 0; return s / 4294967296; }; }
  return { sorteador };
})();
const Desenho = { VERT: `attribute vec3 p,n,c,t;uniform mat4 VP,M;varying vec3 vP,vN,vC,vT;
void main(){vec4 w=M*vec4(p,1.);vP=w.xyz;vN=mat3(M[0].xyz,M[1].xyz,M[2].xyz)*n;vC=c;vT=t;gl_Position=VP*w;}`, FRAG: `precision highp float;varying vec3 vP,vN,vC,vT;
uniform vec3 olho,nevoa,eixo,janela,tinta;uniform float tempo,energia,alfa,volta,brilho;
float h(vec2 q){return fract(sin(dot(q,vec2(12.9898,78.233)))*43758.5453);}
void main(){
 float d=distance(vP,olho),k=vT.z;vec3 base=vC*tinta,N=normalize(vN),col;
 float raio=length(vP.xy);vec3 dentro=vec3(-vP.xy/max(raio,1.),0.);
 float luz=(.38+.42*max(dot(N,dentro),0.)+.2*max(dot(N,normalize(olho-vP)),0.))*(.55+.6*energia);
 if(k<.5)col=base*luz*1.15;
 else if(k<1.5){
  vec2 g=vec2(vT.x/3.4,vT.y/4.2),i=floor(g),f=fract(g);
  float w=step(.24,f.x)*step(f.x,.76)*step(.28,f.y)*step(f.y,.78),q=h(i),pisca=energia<.21?step(.35,h(vec2(floor(tempo*3.),q))):1.;
  float a=step(q,energia*.72)*pisca,longe=smoothstep(220.,520.,d);
  w=mix(w,.26,longe);a=mix(a,energia*.72,longe);
  col=base*luz*(1.-.55*w)+janela*w*a*1.05;
 }else if(k<2.5){
  float ru=step(fract(vT.x/6.),1./6.),rv=step(fract(vT.y/9.),1./9.),rua=max(ru,rv);
  float fx=ru*(1.-rv)*step(.45,fract(vT.x))*step(fract(vT.x),.55)*step(.5,fract(vT.y*3.));
  float fy=rv*(1.-ru)*step(.46,fract(vT.y))*step(fract(vT.y),.54)*step(.5,fract(vT.x*2.));
  col=base*luz*(rua>.5?.62:1.)+eixo*max(fx,fy)*(.25+.75*energia)*(1.-smoothstep(200.,500.,d));
 }else if(k<3.5){
  float s=smoothstep(.0,.08,abs(fract(vT.y/21.)-.5));col=base*luz*(.72+.28*s);
 }else if(k<4.5)col=base*brilho;
 else if(k<5.5){
  float r=length(vT.xy),a=atan(vT.y,vT.x),s=.5+.5*sin(a*5.+log(r+.02)*7.+tempo*5.);
  col=mix(vec3(.05,.03,.2),mix(eixo,vec3(.4,1.,.85),s),.25+.75*s)+vec3(1.)*pow(max(0.,1.-r),4.);
 }else if(k>6.5){
  vec2 q=vT.xy*vec2(38.,33.);q.x+=.5*mod(floor(q.y),2.);vec2 g=abs(fract(q)-.5);
  float r=length(vT.xy),b=smoothstep(.36,.5,max(g.x,g.y)),o=pow(.5+.5*sin(r*46.-tempo*5.),4.);
  col=base*(.1+.55*b+.3*o)*brilho;
 }else{
  float s=pow(.5+.5*sin(vP.z*.03-tempo*9.),6.);col=mix(eixo*.55,vec3(1.),s)*(.3+.8*energia);
 }
 float nv=1.-exp(-pow(d/760.,1.7));if(k>3.5)nv*=.55;
 if(alfa<1.)col*=1.-nv;else col=mix(col,nevoa,nv);
 float l=dot(col,vec3(.3,.6,.1));col=mix(col,l*vec3(.55,.95,1.35),volta*.7);
 gl_FragColor=vec4(col,alfa);
}` };
