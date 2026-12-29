'use strict';
// Short procedural effects. Schedule on the audio clock so fast cascades stay even.
const sfx=(()=>{
 const button=document.querySelector('#sound');
 let audio,master,noise,enabled=true;
 const active=new Set();
 try{enabled=localStorage.getItem('cubemine.sound')!=='off'}catch{}
 function update(){
  button.setAttribute('aria-pressed',String(enabled));
  button.title=enabled?'효과음 끄기 (M)':'효과음 켜기 (M)';
 }
 function unlock(){
  if(!enabled)return;
  try{
   if(!audio){
    const Audio=window.AudioContext||window.webkitAudioContext;
    if(!Audio)return;
    audio=new Audio({latencyHint:'interactive'});
    master=audio.createGain();
    master.gain.value=.52;
    const limiter=audio.createDynamicsCompressor();
    limiter.threshold.value=-12;
    limiter.ratio.value=6;
    limiter.attack.value=.002;
    limiter.release.value=.12;
    master.connect(limiter).connect(audio.destination);
    noise=audio.createBuffer(1,audio.sampleRate,audio.sampleRate);
    const data=noise.getChannelData(0);
    for(let i=0;i<data.length;i++)data[i]=Math.random()*2-1;
   }
   if(audio.state!=='running')audio.resume().catch(()=>{});
  }catch{audio=null}
 }
 function stop(){
  for(const source of active)source.stop();
  active.clear();
 }
 function play(event,count=1){
  if(!enabled||!audio||document.hidden)return;
  const now=audio.currentTime;
  function voice(source,output,delay,length,level,attack=.002){
   const t=now+delay,g=audio.createGain();
   g.gain.setValueAtTime(0,t);
   g.gain.linearRampToValueAtTime(level,t+attack);
   g.gain.exponentialRampToValueAtTime(.0001,t+length);
   output.connect(g).connect(master);
   active.add(source);
   source.onended=()=>active.delete(source);
   source.start(t);
   source.stop(t+length+.005);
  }
  function tone(delay,f,end,length,level,type='sine'){
   const osc=audio.createOscillator();
   osc.type=type;
   osc.frequency.setValueAtTime(f,now+delay);
   osc.frequency.exponentialRampToValueAtTime(end,now+delay+length*.65);
   voice(osc,osc,delay,length,level);
  }
  function hiss(delay,f,end,length,level,attack=.001){
   const src=audio.createBufferSource(),filter=audio.createBiquadFilter();
   src.buffer=noise;
   filter.type='bandpass';
   filter.Q.value=.7;
   filter.frequency.setValueAtTime(f,now+delay);
   filter.frequency.exponentialRampToValueAtTime(end,now+delay+length);
   src.connect(filter);
   voice(src,filter,delay,length,level,attack);
  }
  function click(t,pitch,volume){
   hiss(t,3900*pitch,900,.035,.29*volume);
   tone(t,1080*pitch,430*pitch,.043,.2*volume,'triangle');
   tone(t+.009,430*pitch,210*pitch,.061,.16*volume);
  }
  switch(event){
   case 'open':{
    click(0,1,1);
    const taps=Math.min(6,Math.ceil(Math.log2(count)));
    for(let i=1;i<=taps;i++)click(i*.027,.86+i*.09,.59-i*.05);
    break;
   }
   case 'flag':
    click(0,.8,.8);
    tone(.023,790,1180,.105,.18,'triangle');
    break;
   case 'unflag':
    tone(0,990,480,.092,.17,'triangle');
    click(.038,.7,.67);
    break;
   case 'turn':
    hiss(0,370,1550,.55,.22,.17);
    hiss(.25,1200,320,.39,.17,.084);
    for(let i=0;i<5;i++)click(.08+i*.113,.52,.23);
    break;
   case 'lock':
    click(0,.53,1.2);
    tone(0,210,90,.105,.2);
    break;
   case 'mine':
    click(0,.72,1);
    tone(.035,260,130,.34,.18,'triangle');
    tone(.16,165,70,.46,.21,'triangle');
    break;
   case 'boom':
    hiss(0,4800,320,.185,.57);
    hiss(.012,650,70,.93,.94,.015);
    tone(0,154,42,.72,.41);
    for(let i=0;i<9;i++)click(.09+i*.065+Math.random()*.04,.42+Math.random()*.6,.46-i*.04);
    break;
   case 'pop':
    hiss(0,2200,430,.14,.24);
    tone(0,360+Math.random()*100,85,.12,.15);
    for(let i=0;i<5;i++)hiss(.06+i*.034,4200,2000,.047,.07);
    break;
   case 'win':
    [523.25,659.25,784,1046.5].forEach((f,i)=>{
     tone(i*.109,f,f,i===3?.7:.32,.22,'triangle');
     tone(i*.109,f*2,f*2,.18,.055);
    });
    break;
   case 'reset':
    click(0,.78,1);
    click(.065,1.19,.83);
  }
 }
 button.onclick=()=>{
  enabled=!enabled;
  update();
  try{localStorage.setItem('cubemine.sound',enabled?'on':'off')}catch{}
  stop();
  if(enabled){unlock();play('reset')}
 };
 document.addEventListener('keydown',e=>{
  if(e.code==='KeyM'&&!e.repeat&&!e.altKey&&!e.ctrlKey&&!e.metaKey)button.click();
 });
 document.addEventListener('visibilitychange',()=>{if(document.hidden)stop()});
 update();
 return {unlock,play,stop};
})();
