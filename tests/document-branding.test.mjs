import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const source=file=>readFileSync(file,'utf8');
const promotional=/star[ _-]?water/i;

test('ASADA document generators do not inject the platform brand',()=>{
 for(const file of [
  'minutas','abonados-export','contabilidad','aforos-export','anc-export','availability-export',
  'diagnostic-pdf','plans-export','finance-word','labor-pdf','operation-excel','warehouse-excel'
 ])assert.doesNotMatch(source('private/'+file+'.js'),promotional,file);
 assert.doesNotMatch(source('private/billing-registry.js'),promotional);
 assert.match(source('public/app.js'),/a\.download='Diagnostico_ASADA\.txt'/);
});

test('service contract has neutral document branding, but retains its contractual parties',()=>{
 const script=source('private/contract-pdf.js');
 const render=script.slice(script.indexOf('export function buildContractPDF'));
 assert.doesNotMatch(render,promotional);
 assert.match(render,/author:data\.c\.legalName/);
 assert.match(script,/Comparecen STAR WATER/);
});
