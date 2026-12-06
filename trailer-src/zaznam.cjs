const {chromium}=require('playwright');const {spawn}=require('child_process');
const [W,H]=process.argv[2].split('x').map(Number), out=process.argv[3], FPS=30, DUR=24;
(async()=>{
const ff=spawn('ffmpeg',['-y','-loglevel','error','-f','image2pipe','-framerate',String(FPS),'-c:v','mjpeg','-i','-','-c:v','libx264','-preset','medium','-crf','19','-pix_fmt','yuv420p','-movflags','+faststart',out],{stdio:['pipe','inherit','inherit']});
const b=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
const p=await b.newPage({viewport:{width:W,height:H},deviceScaleFactor:1});
await p.goto('http://localhost:8123/');
await p.addStyleTag({content:'body>*:not(#cap){display:none!important} #cap{position:fixed;inset:0;z-index:9}#cap .trailer{position:absolute;inset:0;width:100%;height:100%;aspect-ratio:auto;border-radius:0;max-width:none}'});
await p.evaluate(async()=>{const d=document.createElement('div');d.id='cap';const h=document.createElement('div');h.className='trailer';d.append(h);document.body.append(d);
 const m=await import('/assets/js/trailer.js');window.T=m.createTrailer(h,{pixelRatio:1,preserve:true,endCard:true});await window.T.ready;});
const n=FPS*DUR;
for(let i=0;i<n;i++){
  await p.evaluate(t=>window.T.render(t),i/FPS);
  const buf=await p.screenshot({type:'jpeg',quality:92});
  if(!ff.stdin.write(buf)) await new Promise(r=>ff.stdin.once('drain',r));
}
ff.stdin.end(); await new Promise(r=>ff.on('close',r)); await b.close();console.log('done',out);
})();
