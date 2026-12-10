import assert from "node:assert/strict";
import { mkdirSync } from "node:fs";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";

const { chromium } = await import(process.env.KOVA_PLAYWRIGHT ? pathToFileURL(resolve(process.env.KOVA_PLAYWRIGHT)).href : "playwright-core");
const origin = new URL(process.env.KOVA_TEST_ORIGIN || "http://127.0.0.1:3000").origin;
const browser = await chromium.launch({ executablePath: process.env.KOVA_CHROME || undefined });
const output = ".cache/design-review";
mkdirSync(output,{recursive:true});
try {
  const context = await browser.newContext({viewport:{width:390,height:844},reducedMotion:"reduce",permissions:["clipboard-read","clipboard-write"]});
  const page = await context.newPage();
  page.setDefaultTimeout(25000);
  const errors=[];
  context.on("page", tab=>tab.on("pageerror", error=>errors.push(error.message)));
  page.on("pageerror", error=>errors.push(error.message));
  const heading = name=>page.getByRole("heading",{name,exact:true,level:1});
  const button = name=>page.getByRole("button",{name,exact:true});
  const noOverflow = async(tab=page)=>assert(await tab.evaluate(()=>document.documentElement.scrollWidth <= innerWidth),new URL(tab.url()).pathname);
  const goto = async path=>assert.equal((await page.goto(origin+path,{waitUntil:"load",timeout:120000})).status(),200,path);
  const arrived = path=>page.waitForURL(url=>url.pathname===path,{waitUntil:"commit",timeout:120000});
  await goto("/");
  assert.equal(await page.locator(".k-theatre a").count(),1);
  const fees=page.locator("#fees");
  await fees.getByLabel("Example bill").selectOption("30000");
  assert.deepEqual(await fees.locator(".kd-settlement strong").allTextContents(),["₦30,000","₦150","₦29,850"]);
  await fees.getByRole("button",{name:"Send by link"}).click();
  assert.deepEqual(await fees.locator(".kd-settlement strong").allTextContents(),["₦30,000","₦0","₦30,000"]);
  await page.locator(".k-theatre").getByRole("link",{name:"Open app",exact:true}).click(); await arrived("/app");
  await heading("Payment desk.").waitFor(); const pending=(await page.locator(".wk-mode").innerText())==="Awaiting deployment";
  if(pending) {
    const timeout=120000;
    const health=await context.request.get(origin+"/api/health",{timeout}); assert.equal(health.status(),503); assert.equal((await health.json()).reason,"contracts_not_configured");
    for(const path of ["/api/quote","/api/relay/pay","/api/linkdrops/prepare"]) assert.equal((await context.request.post(origin+path,{data:{},timeout})).status(),503,path);
    assert.equal((await context.request.get(origin+"/api/receipt?orderId=0x"+"00".repeat(32),{timeout})).status(),503);
  }
  assert(!/lagoscoffee|example receipt/i.test(await page.locator("main").innerText()));
  assert.equal(await page.locator("main input").count(),0);
  assert.match(await page.title(),/Kova/); assert(!(await page.title()).includes("Kova Pay"));
  assert.match(await page.locator('link[rel~="icon"]').first().getAttribute("href"),/kova-mark\.svg/);
  await page.evaluate(()=>document.fonts.ready); await page.screenshot({path:`${output}/kova-home-mobile.png`});
  await page.getByRole("link",{name:"New checkout",exact:true}).click(); await arrived("/app/checkout");
  if(pending) assert(await button("Review checkout").isDisabled());
  await button("₦15,000").click();
  await page.getByRole("button",{name:/receiving merchant/i}).click();
  const dialog=page.getByRole("dialog"); await dialog.waitFor();
  const merchant=process.env.KOVA_TEST_MERCHANT || "kova_test";
  await dialog.getByLabel("Merchant handle").fill(merchant); await button("Use merchant").click(); await dialog.waitFor({state:"hidden"});
  if(pending) { assert(await button("Review checkout").isDisabled()); assert.equal(await page.locator(".wk-qr").count(),0); }
  else if(process.env.KOVA_TEST_MERCHANT) {
    await button("Review checkout").click(); await heading("Review checkout").waitFor(); await button("Show checkout QR").click(); await page.getByRole("img",{name:"Scan to open this checkout"}).waitFor();
    await button("Copy link").click(); await button("Copied").waitFor(); const checkout=await page.evaluate(()=>navigator.clipboard.readText()); assert.match(new URL(checkout).pathname,/^\/pay\/0x[\da-f]{64}$/i);
    const customerPromise=context.waitForEvent("page"); await page.getByRole("link",{name:"Open checkout"}).click(); const customer=await customerPromise; await customer.getByText(`@${merchant}`,{exact:true}).waitFor(); await noOverflow(customer); await customer.close();
  }
  await goto("/app/drops"); await button("$20").click(); await page.getByRole("button",{name:/time for the recipient/i}).click();
  await button("7 days").click(); await dialog.waitFor({state:"hidden"});
  if(pending) assert(await button("Review transfer").isDisabled());
  else { await button("Review transfer").click(); await heading("Review transfer").waitFor(); await page.goBack(); await heading("Send by link").waitFor(); }
  await button("Check an existing link").click(); await dialog.getByRole("textbox").fill(origin+"/claim/preview#amount=20000000&ttl=900"); await button("Check status").click(); await dialog.getByRole("alert").waitFor(); await button("Close").click();
  for(const path of ["/pay/preview#handle=shop&ngn=15000","/claim/preview#amount=20000000&ttl=900","/receipt/preview"]) { await goto(path); await page.locator("main").getByText(/preview link/i).waitFor(); assert.equal(await page.locator(".wk-bill-amount").count(),0); }
  await goto("/app"); await button("More").click(); await dialog.getByRole("link",{name:"Receipts"}).click(); await arrived("/app/receipts"); await heading("Receipts").waitFor();
  assert.equal(await page.getByRole("textbox").count(),0); const verify=page.getByRole("button",{name:/Verify a saved receipt/}); await verify.click();
  await dialog.getByRole("textbox").fill("not a receipt"); await button("Verify seal").click(); await dialog.getByRole("alert").waitFor(); await page.keyboard.press("Escape"); await dialog.waitFor({state:"hidden"}); assert(await verify.evaluate(el=>el===document.activeElement));
  await page.getByRole("button",{name:/Find a receipt/}).click(); await page.goBack(); await dialog.waitFor({state:"hidden"});
  for(const panel of ["find","register"]) {
    await goto(`/app/merchants?panel=${panel}`); await dialog.waitFor();
    if(pending) { await dialog.getByText(/isn’t connected to the Aevum merchant registry/).waitFor(); assert.equal(await dialog.locator("form").count(),0); }
    await button("Close").click(); await dialog.waitFor({state:"hidden"});
  }
  await goto("/app?merchant=acme_shop"); await heading("New checkout").waitFor(); await page.getByRole("button",{name:/@acme_shop/}).waitFor();
  const paths=["/app","/app/checkout","/app/drops","/app/activity","/app/merchants","/app/receipts","/receipt/preview","/claim/preview#amount=20000000&ttl=900","/pay/preview#handle=shop&ngn=15000","/"];
  for(const width of [320,768,1280]) {
    await page.setViewportSize({width,height:850});
    for(const path of paths) { await goto(path); await page.locator("h1").waitFor(); await page.evaluate(()=>document.fonts.ready); await noOverflow(); assert(!/\bworkspace\b|\bKova Pay\b|\bLink drops?\b/i.test(await page.locator("body").innerText()),path); }
  }
  await page.emulateMedia({reducedMotion:"no-preference"}); await goto("/app"); await page.screenshot({path:`${output}/kova-home-desktop.png`,animations:"disabled"});
  assert.deepEqual(errors,[]);
  console.log(`PASS: ${pending ? "undeployed payments blocked" : "configured payment screens"}, legacy preview links rejected, merchant selection, receipt tools, keyboard and responsive navigation. No wallet transactions submitted.`);
} finally { await browser.close(); }
