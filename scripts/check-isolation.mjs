// Explicit synthetic pilot only. Never change ACLs or read record bodies.
import {chromium} from "@playwright/test";
import {strict as assert} from "node:assert";
import {isolationVerdict} from "../src/webparts/board/isolation.ts";
const [, , allowedAddress, restrictedAddress]=process.argv;
if(!allowedAddress||!restrictedAddress)throw Error("Usage: npm run isolation -- https://TENANT.sharepoint.com/sites/ALLOWED/SitePages/Board.aspx https://TENANT.sharepoint.com/sites/RESTRICTED/SitePages/Board.aspx");
function site(address){
 const url=new URL(address);
 assert(url.protocol==="https:"&&url.hostname.endsWith(".sharepoint.com")&&!url.username&&!url.password&&!url.search&&!url.hash&&/\/SitePages\/[^/]+\.aspx$/i.test(url.pathname),"Use clean HTTPS SharePoint Online board URLs");
 return {page:url.href,web:url.origin+url.pathname.replace(/\/SitePages\/[^/]+$/i,""),origin:url.origin};
}
const allowed=site(allowedAddress),restricted=site(restrictedAddress);
assert.equal(allowed.origin,restricted.origin,"Both pilot sites must be on the same tenant origin");
assert.notEqual(allowed.web,restricted.web,"Separate SharePoint sites required");
const browser=await chromium.launch({headless:false,executablePath:process.env.CHROMIUM_PATH});
try{
 const page=await browser.newPage();
 console.log("Sign in as the TEST member or owner who is allowed in the first synthetic site but must be denied in the second.");
 await page.goto(allowed.page,{waitUntil:"domcontentloaded"});
 await page.locator("[data-spfxbb] h2").first().waitFor({timeout:180000});
 assert.equal(new URL(page.url()).origin,allowed.origin);
 const observed=await page.evaluate(async({allowed,restricted})=>{
  const headers={Accept:"application/json;odata=nometadata"};
  const me=await fetch(allowed+"/_api/web/currentuser?$select=Id",{headers,redirect:"error"});
  const identity=me.ok?await me.json():undefined;
  const listnames=["BBForums","BBTopics","BBPosts","BBReactions","BBControls","BBReports","BBFiles"];
  const results=[];
  for(const name of listnames){
   const path="/_api/web/lists/getbytitle('"+name+"')/items?$select=Id&$top=1";
   const a=await fetch(allowed+path,{headers,redirect:"error"});
   const b=await fetch(restricted+path,{headers,redirect:"error"});
   results.push({name,allowed:a.status,restricted:b.status});
  }
  return {authenticated:me.ok&&Number.isInteger(identity?.Id)&&identity.Id>0,results};
 },{allowed:allowed.web,restricted:restricted.web});
 const verdict=isolationVerdict(observed.authenticated,observed.results);
 console.log(JSON.stringify(verdict,null,2));
 assert(verdict.ok,"Isolation not demonstrated. Fix pilot access before deployment.");
 console.log("PASS: authenticated test account could read allowed lists and was denied access to restricted lists. Repeat with the opposite account, and test files and writes separately.");
}finally{await browser.close();}
