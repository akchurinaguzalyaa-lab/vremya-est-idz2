import { rm, mkdir, copyFile } from 'node:fs/promises';
const root=new URL('../',import.meta.url), dist=new URL('dist/',root);
await rm(dist,{recursive:true,force:true});await mkdir(new URL('assets/',dist),{recursive:true});
for(const path of ['index.html','styles.css','app.js','model.js','assets/bootstrap.min.css'])await copyFile(new URL(path,root),new URL(path,dist));
console.log('Build ready: dist/ (only public site files)');
