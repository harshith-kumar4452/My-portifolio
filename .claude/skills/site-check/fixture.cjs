const http = require("node:http"), assert = require("node:assert/strict");
let sent = 0;
const server = http.createServer((req,res)=>{
  if(req.method!=="GET" || req.url==="/send") sent++;
  if(req.url==="/large.png"){res.setHeader("Content-Type","image/png");return res.end(Buffer.alloc(600000));}
  if(req.url==="/broken"||req.url==="/favicon.ico")res.statusCode=404;
  res.setHeader("Content-Type","text/html");
  res.end(`<header><span class="logo">Brand</span><button aria-label="Menu" disabled>Menu</button></header>
    <a href="#ok">Jump</a><nav id="ok"><a href="#">Unused</a></nav><main><div style="width:2000px">Lorem ipsum</div>
    <img src="/large.png"><button></button><form novalidate action="/send" method="post"><input></form>
    <p>+1 555 111 2233</p><p>hello@example.com</p></main>
    <footer>© 1995 <a href="/broken">Broken</a></footer>
    <script>document.querySelector("form").submit()</script>`);
});
server.listen(0,"127.0.0.1",async()=>{
  try{
    const result=await require("./check.cjs")("http://127.0.0.1:"+server.address().port,"test-results-fixture");
    assert.equal(sent,0);
    assert(!result.rows.some(row=>row.issues.some(issue=>issue.endsWith("#ok"))));
    assert.equal(result.rows.length,7);
    assert.equal(Object.keys(result.rows[0].points).length,20);
    for(const [point,v] of Object.entries(result.rows[0].points))assert.equal(v,"fail",point);
    console.log("20 intentional failures found. No submissions.");
  }finally{server.close();}
});
