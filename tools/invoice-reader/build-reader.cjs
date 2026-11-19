const fs = require('fs');
const path = require('path');
const esbuild = require('esbuild');
const output = path.resolve(__dirname,'../../assets/invoice');
const version = require('pdfjs-dist/package.json').version;
const builds = [
 ['pdf-core', 'AuxInvoicePdf', "export {getDocument, GlobalWorkerOptions} from 'pdfjs-dist/legacy/build/pdf.mjs';"],
 ['pdf-worker', 'pdfjsWorker', "export {WorkerMessageHandler} from 'pdfjs-dist/legacy/build/pdf.worker.mjs';"]
];
for (const [file, globalName, contents] of builds) {
 esbuild.buildSync({stdin:{contents,resolveDir:__dirname},bundle:true,platform:'browser',format:'iife',target:['chrome100','safari16'],minify:true,globalName,legalComments:'eof',external:['node:*','fs','module','url','@napi-rs/canvas'],define:{'import.meta.url':'""'},outfile:path.join(output,file+'.js'),banner:{js:'/*! Mozilla PDF.js '+version+' · Apache-2.0 · bundled for local text extraction */'}});
}
fs.copyFileSync(require.resolve('pdfjs-dist/LICENSE'),path.join(output,'PDFJS-LICENSE.txt'));
