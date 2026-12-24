import {readFileSync,readdirSync,existsSync} from "node:fs";
import {createHash} from "node:crypto";
import {execFileSync} from "node:child_process";
import {fileURLToPath} from "node:url";
process.chdir(fileURLToPath(new URL("../",import.meta.url)));
const manifest=JSON.parse(readFileSync(new URL("./session-files.json",import.meta.url),"utf8"));
let tracked;
try {
  tracked=new Set(execFileSync("git",["ls-files","--","src","scripts","tests"],{encoding:"utf8",stdio:["ignore","pipe","ignore"]}).split("\n"));
} catch {console.log("Git tracking unavailable. Checking files on disk only.");}
const warn=message=>{console.error(message);process.exitCode=1;};
for(const [file,hash] of Object.entries(manifest)){
  const dir=file.slice(0,file.lastIndexOf("/"));
  if(!existsSync(dir)||!readdirSync(dir).includes(file.split("/").at(-1))){
    warn("Missing file or wrong case: "+file);continue;
  }
  const text=readFileSync(file,"utf8").replaceAll("\r\n","\n");
  if(createHash("sha256").update(text).digest("hex")!==hash)warn("Different from patch, review changes: "+file);
  if(tracked&&!tracked.has(file))warn("Not tracked by Git: "+file);
}
if(existsSync("app"))warn("Found top-level app/. Check if it takes precedence over src/app/.");
for(const [dir,stem] of [["src/app","layout"],["src/app","Providers"],["src/app/saved-searches","page"],["src/hooks","useAuth"],["src/components","AuthProvider"],["src/store","context"]]){
  if(!existsSync(dir))continue;
  const matches=readdirSync(dir).filter(f=>f.split(".")[0].toLowerCase()===stem.toLowerCase() && /\.[jt]sx?$/.test(f));
  if(matches.length>1)warn("Conflicting files in "+dir+": "+matches.join(", "));
}
if(!process.exitCode)console.log("NestMe session files match the patch.");
