/* VeraSetas curated external photo registry, updated 2026-12-06.
   Wikimedia Commons file pages inspected for stated Creative Commons licenses.
   Remote images are not guaranteed online; thumbnails are limited to 480px.
   Photographs are illustrative, not identification for consumption.
   Respect individual image license and full attribution on each source page.
*/
(function(root){
 'use strict';
 const entries=[["Amanita muscaria","Amanita-muscaria.jpg","CC0 1.0","MartinThoma"],["Clitopilus prunulus","Clitopilus prunulus D.jpg","CC0 1.0","Ver ficha original"],["Chalciporus piperatus","Chalciporus piperatus.jpeg","CC BY-SA 2.5","Ver ficha original"],["Amanita rubescens","Amanita rubescens.JPG","CC BY-SA 3.0","Archenzo"],["Russula mustelina","2005-08-08 Russula mustelina Fr 72671.jpg","CC BY-SA 3.0","Ver ficha original"],["Suillus luteus","Suillus luteus 1.jpg","CC BY-SA 4.0","Dmitry Brant"],["Suillus granulatus","Suillus granulatus 38200.jpg","CC BY-SA 3.0","Ver ficha original"],["Laccaria laccata","Laccaria laccata JPG1.jpg","CC BY-SA 3.0","Ver ficha original"],["Boletus edulis","Boletus edulis.jpg","CC BY-SA 1.0","Barbara Wrzesińska"],["Boletus aereus","Boletus Aereus.jpg","CC BY-SA 4.0","Ver ficha original"],["Boletus pinophilus","Boletus pinophilus bi.jpg","CC BY-SA 4.0","Ver ficha original"],["Boletus reticulatus","Boletus reticulatus (2).JPG","CC BY-SA 3.0","Ver ficha original"],["Lactarius deliciosus","Lactarius deliciosus.jpg","CC BY-SA 3.0","Ver ficha original"],["Cantharellus cibarius","Cantharellus cibarius.JPG","CC BY-SA 2.5","Andreas Rother"],["Macrolepiota procera","Macrolepiota-procera.jpg","CC BY-SA 4.0","Ver ficha original"],["Amanita caesarea","Amanita caesarea.JPG","CC BY-SA 3.0","Archenzo"],["Cyclocybe aegerita","AgrocybeAegerita.JPG","CC BY-SA 3.0","Archenzo"],["Craterellus cornucopioides","Craterellus cornucopioides.jpeg","CC BY-SA 3.0","Kristian Peters"],["Terfezia arenaria","2002-03-13 Terfezia arenaria 18607.jpg","CC BY-SA 3.0","Ver ficha original"]];
 const records=Object.freeze(entries.map(([taxon,filename,license,author])=>{
   const base='https://commons.wikimedia.org/wiki/';
   const encoded=encodeURIComponent(filename).replace(/%2F/g,'/');
   const source=base+'File:'+encoded;
   return Object.freeze({taxon,file:base+'Special:FilePath/'+encoded+'?width=480',source,author,license});
 }));
 function find(taxon){return records.find(r=>r.taxon===taxon)||null;}
 root.VSPhotoLibrary=Object.freeze({records,find});
 if(typeof module==='object')module.exports=root.VSPhotoLibrary;
})(typeof globalThis!=='undefined'?globalThis:this);
