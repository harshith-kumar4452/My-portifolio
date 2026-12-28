const { chromium } = require(require.resolve("playwright", { paths: [process.cwd()] }));
const fs = require("node:fs");
const names = ["Horizontal scroll","Links","Mobile menu","Favicon","Title","Description","Footer links","Custom 404","Copyright year","Image weight","Buttons","Form success","Form error","Placeholder copy","Navigation","Phone overflow","Logo link","Telephone","Email","Phone fit"];
const widths = [320,360,390,430,768,1024,1440];
const skip = /logout|sign[-_]?out|unsubscribe|delete|remove|confirm|activate|\/api\/|\/auth\/|\/admin|\/checkout|\/cart|\/send\b|submit/i;
const budget = 1024 * Number(process.env.IMAGE_KB || 500);

async function check(url, out = "site-report", ...extra) {
  const root = new URL(url);
  if (!/^https?:$/.test(root.protocol) || root.username || root.password) throw Error("Use a public HTTP(S) URL");
  fs.mkdirSync(out, {recursive:true});
  const browser = await chromium.launch({channel:"chrome"});
  try {
    const ctx = await browser.newContext({reducedMotion:"reduce",serviceWorkers:"block",acceptDownloads:false});
    await ctx.route("**/*", route => {
      const r = route.request(), u = new URL(r.url());
      return !["GET","HEAD"].includes(r.method()) || skip.test(u.pathname+u.search) ||
        (r.isNavigationRequest() && u.origin !== root.origin) ? route.abort() : route.continue();
    });
    await ctx.addInitScript(() => {
      addEventListener("submit", e => { e.preventDefault(); e.stopImmediatePropagation(); },true);
      HTMLFormElement.prototype.submit = () => {};
    });
    const pending = new Set(), skipped = new Set(), rows = [], cache = new Map();
    function enqueue(href) {
      const u = new URL(href, root);
      u.hash = "";
      if (u.origin !== root.origin || skip.test(u.pathname+u.search)) return skipped.add(href);
      pending.add(u.href);
    }
    [url,...extra].forEach(enqueue);
    async function read(href) {
      if (!cache.has(href)) cache.set(href,(async () => {
        const r = await ctx.request.get(href,{timeout:10000,maxRedirects:0});
        const info = { status:r.status(),type:r.headers()["content-type"]||"",size:(await r.body()).length };
        await r.dispose();
        return info;
      })().catch(()=>({status:0,type:"",size:0})));
      return cache.get(href);
    }
    const missing = new URL("/site-check-missing-"+Date.now(),root).href;
    const error = await read(missing);
    let index = 0;
    for (const address of pending) {
      if (index >= Number(process.env.PAGE_LIMIT||100)) { skipped.add(address); continue; }
      index++;
      const page = await ctx.newPage();
      for (const width of widths) {
        const photo = index+"-"+width+".jpg";
        await page.setViewportSize({width,height:width===768?432:900});
        const response = await page.goto(address,{waitUntil:"domcontentloaded",timeout:30000}).catch(()=>null);
        const row = {address,width,status:response?.status()||0,photo,points:{},issues:[],images:{}};
        rows.push(row);
        const put = (i,v) => row.points[names[i-1]] = typeof v==="boolean" ? v?"pass":"fail" : v;
        names.forEach((_,i)=>put(i+1,"manual"));
        if (!response) { put(2,false);row.photo=null;continue; }
        await page.evaluate(()=>document.fonts.ready);
        await page.waitForTimeout(180);
        const d = await page.evaluate(() => {
          const all = s => [...document.querySelectorAll(s)], one = s => document.querySelector(s);
          const visible = e => e.getClientRects().length && getComputedStyle(e).visibility!=="hidden";
          const copy = document.body.innerText, nav = all("nav"), forms = all("form");
          const bad = e => !e.getAttribute("href") || /^(#$|javascript:)/i.test(e.getAttribute("href"));
          const links = all("a[href]").map(a=>({href:a.href,footer:!!a.closest("footer"),bad:bad(a),
            anchor:a.pathname===location.pathname && a.search===location.search && a.hash && !document.getElementById(a.hash.slice(1))}));
          const contact = (re,scheme) => {
            const matches = copy.match(re)||[];
            return !matches.length?"N/A":matches.every(m=>all("a[href^='"+scheme+":']").some(a=>a.innerText.includes(m)));
          };
          const logo = one(".brand,.logo,[data-logo],header img[alt*=logo i]");
          const over = all("main *,header *,footer *").filter(e=>{
            if(!visible(e) || e.closest("[aria-hidden=true],[inert],svg")) return false;
            const r=e.getBoundingClientRect();
            if(r.width<3 || r.right<=0 || r.left>=innerWidth || (r.left>=-1 && r.right<=innerWidth+1))return false;
            for(let p=e.parentElement;p&&p!==document.body;p=p.parentElement)
              if(getComputedStyle(p).overflowX!=="visible")return false;
            return true;
          }).slice(0,5).map(e=>e.outerHTML.slice(0,100));
          const menu = one("button[aria-label*=menu i],header button[aria-expanded],summary,.menu-toggle");
          const buttons = all("button").filter(visible);
          const feedback = s => !forms.length?"N/A":one(s)?"manual":forms.some(f=>f.hasAttribute("novalidate")&&!f.querySelector("button,input[type=submit]"))?"fail":"manual";
          return {links,over,icon:one("link[rel~=icon]")?.href, images:[...new Set(all("img").map(i=>i.currentSrc||i.src).filter(Boolean))],
            values:{
              1:document.documentElement.scrollWidth<=innerWidth+1,
              3:innerWidth>768||(!nav.length&&!menu)?"N/A":menu?.hasAttribute("disabled")?false:menu&&visible(menu)?"manual":nav.some(visible)?"manual":false,
              5:!!document.title.trim(),6:!!one("meta[name=description]")?.content.trim(),
              9:/©|copyright/i.test(copy)?new RegExp("(©|copyright).{0,30}"+new Date().getFullYear(),"i").test(copy):"N/A",
              11:!buttons.length?"N/A":buttons.some(b=>!b.innerText.trim()&&!b.getAttribute("aria-label")&&!b.title&&!b.hasAttribute("aria-labelledby"))?false:"manual",
              12:feedback("[role=status],.success"),13:feedback("[role=alert],.error"),
              14:!/\blorem ipsum|your name here|insert text here|\bTODO\b|coming soon/i.test(copy),
              15:!nav.length?"N/A":nav.some(n=>!n.querySelector("a,button")||[...n.querySelectorAll("a")].some(bad))?false:"manual",
              16:innerWidth>768?"N/A":!over.length,
              17:logo?!!logo.closest("a[href]")&&!bad(logo.closest("a")):"N/A",
              18:contact(/\+?\d[\d ()-]{8,}\d/g,"tel"),19:contact(/[\w.+-]+@[\w.-]+\.\w+/g,"mailto"),
              20:innerWidth>768?"N/A":!one("meta[name=viewport]")||over.length||document.documentElement.scrollWidth>innerWidth+1?false:"manual"
            }};
        });
        for(const [n,v] of Object.entries(d.values)) put(+n,v);
        row.issues.push(...d.over);
        put(8,error.status===404?"manual":false);
        put(2,response.ok());
        put(7,d.links.some(l=>l.footer)?true:"N/A");
        const downgrade = (n,v) => {if(row.points[names[n-1]]!=="fail")put(n,v)};
        for(const l of d.links) {
          let result = true;
          if(l.bad || (l.anchor && width===1440)) result=false;
          else if(/^https?:/.test(l.href)){
            const u=new URL(l.href); u.hash="";
            if(u.origin!==root.origin||skip.test(u.pathname+u.search)){skipped.add(l.href);result="manual";}
            else {
              const r=await read(u.href);
              if(r.type.includes("text/html")&&r.status===200)enqueue(u.href);
              result=!r.status||r.status>=400?false:r.status>=300||l.anchor?"manual":true;
            }
          }
          if(result!==true){downgrade(2,result);if(l.footer)downgrade(7,result);if(!result)row.issues.push(l.href);}
        }
        const icon=d.icon||new URL("/favicon.ico",root).href;
        put(4,new URL(icon).origin!==root.origin?"manual":(await read(icon)).type.startsWith("image/")&&(await read(icon)).status===200);
        put(10,d.images.length?true:"N/A");
        for(const img of d.images){
          if(new URL(img).origin!==root.origin||skip.test(img)){downgrade(10,"manual");continue;}
          const r=await read(img);
          row.images[img]=r.size;
          if(r.status!==200||r.size>budget||!r.type.startsWith("image/")){put(10,false);row.issues.push(img);}
        }
        await page.screenshot({path:out+"/"+photo,type:"jpeg",quality:72,animations:"disabled"});
      }
      await page.close();
      console.log(address);
    }
    const report={missing,error,budget,skipped:[...skipped],rows};
    fs.writeFileSync(out+"/report.json",JSON.stringify(report,null,2));
    require("./report.cjs")(out);
    return report;
  } finally { await browser.close(); }
}
module.exports=check;
if(require.main===module)check(...process.argv.slice(2));
