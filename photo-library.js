/* Curated taxon photographs: no images embedded until provenance and rights are verified.
   Public catalogue images are handled separately by the catalogue viewer. */
(function(root){
 'use strict';
 const records=Object.freeze([]);
 function find(taxon){return records.find(r=>r.taxon===taxon)||null;}
 root.VSPhotoLibrary=Object.freeze({records,find});
 if(typeof module==='object')module.exports=root.VSPhotoLibrary;
})(typeof globalThis!=='undefined'?globalThis:this);
