/* Only curated local files; no remote requests or inferred identification. */
(function(root){
 const records=Object.freeze([]); // No authenticated, licensed photos acquired yet.
 function find(taxon){return records.find(r=>r.taxon===taxon)||null;}
 root.VSPhotoLibrary=Object.freeze({records,find});
 if(typeof module==='object')module.exports=root.VSPhotoLibrary;
})(typeof globalThis!=='undefined'?globalThis:this);
