const base=(process.env.SMOKE_BASE_URL||"http://localhost:3000").replace(/\/$/,"");
const cases=[
 ["/",200],["/robots.txt",200],["/sitemap.xml",200],["/api/properties/map?north=17.7&south=17.1&east=78.8&west=78.1",200],
 ["/api/admin/stats",401],["/api/admin/users",401],["/api/business-analytics",401],["/api/auth/google-login?email=invalid@example.invalid",405]
];
let failures=0;
for(const [path,status] of cases){
 try{const r=await fetch(base+path,{redirect:"manual",signal:AbortSignal.timeout(15000)});console.log(`${r.status===status?"PASS":"FAIL"} ${path} ${r.status} expected ${status}`);if(r.status!==status)failures++;}
 catch(e){console.log(`FAIL ${path}: ${e.message}`);failures++;}
}
process.exitCode=failures?1:0;
