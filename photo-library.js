/* Manually reviewed free-license photo references for indicator (chivata) species.
   No automatic taxon identification or inference from a photo.
   Wikimedia image access still requires a network connection. */
(function(root){
 'use strict';
 const records=Object.freeze([
  Object.freeze({
   taxon:'Amanita muscaria',
   file:'https://commons.wikimedia.org/wiki/Special:FilePath/Amanita-muscaria.jpg?width=640',
   author:'MartinThoma',
   license:'CC0 1.0',
   source:'https://commons.wikimedia.org/wiki/File:Amanita-muscaria.jpg'
  })
 ]);
 function find(taxon){return records.find(r=>r.taxon===taxon)||null;}
 root.VSPhotoLibrary=Object.freeze({records,find});
 if(typeof module==='object')module.exports=root.VSPhotoLibrary;
})(typeof globalThis!=='undefined'?globalThis:this);
