import { parseUnits } from "viem";
import { execFile } from "node:child_process";
import { join } from "node:path";
import { promisify } from "node:util";

const endpoint = "https://open.er-api.com/v6/latest/USD";
const day = 86_400_000;
type Rate = { rate: string; observedAt: string };
let cached: { value: Rate; until: number } | undefined;
let pending: Promise<Rate> | undefined;

async function publishedFeed() {
  let response: Response;
  try { response=await fetch(endpoint,{cache:"no-store",signal:AbortSignal.timeout(8000)}); }
  catch (error) {
    if (process.platform!=="win32" || !process.env.SystemRoot) throw error;
    const executable=join(process.env.SystemRoot,"System32","curl.exe");
    const {stdout}=await promisify(execFile)(executable,["-q","--fail","--silent","--show-error","--proto","=https","--max-time","12",endpoint],{windowsHide:true,encoding:"utf8",timeout:14000,maxBuffer:128*1024});
    return JSON.parse(stdout);
  }
  if (!response.ok) throw new Error("Rate feed unavailable");
  return response.json();
}

async function fetchRate(): Promise<Rate> {
  const data = await publishedFeed(), now = Date.now();
  const observed = data.time_last_update_unix * 1000, rate = data.rates?.NGN;
  if (data.result !== "success" || data.base_code !== "USD" || !Number.isSafeInteger(observed) || observed > now+300_000 || now-observed >= 2*day || typeof rate !== "number" || !Number.isFinite(rate) || rate <= 0 || rate > 1_000_000 || Number(rate.toFixed(8)) === 0) throw new Error("Rate feed returned an invalid or stale USD/NGN rate");
  const value = {rate:String(Number(rate.toFixed(8))), observedAt:new Date(observed).toISOString()};
  cached = {value,until:Math.min(now+3_600_000,observed+2*day)};
  return value;
}

export function usdNgnRate(): Promise<Rate> {
  if (cached && cached.until > Date.now()) return Promise.resolve(cached.value);
  pending ??= fetchRate().finally(()=>{pending=undefined;});
  return pending;
}

export function quoteUnits(naira: string, rate: string) {
  const denominator = parseUnits(rate,8);
  return (parseUnits(naira,6)*100_000_000n+denominator/2n)/denominator;
}
