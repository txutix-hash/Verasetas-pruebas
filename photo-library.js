/* Trusted, manually inspected starting image only.
   Other taxa are resolved at runtime using Wikimedia Commons file metadata;
   no unverified filename, author, or license is invented. */
(function(root){
 'use strict';
 const records=Object.freeze([Object.freeze({
  taxon:'Amanita muscaria',
  file:'https://commons.wikimedia.org/wiki/Special:FilePath/Amanita-muscaria.jpg?width=480',
  author:'MartinThoma',license:'CC0 1.0',
  source:'https://commons.wikimedia.org/wiki/File:Amanita-muscaria.jpg'
 })]);
 function find(taxon){return records.find(r=>r.taxon===taxon)||null;}
 root.VSPhotoLibrary=Object.freeze({records,find});
 if(typeof module==='object')module.exports=root.VSPhotoLibrary;
})(typeof globalThis!=='undefined'?globalThis:this);
