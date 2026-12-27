import { build } from 'esbuild';
import { rm } from 'node:fs/promises';
const names=['index','math','core','decoders','performance','runtime','world','geometry','materials','modeling','textures','lighting','postprocessing','physics','physxom','compute','loaders','audio','animation','xr','react','react-fiber','controls','kernel','rendering','renderer','gui3d','tooling','xr-runtime'];
const entryPoints=Object.fromEntries(names.map(name=>[name,`esm/${name}.js`]));
await rm('dist/optimized',{recursive:true,force:true});
await build({entryPoints:['esm/fast.js'],outfile:'dist/faoxom.fast.min.js',bundle:true,format:'esm',platform:'neutral',target:'es2020',minify:true,external:['node:*'],logLevel:'info'});
await build({entryPoints,outdir:'dist/optimized',bundle:true,splitting:true,format:'esm',platform:'neutral',target:'es2020',minify:true,entryNames:'[name]',chunkNames:'chunks/[name]-[hash]',external:['node:*','react','react/*'],logLevel:'info'});
