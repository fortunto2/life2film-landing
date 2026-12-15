// Only virtual inputs. The tools run their own encoders and download handlers.
import { serve } from '../../../../shared/superduper-site-kit/scripts/design/browser.mjs';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { readFileSync } from 'node:fs';
const { chromium } = createRequire(resolve('../../shared/superduper-site-kit/design/gallery/package.json'))('playwright-core');
const site = await serve(resolve(process.env.FILM_DIST || 'dist'));
const browser = await chromium.launch({ channel:'chrome' });
const data = path => readFileSync(path).toString('base64');
try {
  for (const name of process.argv.slice(2)) {
    const p=await browser.newPage({viewport:{width:440,height:820},deviceScaleFactor:2,colorScheme:'dark',reducedMotion:'reduce'});
    p.setDefaultTimeout(10000);
    await p.route('**/*',r=>r.request().url().startsWith(site.url)?r.continue():r.abort());
    await p.goto(site.url+'/tools/'+name+'/');
    await p.evaluate(()=>document.fonts.ready);
    const subject=p.locator('[data-film=subject]').first();
    const shot=async n=>subject.screenshot({path:'_work/'+name+'-'+n+'.png',animations:'disabled'});
    if(name==='tap-tempo'){
      await shot(0);
      await p.clock.install();
      await p.clock.pauseAt(new Date(Date.now()+2000));
      for(let i=1;i<=8;i++){
        await p.keyboard.press('Space');
        if([1,4,8].includes(i)) await shot(i);
        await p.clock.runFor(500);
      }
      console.log(name,await p.textContent('#bpm'));
      await p.click('#reset');await shot(9);
    } else {
      const voice=name==='voice-recorder';
      const images=name==='screen-recorder'?[0,1,4,8].map(i=>data('_work/tap-tempo-'+i+'.png')):[];
      await p.evaluate(async ({images,wav})=>{
        const track=async ()=>{
          const ctx=new AudioContext(),dest=ctx.createMediaStreamDestination();
          await ctx.resume();
          const player=ctx.createBufferSource();
          player.buffer=await ctx.decodeAudioData(Uint8Array.from(atob(wav),c=>c.charCodeAt(0)).buffer);
          player.connect(dest);player.start(ctx.currentTime+.2);
          return dest.stream;
        };
        const frames=await Promise.all(images.map(async src=>{
          const im=new Image();im.src='data:image/png;base64,'+src;await im.decode();return im;
        }));
        const camera=()=>{
          const canvas=document.createElement('canvas');canvas.width=1280;canvas.height=720;
          const c=canvas.getContext('2d'),start=performance.now();
          setInterval(()=>{
            const t=(performance.now()-start)/1000;
            c.fillStyle='#0b101e';c.fillRect(0,0,1280,720);
            if(frames.length){
              const im=frames[Math.min(3,Math.floor(t/.8))];
              const w=Math.min(1240,680*im.width/im.height),h=w*im.height/im.width;
              c.drawImage(im,(1280-w)/2,(720-h)/2,w,h);
            } else {
              c.save();c.translate(640,360);c.rotate(t);
              for(let i=0;i<12;i++){
                c.rotate(Math.PI/6);c.fillStyle='hsl('+(185+13*i)+' 90% 65%)';
                c.beginPath();c.ellipse(166,0,125,34,0,0,Math.PI*2);c.fill();
              }
              c.restore();
            }
          },33);
          return canvas.captureStream(30);
        };
        Object.defineProperties(navigator.mediaDevices,{
          getDisplayMedia:{value:async()=>camera()},
          getUserMedia:{value:async args=>args.video?camera():track()}
        });
      },{images,wav:voice?data('_work/voice-recorder-1.wav'):''});
      if(voice)await p.selectOption('#format','wav');
      if(name==='webcam-recorder'){await p.click('#on');await p.waitForTimeout(500)}
      await shot(0);
      await p.click('#run');
      await p.waitForTimeout(1250);await shot(1);
      await p.waitForTimeout(2300);await shot(2);
      const dl=p.waitForEvent('download');await p.click('#stop');
      const file=await dl;
      console.log(name,file.suggestedFilename());
      await file.saveAs('_work/'+name+'.result');
      await p.waitForTimeout(450);await shot(3);
    }
    await p.close();
  }
}finally{await browser.close();site.close()}
