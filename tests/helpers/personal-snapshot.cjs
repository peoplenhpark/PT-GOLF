// Compare all personal stores while allowing only the newly authorized seen flags to change.
module.exports=p=>p.evaluate(()=>{
 const result={...localStorage};delete result.ptgolf_library_view_v1;const key='ptgolf_learning_v1';
 try{if(result[key]){const learning=JSON.parse(result[key]);for(const [id,note]of Object.entries(learning.videoNotes||{})){delete note.seen;if(!Object.keys(note).length)delete learning.videoNotes[id];}if(Object.keys(learning).every(k=>['lessons','questions','focus','videoNotes'].includes(k))&&['lessons','questions','focus'].every(k=>!learning[k]?.length)&&!Object.keys(learning.videoNotes||{}).length)delete result[key];else result[key]=learning;}}catch{}
 return result;
});
