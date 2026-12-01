// Puts the TEAM-A loan back under the 1.25 line with a pledge big enough for a FULL lift,
// so the live press can be filmed again. Keys from .env.team, never printed.
import { createPublicClient, createWalletClient, http, parseAbi, formatUnits, type Address, type Hex } from "viem";
import { privateKeyToAccount } from "viem/accounts";
import { OFFICIAL, QIE_RPC_URL, explorerTx, qieMainnet } from "../../adapters/qie/chain";
const VAULT="0xedf560be4cd840f4cf1b31f980567e9ee9d67873" as Address;
const A="0x85dc8944ED69055938B61a5b6478045Dffca47dF" as Address;
const erc20=parseAbi(["function approve(address,uint256) returns (bool)","function transfer(address,uint256) returns (bool)","function balanceOf(address) view returns (uint256)","function allowance(address,address) view returns (uint256)"]);
const vault=parseAbi(["function pledgeQUSDC(address,uint256)","function previewRescue(address) view returns (uint256,uint256,uint256,uint256,bool)","function health(address) view returns (uint256,uint256)"]);
const qt=parseAbi(["function borrow(uint256) returns (uint256)"]);
const c=createPublicClient({chain:qieMainnet,transport:http(QIE_RPC_URL)});
const acct=(n:string)=>{const k=process.env[n] as Hex|undefined; if(!k||!/^0x[0-9a-fA-F]{64}$/.test(k)) throw new Error(n+" missing"); return privateKeyToAccount(k);};
async function send(a:any,to:Address,abi:any,fn:string,args:readonly unknown[],label:string){
  await c.simulateContract({address:to,abi,functionName:fn,args:args as never,account:a});
  const w=createWalletClient({account:a,chain:qieMainnet,transport:http(QIE_RPC_URL)});
  const h=await w.writeContract({address:to,abi,functionName:fn,args:args as never});
  const r=await c.waitForTransactionReceipt({hash:h});
  console.log(`${label} ${r.status} ${explorerTx(h)}`);
  if(r.status!=="success") throw new Error(label+" reverted");
}
const dep=process.env.DEPLOYER_PRIVATE_KEY?acct("DEPLOYER_PRIVATE_KEY"):null, r2=acct("TEAM_R2_PRIVATE_KEY"), ta=acct("TEAM_A_PRIVATE_KEY");
const depBal=dep?await c.readContract({address:OFFICIAL.QUSDC,abi:erc20,functionName:"balanceOf",args:[dep.address]}):0n; // deployer key optional: skipped when absent
console.log("deployer QUSDC", formatUnits(depBal,6));
if(dep&&depBal>0n) await send(dep,OFFICIAL.QUSDC,erc20,"transfer",[r2.address,depBal],"transfer->backer");
let bal=await c.readContract({address:OFFICIAL.QUSDC,abi:erc20,functionName:"balanceOf",args:[r2.address]});
// the vault enforces a 0.05 minimum on every pledge call, including a top-up (BelowMin 0x10906acb)
if(bal < 55000n){
  const need = 56000n - bal;
  await send(ta,OFFICIAL.QUSDC,erc20,"transfer",[r2.address,need],`top-up backer by ${formatUnits(need,6)}`);
  bal=await c.readContract({address:OFFICIAL.QUSDC,abi:erc20,functionName:"balanceOf",args:[r2.address]});
}
console.log("backer QUSDC now", formatUnits(bal,6));
const allow=await c.readContract({address:OFFICIAL.QUSDC,abi:erc20,functionName:"allowance",args:[r2.address,VAULT]});
if(allow<bal) await send(r2,OFFICIAL.QUSDC,erc20,"approve",[VAULT,bal],"approve");
await send(r2,VAULT,vault,"pledgeQUSDC",[A,bal],"top-up pledge");
await send(ta,OFFICIAL.qQUSDC,qt,"borrow",[37900n],"borrow +0.0379");
const h=await c.readContract({address:VAULT,abi:vault,functionName:"health",args:[A]});
const p=await c.readContract({address:VAULT,abi:vault,functionName:"previewRescue",args:[A]});
console.log(`health ${Number(h[0])/1e18} debt ${formatUnits(h[1],6)}`);
console.log(`previewRescue repaid=${formatUnits(p[2],6)} tip=${formatUnits(p[3],6)} allowed=${p[4]}`);
