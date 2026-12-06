module.exports=async p=>{if(await p.locator('.batch-tools').getAttribute('open')===null)await p.locator('.batch-tools>summary').click();};
