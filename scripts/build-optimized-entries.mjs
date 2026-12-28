import { build } from 'esbuild';
import { rm } from 'node:fs/promises';
const names=['math','core','decoders','performance','runtime','world','geometry','materials','modeling','textures','lighting','postprocessing','physics','physxom','compute','loaders','audio','animation','xr','react','react-fiber','controls','kernel','rendering','renderer','gui3d','tooling','xr-runtime'];
const canonicalEntries=new Set(['math','core','geometry','materials','textures','lighting']);
const entryPoints=Object.fromEntries(names.map(name=>[name,`esm/${canonicalEntries.has(name)?'package-'+name:name}.js`]));
const external=['node:*','react','react/*','faoxomjs-renderer','faoxomjs-renderer/*'];
await rm('dist/optimized',{recursive:true,force:true});
await build({entryPoints:['esm/fast.js'],outfile:'dist/faoxom.fast.min.js',bundle:true,format:'esm',platform:'neutral',target:'es2020',minify:true,external:['node:*'],logLevel:'info'});
// Keep the engine root monolithic to avoid evaluating dozens of chunk-loader modules
// during cold startup. Renderer remains external so both packages share constructors.
await build({entryPoints:['esm/package-index.js'],outfile:'dist/optimized/index.js',bundle:true,format:'esm',platform:'neutral',target:'es2020',minify:true,external,logLevel:'info'});
await build({entryPoints,outdir:'dist/optimized',bundle:true,splitting:true,format:'esm',platform:'neutral',target:'es2020',minify:true,entryNames:'[name]',chunkNames:'chunks/[name]-[hash]',external,logLevel:'info'});
