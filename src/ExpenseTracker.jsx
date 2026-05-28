import { useState, useMemo, useEffect, useRef, useCallback } from "react";
import { getTransactions, createTransaction, updateTransaction, deleteTransaction } from "./services/api";
import Papa from "papaparse";
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer, PieChart, Pie, Cell, AreaChart, Area
} from "recharts";
import axios from "axios";

// ─── ANIMATION FILE PATHS ─────────────────────────────────────────────────
const ANIMATIONS = {
  budgetMet:       "public/budgetMet.mp4",
  overspendAlert:  "public/budgetOverload.mp4",
  savingStreak:    "public/savingStreak.mp4",
  goalAchieved:    "public/goalAchieved.mp4",
  expenseRecorded: "public/expenseRecorded.mp4",
  budgetBlown:     "public/budgetBlown.mp4",
  broke:           "public/broke.mp4",
};

// ─── BUDGET CONFIG ─────────────────────────────────────────────────────────
const DEFAULT_BUDGET_LIMITS = { 
  "Food & Dining":5000,"Transport":2000,"Entertainment":3000,
  "Shopping":4000,"Healthcare":2000,"Utilities":1500,
  "Education":3000,"Rent":15000 
};
const SAVINGS_GOAL    = 50000;
const BROKE_THRESHOLD = 500;
const STREAK_MILESTONES = [3,7,14,30,60,100];


// ─── EVENT CONFIG ─────────────────────────────────────────────────────────────
const EVENT_CFG = {
  budgetMet:       { title:"Budget Met!",        subtitle:"You nailed it this month 🎯",              badge:"GOAL REACHED", color:"#22c55e", dark:"#052e16", xp:50,  btnLabel:"Claim Reward",    particles:"stars",   statLabel:"Budget"       },
  overspendAlert:  { title:"Overspend Alert!",   subtitle:"You're getting close to your limit",       badge:"WARNING",      color:"#f59e0b", dark:"#1c1002", xp:0,   btnLabel:"Review Now",      particles:"pulse",   statLabel:"Spent so far" },
  savingStreak:    { title:"Saving Streak!",     subtitle:"Consistent tracking builds wealth",        badge:"STREAK",       color:"#f97316", dark:"#1c0800", xp:30,  btnLabel:"Keep It Up!",     particles:"fire",    statLabel:"Day Streak"   },
  goalAchieved:    { title:"Goal Achieved!",     subtitle:"You crushed your savings target!",         badge:"LEGENDARY",    color:"#fbbf24", dark:"#1c1200", xp:200, btnLabel:"Celebrate!",      particles:"confetti",statLabel:"Total Saved"  },
  expenseRecorded: { title:"Expense Recorded!",  subtitle:"Transaction logged successfully",          badge:"+10 XP",       color:"#3b82f6", dark:"#020817", xp:10,  btnLabel:"Continue",        particles:"ripple",  statLabel:"Amount"       },
  budgetBlown:     { title:"Budget Blown!",      subtitle:"You've exceeded your category budget",     badge:"OVERSPENT",    color:"#ef4444", dark:"#1c0000", xp:0,   btnLabel:"Fix Budget",      particles:"burst",   statLabel:"Over by"      },
  broke:           { title:"You're Broke!",      subtitle:"Balance critically low — take action now", badge:"CRITICAL",     color:"#dc2626", dark:"#0f0000", xp:0,   btnLabel:"Emergency Mode",  particles:"fall",    statLabel:"Balance"      },
};

// ─── THEME ─────────────────────────────────────────────────────────────────
const getTheme = (dark) => ({
  bg:         dark ? "#0a0a0f"  : "#f1f5f9",
  sbg:        dark ? "#07070e"  : "#ffffff",
  card:       dark ? "linear-gradient(135deg,#111118,#0e0e1a)" : "linear-gradient(135deg,#ffffff,#f8fafc)",
  cardSolid:  dark ? "#111118"  : "#ffffff",
  border:     dark ? "#1e1e2e"  : "#e2e8f0",
  borderMid:  dark ? "#2a2a3e"  : "#cbd5e1",
  text:       dark ? "#ffffff"  : "#0f172a",
  textSub:    dark ? "#e5e7eb"  : "#334155",
  textMuted:  dark ? "#9ca3af"  : "#64748b",
  textFaint:  dark ? "#6b7280"  : "#94a3b8",
  textVFaint: dark ? "#374151"  : "#b0bec5",
  inputBg:    dark ? "#0a0a0f"  : "#ffffff",
  rowAlt:     dark ? "#09090e"  : "#f8fafc",
  rowBorder:  dark ? "#0f0f14"  : "#f0f4f8",
  rowHover:   dark ? "#0f0f1a"  : "#eef2f7",
  statBg:     dark ? "#1a1a28"  : "#f1f5f9",
  btnBg:      dark ? "#111118"  : "#ffffff",
  btnBorder:  dark ? "#2a2a3e"  : "#e2e8f0",
  navHover:   dark ? "#1a1a28"  : "#f8fafc",
  tooltip:    dark ? "#1a1a28"  : "#ffffff",
  ttBorder:   dark ? "#2a2a3e"  : "#e2e8f0",
  ttText:     dark ? "#ffffff"  : "#0f172a",
  chartGrid:  dark ? "#1a1a28"  : "#f1f5f9",
  chartTick:  dark ? "#6b7280"  : "#94a3b8",
  shadow:     dark ? "0 24px 80px rgba(0,0,0,0.6)" : "0 24px 80px rgba(0,0,0,0.1)",
  overlay:    dark ? "rgba(0,0,0,0.7)" : "rgba(15,23,42,0.5)",
  importBg:   dark ? "#0a0a0f"  : "#f8fafc",
  importBdr:  dark ? "#1a1a28"  : "#e2e8f0",
  dropZone:   dark ? "#2a2a3e"  : "#e2e8f0",
  cbBg:       dark ? "#0a0a0f"  : "#ffffff",
  cbBorder:   dark ? "#2a2a3e"  : "#cbd5e1",
  deselected: dark ? "#0a0a0a"  : "#fafafa",
  tagIncomeBg:"#22c55e22", tagIncomeText:"#22c55e",
  tagExpBg:   "#f43f5e22", tagExpText:  "#f43f5e",
});

// ─── APP CONSTANTS ────────────────────────────────────────────────────────────
const CATEGORIES = {
  income:  ["Salary","Freelance","Investment","Business","Gift","Other Income"],
  expense: ["Food & Dining","Transport","Entertainment","Shopping","Healthcare","Utilities","Education","Rent","Other Expense"],
};
const MONTHS   = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
const PIE_COLS = ["#f59e0b","#3b82f6","#8b5cf6","#ec4899","#14b8a6","#f97316","#06b6d4","#a78bfa","#34d399"];
const KWORDS   = {
  "Food & Dining":["zomato","swiggy","restaurant","cafe","food","pizza","burger","blinkit","grocery","bigbasket"],
  "Transport":    ["uber","ola","metro","cab","taxi","petrol","fuel","irctc","redbus","bus","rapido"],
  "Entertainment":["netflix","spotify","prime","hotstar","youtube","cinema","pvr","inox","gaming","steam"],
  "Shopping":     ["amazon","flipkart","myntra","ajio","nykaa","meesho","mall","shopping","clothes"],
  "Healthcare":   ["pharmacy","medical","hospital","clinic","doctor","apollo","medplus","1mg","netmeds"],
  "Utilities":    ["electricity","recharge","jio","airtel","vi","internet","wifi","broadband","gas"],
  "Education":    ["udemy","coursera","course","book","education","school","college","tuition","byju"],
  "Rent":         ["rent","landlord","housing","pg","hostel","lease"],
  "Salary":       ["salary","payroll","wage","credited by employer","neft cr-salary"],
  "Investment":   ["mutual fund","sip","zerodha","groww","investment","dividend","stock"],
  "Freelance":    ["freelance","fiverr","upwork","payoneer","wise","client payment"],
};
const autoCategory=(desc,type)=>{
  const d=desc.toLowerCase();
  for(const [cat,kws] of Object.entries(KWORDS))
    if(kws.some(k=>d.includes(k))){
      if(type==="income"&&CATEGORIES.income.includes(cat)) return cat;
      if(type==="expense"&&CATEGORIES.expense.includes(cat)) return cat;
    }
  return type==="income"?"Other Income":"Other Expense";
};
const parseDate=str=>{
  const s=String(str||"").trim();
  const m1=s.match(/^(\d{2})[\/\-](\d{2})[\/\-](\d{4})$/);
  if(m1) return `${m1[3]}-${m1[2].padStart(2,"0")}-${m1[1].padStart(2,"0")}`;
  if(/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
  const d=new Date(s); if(!isNaN(d)) return d.toISOString().split("T")[0];
  return "";
};
const guessColMap=fields=>{
  const f=fields.map(x=>x.toLowerCase());
  const find=(...t)=>fields[f.findIndex(x=>t.some(k=>x.includes(k)))]||"";
  return {date:find("date","txn","transaction"),desc:find("narration","description","desc","particulars"),debit:find("debit","dr","withdrawal"),credit:find("credit","cr","deposit")};
};
const fmt=n=>`₹${Math.abs(Number(n)).toLocaleString("en-IN")}`;

// ─── PARTICLE CANVAS ──────────────────────────────────────────────────────────
function ParticleCanvas({type,color,active}){
  const canvasRef=useRef(), rafRef=useRef();
  useEffect(()=>{
    if(!active||!canvasRef.current) return;
    const canvas=canvasRef.current, ctx=canvas.getContext("2d");
    canvas.width=canvas.offsetWidth||400; canvas.height=canvas.offsetHeight||700;
    const W=canvas.width,H=canvas.height; let tick=0;
    const COLS=type==="confetti"?["#f59e0b","#22c55e","#3b82f6","#f43f5e","#8b5cf6","#fbbf24"]:[color,color+"cc",color+"88"];
    const count=type==="confetti"?90:type==="stars"?55:40;
    const P=Array.from({length:count},(_,i)=>{
      const a=(i/count)*Math.PI*2,sp=Math.random()*2+0.8;
      return{x:type==="burst"?W/2:Math.random()*W,y:type==="fall"||type==="confetti"?-10-Math.random()*H:type==="pulse"||type==="ripple"?H/2:H+10,
        vx:type==="burst"?Math.cos(a)*sp*4:(Math.random()-0.5)*(type==="fire"?0.5:1),
        vy:type==="stars"||type==="fire"?-(Math.random()*2.5+0.8):type==="fall"||type==="confetti"?Math.random()*2+1:type==="burst"?Math.sin(a)*sp*4:0,
        life:1,decay:Math.random()*0.006+0.002,size:type==="confetti"?Math.random()*7+3:Math.random()*3+1.5,
        color:COLS[Math.floor(Math.random()*COLS.length)],rot:Math.random()*360,vrot:(Math.random()-0.5)*8,
        shape:type==="confetti"?(Math.random()>.5?"rect":"circle"):"circle",delay:Math.random()*80};
    });
    const loop=()=>{
      ctx.clearRect(0,0,W,H); tick++;
      if(type==="pulse"||type==="ripple"){
        const cx=W/2,cy=type==="ripple"?H*0.62:H/2;
        for(let r=0;r<4;r++){const rad=((tick*1.4+r*55)%200),al=Math.max(0,1-rad/200)*0.45;ctx.beginPath();ctx.arc(cx,cy,rad,0,Math.PI*2);ctx.strokeStyle=color+Math.floor(al*255).toString(16).padStart(2,"0");ctx.lineWidth=1.5;ctx.stroke();}
      } else {
        P.forEach(p=>{
          if(p.delay>0){p.delay--;return;}
          p.life-=p.decay;p.x+=p.vx;p.y+=p.vy;p.rot+=p.vrot;
          if(type==="fire") p.vx+=(Math.random()-0.5)*0.25;
          if(type==="confetti") p.vy+=0.035;
          if(p.life<=0||p.y>H+30||p.y<-30||p.x<-30||p.x>W+30){p.x=type==="burst"?W/2:Math.random()*W;p.y=type==="stars"||type==="fire"?H+5:type==="fall"||type==="confetti"?-10:H/2;p.life=1;p.delay=Math.random()*60;}
          const al=Math.max(0,p.life);ctx.save();ctx.globalAlpha=al;ctx.translate(p.x,p.y);ctx.rotate(p.rot*Math.PI/180);ctx.fillStyle=p.color;
          if(p.shape==="rect") ctx.fillRect(-p.size/2,-p.size/2,p.size,p.size);
          else{ctx.beginPath();ctx.arc(0,0,p.size/2,0,Math.PI*2);ctx.fill();}
          ctx.restore();
        });
      }
      rafRef.current=requestAnimationFrame(loop);
    };
    loop(); return()=>cancelAnimationFrame(rafRef.current);
  },[active,type,color]);
  return <canvas ref={canvasRef} style={{position:"absolute",inset:0,width:"100%",height:"100%",pointerEvents:"none",zIndex:1}}/>;
}

// ─── ANIMATION SLOT ───────────────────────────────────────────────────────────
function AnimationSlot({src,color,event}){
  const isVideo=src&&/\.(mp4|webm|ogg)$/i.test(src);
  return(
    <div style={{width:"100%",height:230,flexShrink:0,overflow:"hidden",borderRadius:"22px 22px 0 0",position:"relative",background:src?"#000":`${color}0a`,border:src?"none":`2px dashed ${color}44`}}>
      {src?(isVideo
        ?<video key={src} autoPlay loop muted playsInline style={{width:"100%",height:"100%",objectFit:"contain",background:"#f5f0e8"}} src={src}/>
        :<img src={src} alt={event} style={{width:"100%",height:"100%",objectFit:"cover"}}/>):(
        <div style={{width:"100%",height:"100%",display:"flex",flexDirection:"column",alignItems:"center",justifyContent:"center",gap:10}}>
          <div style={{width:72,height:72,borderRadius:"50%",border:`2px dashed ${color}66`,display:"flex",alignItems:"center",justifyContent:"center",fontSize:32,animation:"slowSpin 10s linear infinite"}}>🎬</div>
          <div style={{fontSize:14,fontWeight:800,color,letterSpacing:"0.02em"}}>Your Grok Animation</div>
          <div style={{fontSize:12,color:"#6b7280",textAlign:"center",lineHeight:1.6,maxWidth:200}}>
            Add your file path in<br/><code style={{fontSize:11,color:"#4b5563",background:"#111118",padding:"2px 8px",borderRadius:5}}>ANIMATIONS.{event}</code>
          </div>
        </div>
      )}
    </div>
  );
}

// ─── CELEBRATION POPUP ────────────────────────────────────────────────────────
function CelebrationPopup({event,data,onDismiss,darkMode}){
  const [visible,setVisible]=useState(false);
  const [xpCount,setXpCount]=useState(0);
  const cfg=EVENT_CFG[event]||{};
  useEffect(()=>{ const t=setTimeout(()=>setVisible(true),40); return()=>clearTimeout(t); },[]);
  useEffect(()=>{
    if(!cfg.xp) return;
    let n=0; const iv=setInterval(()=>{ n=Math.min(n+Math.ceil(cfg.xp/20),cfg.xp); setXpCount(n); if(n>=cfg.xp) clearInterval(iv); },45);
    return()=>clearInterval(iv);
  },[cfg.xp]);
  const handleDismiss = (action = null) => {
    setVisible(false);
    setTimeout(() => onDismiss(action), 380);
  };
  const statValue=()=>{
    if(event==="savingStreak") return `${data?.amount} days`;
    if(data?.amount!==undefined) return fmt(data.amount);
    return null;
  };
  return(
    <div style={{position:"fixed",inset:0,zIndex:9000,background: visible
  ? darkMode ? "rgba(0,0,0,0.82)" : "rgba(15,23,42,0.6)"
  : "rgba(0,0,0,0)",transition:"background 0.35s ease",display:"flex",alignItems:"flex-end",justifyContent:"center"}} onClick={e=>{if(e.target===e.currentTarget)handleDismiss();}}>
      <ParticleCanvas type={cfg.particles} color={cfg.color} active={visible}/>
      <div style={{position:"relative",zIndex:2,width:"100%",maxWidth:420,background: darkMode
  ? `linear-gradient(170deg,${cfg.dark} 0%,#0a0a0f 100%)`
  : `linear-gradient(170deg,${cfg.dark}dd 0%,#ffffff 100%)`,borderRadius:"22px 22px 0 0",border:`1px solid ${cfg.color}33`,borderBottom:"none",transform:visible?"translateY(0)":"translateY(100%)",transition:"transform 0.42s cubic-bezier(0.34,1.15,0.64,1)",overflow:"hidden"}}>
        <AnimationSlot src={ANIMATIONS[event]} color={cfg.color} event={event}/>
        <div style={{padding:"18px 24px 28px",display:"flex",flexDirection:"column",gap:12}}>
          <div style={{display:"flex",justifyContent:"center"}}>
            <span style={{background:`${cfg.color}1a`,color:cfg.color,border:`1px solid ${cfg.color}55`,padding:"3px 16px",borderRadius:20,fontSize:10,fontWeight:900,letterSpacing:"0.12em",fontFamily:"'JetBrains Mono',monospace"}}>{cfg.badge}</span>
          </div>
          <div style={{textAlign:"center"}}>
            <h2 style={{fontSize:32,fontWeight:900,letterSpacing:"-1.5px",color:"white",margin:0,lineHeight:1,fontFamily:"'Nunito','Outfit',sans-serif"}}>{cfg.title}</h2>
            <p style={{fontSize:14,color:"#9ca3af",marginTop:8,lineHeight:1.5}}>{data?.category?`${cfg.subtitle} · ${data.category}`:cfg.subtitle}</p>
          </div>
          <div style={{display:"grid",gridTemplateColumns:`${cfg.xp>0?"1fr":""}${statValue()?" 1fr":""}`,gap:10}}>
            {cfg.xp>0&&(<div style={{background:"#1a1a28",border:`1px solid ${cfg.color}33`,borderRadius:14,padding:"12px 16px",textAlign:"center"}}><div style={{fontSize:11,color:"#6b7280",fontWeight:700,textTransform:"uppercase",letterSpacing:"0.08em"}}>XP Earned</div><div style={{fontFamily:"'JetBrains Mono',monospace",fontSize:26,fontWeight:700,color:cfg.color,marginTop:4,lineHeight:1}}>+{xpCount}</div></div>)}
            {statValue()&&(<div style={{background:"#1a1a28",border:"1px solid #2a2a3e",borderRadius:14,padding:"12px 16px",textAlign:"center"}}><div style={{fontSize:11,color:"#6b7280",fontWeight:700,textTransform:"uppercase",letterSpacing:"0.08em"}}>{cfg.statLabel}</div><div style={{fontFamily:"'JetBrains Mono',monospace",fontSize:26,fontWeight:700,color:"white",marginTop:4,lineHeight:1}}>{statValue()}</div></div>)}
          </div>
          <button onClick={() => handleDismiss(event === "budgetBlown" ? "fixBudget" : null)} style={{width:"100%",padding:"16px",background:`linear-gradient(135deg,${cfg.color},${cfg.color}cc)`,border:"none",borderRadius:14,cursor:"pointer",color:["budgetBlown","broke"].includes(event)?"white":"#0a0a0f",fontSize:16,fontWeight:900,fontFamily:"'Nunito','Outfit',sans-serif",letterSpacing:"0.02em",marginTop:2,transition:"transform 0.12s,opacity 0.12s"}} onMouseEnter={e=>e.currentTarget.style.opacity="0.88"} onMouseLeave={e=>e.currentTarget.style.opacity="1"} onMouseDown={e=>e.currentTarget.style.transform="scale(0.97)"} onMouseUp={e=>e.currentTarget.style.transform="scale(1)"}>{cfg.btnLabel}</button>
          <button onClick={handleDismiss} style={{background:"none",border:"none",color:"#4b5563",fontSize:13,cursor:"pointer",fontFamily:"'Outfit',sans-serif",padding:"4px"}}>Not now</button>
        </div>
      </div>
    </div>
  );
}

// ─── THEME TOGGLE BUTTON ──────────────────────────────────────────────────────
function ThemeToggle({darkMode,onToggle,T}){
  return(
    <button onClick={onToggle} title={darkMode?"Switch to light mode":"Switch to dark mode"}
      style={{width:52,height:28,background:darkMode?"#1e1e2e":"#f59e0b",border:`1px solid ${darkMode?"#2a2a3e":"#f97316"}`,borderRadius:20,cursor:"pointer",position:"relative",transition:"background 0.35s ease,border-color 0.35s ease",flexShrink:0,outline:"none"}}
      onMouseEnter={e=>e.currentTarget.style.opacity="0.85"} onMouseLeave={e=>e.currentTarget.style.opacity="1"}
    >
      <div style={{width:20,height:20,borderRadius:"50%",background:darkMode?"#6b7280":"white",position:"absolute",top:3,left:darkMode?3:27,transition:"left 0.35s cubic-bezier(0.34,1.4,0.64,1),background 0.3s ease",display:"flex",alignItems:"center",justifyContent:"center",fontSize:11,lineHeight:1}}>
        {darkMode?"🌙":"☀️"}
      </div>
    </button>
  );
}
//───BUDGET COMPONENT───────────────────────────────────────────────────────────
function BudgetFixModal({ category, spent, limit, onClose, onUpdateLimit, onReview }) {
  const [newLimit, setNewLimit] = useState(String(limit));
  const over = spent - limit;
  return (
    <div style={{
      position:"fixed", inset:0, background:"rgba(0,0,0,0.8)",
      backdropFilter:"blur(6px)", display:"flex", alignItems:"center",
      justifyContent:"center", zIndex:9500
    }} onClick={e => { if(e.target===e.currentTarget) onClose(); }}>
      <div style={{
        background:"linear-gradient(135deg,#111118,#0e0e1a)",
        border:"1px solid #ef444433", borderRadius:20, width:400,
        padding:"28px", boxShadow:"0 24px 80px rgba(0,0,0,0.6)",
        animation:"slideIn 0.3s ease"
      }}>
        {/* Header */}
        <div style={{display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:20}}>
          <h2 style={{fontSize:18, fontWeight:800, color:"white", letterSpacing:"-0.5px"}}>
            Fix Budget
          </h2>
          <button onClick={onClose} style={{background:"#1a1a28", border:"1px solid #2a2a3e", color:"#9ca3af", width:30, height:30, borderRadius:8, cursor:"pointer", fontSize:16, display:"flex", alignItems:"center", justifyContent:"center"}}>×</button>
        </div>

        {/* Category summary */}
        <div style={{background:"#0a0a0f", border:"1px solid #1a1a28", borderRadius:14, padding:"16px", marginBottom:20}}>
          <div style={{fontSize:14, fontWeight:700, color:"#ef4444", marginBottom:12}}>{category} Budget</div>
          {[
            { label:"Budget Limit", value:limit,  color:"#9ca3af" },
            { label:"You Spent",    value:spent,   color:"#f43f5e" },
            { label:"Over by",      value:over,    color:"#ef4444" },
          ].map(({label, value, color}) => (
            <div key={label} style={{display:"flex", justifyContent:"space-between", marginBottom:8}}>
              <span style={{fontSize:13, color:"#6b7280"}}>{label}</span>
              <span style={{fontFamily:"JetBrains Mono", fontSize:13, fontWeight:700, color}}>
                ₹{Math.abs(value).toLocaleString("en-IN")}
              </span>
            </div>
          ))}
          {/* Progress bar */}
          <div style={{height:6, borderRadius:3, background:"#1a1a28", marginTop:8, overflow:"hidden"}}>
            <div style={{height:"100%", width:`${Math.min((spent/limit)*100, 100)}%`, background:"#ef4444", borderRadius:3}}/>
          </div>
        </div>

        {/* Increase limit input */}
        <div style={{marginBottom:16}}>
          <label style={{fontSize:12, color:"#6b7280", display:"block", marginBottom:6, fontWeight:500}}>
            Increase Budget Limit (₹)
          </label>
          <input
            type="number"
            value={newLimit}
            onChange={e => setNewLimit(e.target.value)}
            style={{background:"#0a0a0f", border:"1px solid #2a2a3e", color:"white", padding:"10px 12px", borderRadius:10, width:"100%", outline:"none", fontFamily:"Outfit", fontSize:14}}
          />
        </div>

        {/* Three buttons */}
        <div style={{display:"flex", flexDirection:"column", gap:8}}>
          <button onClick={() => {
            const n = Number(newLimit);
            if (n > 0) { onUpdateLimit(category, n); onClose(); }
          }} style={{
            padding:"12px", background:"linear-gradient(135deg,#f59e0b,#f97316)",
            border:"none", color:"white", borderRadius:10, cursor:"pointer",
            fontWeight:700, fontFamily:"Outfit", fontSize:14
          }}>
            ✓ Increase Budget Limit
          </button>

          <button onClick={() => { onReview(category); onClose(); }} style={{
            padding:"12px", background:"#1a1a28", border:"1px solid #2a2a3e",
            color:"#e5e7eb", borderRadius:10, cursor:"pointer",
            fontFamily:"Outfit", fontSize:14, fontWeight:600
          }}>
            🔍 Review Transactions
          </button>

          <button onClick={onClose} style={{
            padding:"12px", background:"transparent", border:"none",
            color:"#4b5563", borderRadius:10, cursor:"pointer",
            fontFamily:"Outfit", fontSize:13
          }}>
            Ignore for this month
          </button>
        </div>
      </div>
    </div>
  );
}
function BudgetCard({ cat, limit, spent, T, inputSt, onUpdate, setToast }) {
  const [editing, setEditing] = useState(false);
  const [newVal,  setNewVal]  = useState(String(limit));
  const pct     = Math.min((spent/limit)*100, 100);
  const over    = spent > limit;
  const warning = pct > 80 && !over;
  const color   = over ? "#ef4444" : warning ? "#f59e0b" : "#22c55e";

  return (
    <div style={{background:T.card,border:`1px solid ${over?"#ef444433":warning?"#f59e0b33":T.border}`,borderRadius:16,padding:"20px",transition:"all 0.2s"}}>
      <div style={{display:"flex",justifyContent:"space-between",alignItems:"flex-start",marginBottom:14}}>
        <div>
          <div style={{fontSize:15,fontWeight:700,color:T.text}}>{cat}</div>
          {over && <span style={{fontSize:10,background:"#ef444422",color:"#ef4444",border:"1px solid #ef444433",padding:"2px 8px",borderRadius:10,fontWeight:800,marginTop:4,display:"inline-block"}}>OVER BUDGET</span>}
          {warning && <span style={{fontSize:10,background:"#f59e0b22",color:"#f59e0b",border:"1px solid #f59e0b33",padding:"2px 8px",borderRadius:10,fontWeight:800,marginTop:4,display:"inline-block"}}>WARNING</span>}
        </div>
        <button onClick={()=>{setEditing(p=>!p);setNewVal(String(limit));}}
          style={{background:T.btnBg,border:`1px solid ${T.border}`,color:T.textFaint,padding:"5px 10px",borderRadius:8,cursor:"pointer",fontSize:12,fontFamily:"Outfit"}}
          onMouseEnter={e=>{e.currentTarget.style.borderColor="#f59e0b";e.currentTarget.style.color="#f59e0b";}}
          onMouseLeave={e=>{e.currentTarget.style.borderColor=T.border;e.currentTarget.style.color=T.textFaint;}}>
          {editing?"Cancel":"✎ Edit"}
        </button>
      </div>

      <div style={{height:8,borderRadius:4,background:T.statBg,overflow:"hidden",marginBottom:10}}>
        <div style={{height:"100%",borderRadius:4,width:`${pct}%`,background:color,transition:"width 0.6s ease"}}/>
      </div>

      <div style={{display:"flex",justifyContent:"space-between",marginBottom:editing?14:0}}>
        {[{l:"Spent",v:spent,c:"#f43f5e"},{l:"Limit",v:limit,c:T.textMuted},{l:over?"Over by":"Left",v:Math.abs(limit-spent),c:color},{l:"Used",v:Math.round((spent/limit)*100),c:color,pct:true}].map(({l,v,c,pct:isPct})=>(
          <div key={l} style={{textAlign:"center"}}>
            <div style={{fontSize:10,color:T.textFaint,fontWeight:700,textTransform:"uppercase",letterSpacing:"0.06em",marginBottom:3}}>{l}</div>
            <div style={{fontFamily:"JetBrains Mono",fontSize:14,fontWeight:700,color:c}}>{isPct?`${v}%`:fmt(v)}</div>
          </div>
        ))}
      </div>

      {editing && (
        <div style={{display:"flex",gap:8,marginTop:4}}>
          <input type="number" value={newVal} onChange={e=>setNewVal(e.target.value)}
            style={{...inputSt,flex:1,padding:"8px 12px",fontSize:13}} placeholder="New limit"/>
          <button onClick={()=>{
            const n=Number(newVal);
            if(n>0){ onUpdate(cat,n); setEditing(false); }
          }} style={{padding:"8px 14px",background:"linear-gradient(135deg,#f59e0b,#f97316)",border:"none",color:"white",borderRadius:8,cursor:"pointer",fontWeight:700,fontFamily:"Outfit",fontSize:13}}>
            Save
          </button>
        </div>
      )}
    </div>
  );
}
// ─── MAIN COMPONENT ───────────────────────────────────────────────────────────
export default function ExpenseTracker(){
  const [darkMode, setDarkMode] = useState(() => {
  const saved = localStorage.getItem("flowx_theme");
  return saved ? saved === "dark" : true;
});
  const T = getTheme(darkMode);

  const [transactions, setTransactions]=useState([]);
  const [view,         setView]        =useState("dashboard");
  const [showModal,    setShowModal]   =useState(false);
  const [editing,      setEditing]     =useState(null);
  const [filterType,   setFilterType]  =useState("all");
  const [filterCat,    setFilterCat]   =useState("all");
  const [filterMonth,  setFilterMonth] =useState("all");
  const [filterRecurring, setFilterRecurring] =useState("all");
  const [search,       setSearch]      =useState("");
  const [toast,        setToast]       =useState(null);
  const [collapsed,    setCollapsed]   =useState(false);
  const [deleteConfirm,setDeleteConfirm]=useState(null);
  const [importStep,   setImportStep]  =useState(0);
  const [csvData,      setCsvData]     =useState(null);
  const [colMap,       setColMap]      =useState({date:"",desc:"",debit:"",credit:""});
  const [previewRows,  setPreviewRows] =useState([]);
  const [dragOver,     setDragOver]    =useState(false);
  const fileRef=useRef();
  const [celebration,  setCelebration] =useState(null);
  const celebQueue=useRef([]);
  const [form, setForm] = useState({
    type:"expense", amount:"", category:"", description:"",
    date:new Date().toISOString().split("T")[0],isRecurring:false
  });
  const [errors,setErrors]=useState({});
  
  const [budgetLimits,  setBudgetLimits]  = useState(() => {
  try {
    const saved = localStorage.getItem("flowx_budgets");
    return saved ? JSON.parse(saved) : DEFAULT_BUDGET_LIMITS;
  } catch {
    return DEFAULT_BUDGET_LIMITS;
  }
});
  const [budgetFixData, setBudgetFixData] = useState(null);

  useEffect(()=>{ if(!toast) return; const t=setTimeout(()=>setToast(null),3200); return()=>clearTimeout(t); },[toast]);

  useEffect(() => {
  getTransactions()
    .then(res => setTransactions(res.data.data))
    .catch(err => setToast({ ok: false, msg: "Failed to load transactions" }));
}, []);

  const [authed, setAuthed] = useState(() => sessionStorage.getItem("flowx_auth") === "true");
  const [pw,     setPw]     = useState("");
  const [pwErr,  setPwErr]  = useState("");

  const handleLogin = async () => {
    try {
      const res = await axios.post("http://localhost:5000/api/auth/login", { password: pw });
      if (res.data.success) {
        sessionStorage.setItem("flowx_auth", "true");
        setAuthed(true);
      }
    } catch {
      setPwErr("Wrong password. Try again.");
    }
  };
  useEffect(() => {
  if (!authed || transactions.length === 0) return;

  const now = new Date();
  const thisMonth = now.getMonth();
  const thisYear  = now.getFullYear();

  const recurring = transactions.filter(t => t.isRecurring);
  if (recurring.length === 0) return;

  const thisMonthDates = new Set(
    transactions
      .filter(t => new Date(t.date).getMonth()===thisMonth && new Date(t.date).getFullYear()===thisYear)
      .map(t => t.description + t.category + t.amount)
  );

  const toCreate = recurring.filter(t => {
    const key = t.description + t.category + t.amount;
    return !thisMonthDates.has(key);
  });

  if (toCreate.length === 0) return;

  Promise.all(toCreate.map(t => createTransaction({
    type:        t.type,
    amount:      t.amount,
    category:    t.category,
    description: t.description,
    date: `${thisYear}-${String(thisMonth+1).padStart(2,"0")}-${t.date.split("-")[2]}`,
    isRecurring: true,
  }))).then(results => {
    const newTxns = results.map(r => r.data.data);
    setTransactions(p => [...newTxns, ...p]);
    if (newTxns.length > 0) {
      setToast({ ok: true, msg: `${newTxns.length} recurring transaction${newTxns.length>1?"s":""} created for this month` });
    }
  }).catch(console.error);
}, [authed, transactions.length]);
  const triggerCelebration=useCallback((event,data={})=>{
    if(celebration){celebQueue.current.push({event,data});return;}
    setCelebration({event,data});
  },[celebration]);

  const dismissCelebration=useCallback(()=>{
    setCelebration(null);
    if(celebQueue.current.length>0){const next=celebQueue.current.shift();setTimeout(()=>setCelebration(next),200);}
  },[]);

  const checkAndTrigger=useCallback((newTxn,oldTxns,newTxns)=>{
    const getBal=txns=>txns.filter(t=>t.type==="income").reduce((s,t)=>s+t.amount,0)-txns.filter(t=>t.type==="expense").reduce((s,t)=>s+t.amount,0);
    const newBal=getBal(newTxns),oldBal=getBal(oldTxns);
    if(newBal<BROKE_THRESHOLD&&newBal<oldBal){triggerCelebration("broke",{amount:newBal});return;}
    if(newTxn.type==="expense"){
      const cat=newTxn.category,limit = budgetLimits[cat];
      if(limit){
        const now=new Date();
        const ms=newTxns.filter(t=>t.type==="expense"&&t.category===cat&&new Date(t.date).getMonth()===now.getMonth()&&new Date(t.date).getFullYear()===now.getFullYear()).reduce((s,t)=>s+t.amount,0);
        const pct=ms/limit;
        if(pct>1){triggerCelebration("budgetBlown",{amount:ms-limit,category:cat});return;}
        if(pct>=0.95){triggerCelebration("budgetMet",{amount:limit,category:cat});return;}
        if(pct>=0.80){triggerCelebration("overspendAlert",{amount:ms,category:cat});return;}
      }
    }
    if(getBal(newTxns)>=SAVINGS_GOAL&&getBal(oldTxns)<SAVINGS_GOAL){triggerCelebration("goalAchieved",{amount:getBal(newTxns)});return;}
    const dates=new Set(newTxns.map(t=>t.date));let streak=0;const today=new Date();
    for(let i=0;i<365;i++){const d=new Date(today);d.setDate(d.getDate()-i);if(dates.has(d.toISOString().split("T")[0]))streak++;else break;}
    if(STREAK_MILESTONES.includes(streak)){triggerCelebration("savingStreak",{amount:streak});return;}
    if(newTxn.type==="expense") triggerCelebration("expenseRecorded",{amount:newTxn.amount});
  },[triggerCelebration]);

  const totalIncome =useMemo(()=>transactions.filter(t=>t.type==="income").reduce((s,t)=>s+t.amount,0),[transactions]);
  const totalExpense=useMemo(()=>transactions.filter(t=>t.type==="expense").reduce((s,t)=>s+t.amount,0),[transactions]);
  const balance     =totalIncome-totalExpense;
  const savingsRate =totalIncome>0?Math.round(((totalIncome-totalExpense)/totalIncome)*100):0;

  const monthlyData=useMemo(()=>{
    const map={};
    transactions.forEach(t=>{const d=new Date(t.date);const ts=d.getFullYear()*100+d.getMonth();if(!map[ts])map[ts]={month:MONTHS[d.getMonth()],income:0,expense:0,ts};map[ts][t.type]+=t.amount;});
    return Object.values(map).sort((a,b)=>a.ts-b.ts).slice(-6);
  },[transactions]);

  const categoryData=useMemo(()=>{
    const map={};transactions.filter(t=>t.type==="expense").forEach(t=>{map[t.category]=(map[t.category]||0)+t.amount;});
    return Object.entries(map).map(([name,value])=>({name,value})).sort((a,b)=>b.value-a.value);
  },[transactions]);

  
    const filtered=useMemo(()=>transactions.filter(t=>{
    const d=new Date(t.date);
    if(filterMonth!=="all"&&d.getMonth()!==parseInt(filterMonth)) return false;
    if(filterType!=="all"&&t.type!==filterType) return false;
    if(filterCat!=="all"&&t.category!==filterCat) return false;
    if(filterRecurring==="yes"&&!t.isRecurring) return false;
    if(search&&!t.description.toLowerCase().includes(search.toLowerCase())&&!t.category.toLowerCase().includes(search.toLowerCase())) return false;
    return true;
  }).sort((a,b)=>new Date(b.date)-new Date(a.date)),[transactions,filterMonth,filterType,filterCat,filterRecurring,search]);

  const recent=useMemo(()=>[...transactions].sort((a,b)=>new Date(b.date)-new Date(a.date)).slice(0,6),[transactions]);

  const validate=()=>{
    const e={};
    if(!form.amount||isNaN(form.amount)||Number(form.amount)<=0) e.amount="Enter a valid positive amount";
    if(!form.category) e.category="Please select a category";
    if(!form.description.trim()) e.description="Description is required";
    if(!form.date) e.date="Date is required";
    setErrors(e);return!Object.keys(e).length;
  };

  const handleSubmit= async ()=>{
    if(!validate()) return;
    if(editing){
  const res = await updateTransaction(editing._id, {
    ...form,
    amount: Number(form.amount)
  });
  setTransactions(p=>p.map(t=>t._id===editing._id ? res.data.data : t));
  setToast({ok:true,msg:"Transaction updated"});
}
    else {
  const res = await createTransaction({
    ...form,
    amount: Number(form.amount)
  });
  const newTxn = res.data.data;
  const oldTxns = transactions;
  const newTxns = [newTxn, ...transactions];
  setTransactions(newTxns);
  setTimeout(() => checkAndTrigger(newTxn, oldTxns, newTxns), 450);
}
    closeModal();
  };

  const openAdd =()=>{setEditing(null);setForm({type:"expense",amount:"",category:"",description:"",date:new Date().toISOString().split("T")[0],isRecurring : false});setErrors({});setShowModal(true);};
  const openEdit=t=>{
      setEditing(t);
      setForm({
        type:t.type, amount:String(t.amount), category:t.category,
        description:t.description, date:t.date, isRecurring:t.isRecurring||false
      });
      setErrors({});setShowModal(true);};
  const closeModal=()=>{setShowModal(false);setEditing(null);setErrors({});};
  const doDelete = async () => {
  await deleteTransaction(deleteConfirm);
  setTransactions(p => p.filter(t => t._id !== deleteConfirm));
  setToast({ ok: false, msg: "Transaction deleted" });
  setDeleteConfirm(null);
};

  const exportCSV=()=>{
    const h=["Date","Type","Category","Description","Amount (INR)"];
    const rows=filtered.map(t=>[t.date,t.type,t.category,`"${t.description}"`,t.amount]);
    const csv=[h,...rows].map(r=>r.join(",")).join("\n");
    const blob=new Blob([csv],{type:"text/csv"});
    const url=URL.createObjectURL(blob);
    const a=document.createElement("a");a.href=url;a.download=`flowx_${Date.now()}.csv`;
    document.body.appendChild(a);a.click();document.body.removeChild(a);URL.revokeObjectURL(url);
    setToast({ok:true,msg:"CSV exported"});
  };

  const handleFile=file=>{
    if(!file||!file.name.endsWith(".csv")){setToast({ok:false,msg:"Please upload a .csv file"});return;}
    Papa.parse(file,{header:true,skipEmptyLines:true,complete:result=>{
      if(!result.data.length){setToast({ok:false,msg:"CSV appears empty"});return;}
      const fields=result.meta.fields||[];setCsvData({fields,rows:result.data});setColMap(guessColMap(fields));setImportStep(2);
    },error:()=>setToast({ok:false,msg:"Could not parse CSV"})});
  };
  const handleDrop=e=>{e.preventDefault();setDragOver(false);handleFile(e.dataTransfer.files[0]);};
  const buildPreview=()=>{
    if(!csvData) return;
    const rows=csvData.rows.slice(0,100).map((row,i)=>{
      const da=parseFloat(String(row[colMap.debit]||"").replace(/[₹,\s]/g,""))||0;
      const ca=parseFloat(String(row[colMap.credit]||"").replace(/[₹,\s]/g,""))||0;
      if(!da&&!ca) return null;
      const type=ca&&!da?"income":"expense",amount=ca&&!da?ca:da;
      const date=parseDate(row[colMap.date]||"")||new Date().toISOString().split("T")[0];
      const desc=(row[colMap.desc]||"").trim()||"Imported transaction";
      return{id:`imp_${i}_${Date.now()}`,type,amount,date,description:desc,category:autoCategory(desc,type),_selected:true};
    }).filter(Boolean);
    setPreviewRows(rows);setImportStep(3);
  };
  const toggleRow =i=>setPreviewRows(p=>p.map((r,idx)=>idx===i?{...r,_selected:!r._selected}:r));
  const updateCat =(i,cat)=>setPreviewRows(p=>p.map((r,idx)=>idx===i?{...r,category:cat}:r));
  const updateType=(i,type)=>setPreviewRows(p=>p.map((r,idx)=>idx===i?{...r,type,category:autoCategory(r.description,type)}:r));
  const doImport=()=>{
    const toAdd=previewRows.filter(r=>r._selected).map(({_selected,...r})=>r);
    if(!toAdd.length){setToast({ok:false,msg:"No rows selected"});return;}
    setTransactions(p=>[...toAdd,...p]);setToast({ok:true,msg:`${toAdd.length} transactions imported`});closeImport();setView("transactions");
  };
  const closeImport=()=>{setImportStep(0);setCsvData(null);setColMap({date:"",desc:"",debit:"",credit:""});setPreviewRows([]);};

  const selectedCount=previewRows.filter(r=>r._selected).length;
  const allCats=[...CATEGORIES.income,...CATEGORIES.expense];
  const formCats=form.type==="income"?CATEGORIES.income:CATEGORIES.expense;

  // Themed tooltip for charts
  const ChartTooltip=({active,payload,label})=>{
    if(!active||!payload?.length) return null;
    return(
      <div style={{background:T.tooltip,border:`1px solid ${T.ttBorder}`,borderRadius:10,padding:"10px 14px",boxShadow:darkMode?"0 4px 16px rgba(0,0,0,0.4)":"0 4px 16px rgba(0,0,0,0.08)"}}>
        <p style={{color:T.textMuted,fontSize:12,margin:"0 0 8px"}}>{label}</p>
        {payload.map((p,i)=>(<p key={i} style={{color:p.color,fontFamily:"JetBrains Mono",fontSize:13,margin:"2px 0"}}>{p.name}: {fmt(p.value)}</p>))}
      </div>
    );
  };

  const SummaryCard=({label,value,color,icon,sub,isPercent})=>(
    <div style={{background:T.card,border:`1px solid ${T.border}`,borderRadius:16,padding:"20px",transition:"transform 0.2s,box-shadow 0.2s",cursor:"default"}}
      onMouseEnter={e=>{e.currentTarget.style.transform="translateY(-2px)";e.currentTarget.style.boxShadow=darkMode?"0 8px 24px rgba(0,0,0,0.3)":"0 8px 24px rgba(0,0,0,0.08)";}}
      onMouseLeave={e=>{e.currentTarget.style.transform="translateY(0)";e.currentTarget.style.boxShadow="none";}}>
      <div style={{display:"flex",justifyContent:"space-between",alignItems:"flex-start",marginBottom:12}}>
        <span style={{color:T.textFaint,fontSize:13,fontWeight:500}}>{label}</span>
        <div style={{width:32,height:32,borderRadius:8,background:`${color}22`,color,display:"flex",alignItems:"center",justifyContent:"center",fontSize:15,border:`1px solid ${color}33`}}>{icon}</div>
      </div>
      <div style={{fontFamily:"JetBrains Mono",fontSize:22,fontWeight:700,color:isPercent?color:(value<0?"#f43f5e":color),marginBottom:6,letterSpacing:"-0.5px"}}>
        {isPercent?`${value}%`:(value<0?"-":"")+fmt(Math.abs(value))}
      </div>
      <div style={{fontSize:12,color:T.textVFaint}}>{sub}</div>
    </div>
  );

  // Shared input style
  const inputSt={background:T.inputBg,border:`1px solid ${T.border}`,color:T.text,padding:"10px 12px",borderRadius:10,width:"100%",outline:"none",fontFamily:"'Outfit',sans-serif",fontSize:14,transition:"border-color 0.2s"};
  const selectSt={...inputSt};
  const smSelectSt={...inputSt,padding:"7px 10px",fontSize:12,borderRadius:8};
  if (!authed) return (
  <div style={{minHeight:"100vh", background:"#0a0a0f", display:"flex", alignItems:"center", justifyContent:"center"}}>
    <div style={{background:"linear-gradient(135deg,#111118,#0e0e1a)", border:"1px solid #1e1e2e", borderRadius:20, padding:"36px", width:400, boxShadow:"0 24px 80px rgba(0,0,0,0.6)", textAlign:"center"}}>
      <div style={{fontSize:28, fontWeight:900, color:"#f59e0b", letterSpacing:"-1px", marginBottom:6}}>FlowX</div>
      <div style={{fontSize:13, color:"#4b5563", marginBottom:28}}>Enter password to continue</div>
      {pwErr && <div style={{background:"#f43f5e1a", border:"1px solid #f43f5e33", color:"#f43f5e", padding:"10px 14px", borderRadius:10, fontSize:13, marginBottom:16}}>{pwErr}</div>}
      <input type="password" placeholder="Enter password" value={pw} onChange={e=>setPw(e.target.value)} onKeyDown={e=>e.key==="Enter"&&handleLogin()} style={{background:"#0a0a0f", border:"1px solid #2a2a3e", color:"white", padding:"12px 16px", borderRadius:10, width:"100%", outline:"none", fontFamily:"Outfit", fontSize:14, marginBottom:14, textAlign:"center", letterSpacing:"0.1em"}}/>
      <button onClick={handleLogin} style={{width:"100%", padding:"13px", background:"linear-gradient(135deg,#f59e0b,#f97316)", border:"none", color:"white", borderRadius:10, cursor:"pointer", fontWeight:700, fontFamily:"Outfit", fontSize:15}}>Enter FlowX</button>
    </div>
  </div>
);
  return(
    <>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Nunito:wght@700;800;900&family=Outfit:wght@400;500;600;700;800&family=JetBrains+Mono:wght@500;600&display=swap');
        *,*::before,*::after{box-sizing:border-box;margin:0;padding:0;}
        ::-webkit-scrollbar{width:4px;height:4px;}
        ::-webkit-scrollbar-track{background:${T.bg};}
        ::-webkit-scrollbar-thumb{background:${T.borderMid};border-radius:2px;}
        @keyframes fadeUp{from{opacity:0;transform:translateY(10px)}to{opacity:1;transform:translateY(0)}}
        @keyframes slideIn{from{opacity:0;transform:translateX(20px)}to{opacity:1;transform:translateX(0)}}
        @keyframes slowSpin{from{transform:rotate(0deg)}to{transform:rotate(360deg)}}
        .anim-up{animation:fadeUp 0.3s ease;}
        .anim-slide{animation:slideIn 0.25s ease;}
        .row-hover{transition:background 0.15s;}
        .row-hover:hover{background:${T.rowHover} !important;}
      `}</style>

      {celebration && (
        <CelebrationPopup
            event={celebration.event}
            data={celebration.data}
            darkMode={darkMode} 
            onDismiss={(action) => {
              dismissCelebration();
              if (action === "fixBudget" && celebration.data?.category) {
                const cat = celebration.data.category;
                const spent = celebration.data.amount + (budgetLimits[cat] || 0);
                setBudgetFixData({
                  category: cat,
                  spent: celebration.data.amount + (budgetLimits[cat] || 0),
                  limit: budgetLimits[cat] || 0
                });
              }
            }}
          />
        )}
            {budgetFixData && (
          <BudgetFixModal
            category={budgetFixData.category}
            spent={budgetFixData.spent}
            limit={budgetFixData.limit}
            onClose={() => setBudgetFixData(null)}
            onUpdateLimit={(cat, newLimit) => {
              setBudgetLimits(prev => {
                const updated = { ...prev, [cat]: newLimit };
                localStorage.setItem("flowx_budgets", JSON.stringify(updated));
                return updated;
              });
              setToast({ ok: true, msg: `${cat} budget updated to ₹${newLimit.toLocaleString("en-IN")}` });
            }}
            onReview={(cat) => {
              setView("transactions");
              setFilterCat(cat);
            }}
          />
        )}

      <div style={{fontFamily:"'Outfit',sans-serif",background:T.bg,color:T.text,minHeight:"100vh",display:"flex",overflow:"hidden",fontSize:14,transition:"background 0.3s ease,color 0.3s ease"}}>

        {/* ── SIDEBAR ── */}
        <aside style={{width:collapsed?60:230,background:T.sbg,borderRight:`1px solid ${T.border}`,display:"flex",flexDirection:"column",transition:"width 0.3s ease,background 0.3s ease",flexShrink:0,overflow:"hidden"}}>
          <div style={{padding:"18px 14px",borderBottom:`1px solid ${T.border}`,display:"flex",alignItems:"center",justifyContent:"space-between",minHeight:64}}>
            {!collapsed&&(<div><div style={{fontSize:20,fontWeight:800,color:"#f59e0b",letterSpacing:"-1px",lineHeight:1}}>FlowX</div><div style={{fontSize:10,color:T.textVFaint,marginTop:3,letterSpacing:"0.1em",textTransform:"uppercase"}}>Finance Tracker</div></div>)}
            <button onClick={()=>setCollapsed(p=>!p)} style={{background:T.btnBg,border:`1px solid ${T.border}`,borderRadius:8,width:30,height:30,cursor:"pointer",color:T.textFaint,fontSize:12,display:"flex",alignItems:"center",justifyContent:"center",flexShrink:0,transition:"all 0.2s"}}>
              {collapsed?"›":"‹"}
            </button>
          </div>
          <nav style={{padding:"14px 10px",flex:1,display:"flex",flexDirection:"column",gap:4}}>
            {[{id:"dashboard",icon:"⊞",label:"Dashboard"},{id:"transactions",icon:"⊟",label:"Transactions"},{id:"analytics",icon:"◈",label:"Analytics"},{id:"budgets",icon:"◉",label:"Budgets"}].map(({id,icon,label})=>{
              const isActive=view===id;
              return(
                <div key={id} title={collapsed?label:""} onClick={()=>setView(id)} style={{display:"flex",alignItems:"center",gap:10,padding:"10px 12px",borderRadius:10,cursor:"pointer",color:isActive?"#f59e0b":T.textFaint,fontSize:14,fontWeight:500,transition:"all 0.2s",border:`1px solid ${isActive?"#f59e0b33":"transparent"}`,background:isActive?`linear-gradient(135deg,#f59e0b22,#f59e0b0a)`:T.bg==="transparent"?"transparent":"transparent",whiteSpace:"nowrap",overflow:"hidden"}}
                  onMouseEnter={e=>{if(!isActive){e.currentTarget.style.background=T.navHover;e.currentTarget.style.color=T.text;}}}
                  onMouseLeave={e=>{if(!isActive){e.currentTarget.style.background="transparent";e.currentTarget.style.color=T.textFaint;}}}>
                  <span style={{fontSize:17,flexShrink:0}}>{icon}</span>
                  {!collapsed&&<span>{label}</span>}
                </div>
              );
            })}
          </nav>
          {!collapsed&&(
            <div style={{padding:"12px 14px",borderTop:`1px solid ${T.border}`,borderBottom:`1px solid ${T.border}`}}>
              <div style={{fontSize:10,color:T.textVFaint,letterSpacing:"0.1em",textTransform:"uppercase",marginBottom:10}}>Quick Stats</div>
              {[{l:"Balance",v:balance,c:balance>=0?"#22c55e":"#f43f5e"},{l:"Income",v:totalIncome,c:"#22c55e"},{l:"Expense",v:totalExpense,c:"#f43f5e"}].map(({l,v,c})=>(
                <div key={l} style={{display:"flex",justifyContent:"space-between",marginBottom:6}}>
                  <span style={{color:T.textFaint,fontSize:12}}>{l}</span>
                  <span style={{fontFamily:"JetBrains Mono",fontSize:11,color:c,fontWeight:600}}>{fmt(Math.abs(v))}</span>
                </div>
              ))}
            </div>
          )}
          <div style={{padding:"14px 10px",display:"flex",flexDirection:"column",gap:8}}>
             <button onClick={() => { sessionStorage.removeItem("flowx_auth"); setAuthed(false); }}
              style={{width:"100%", background:"transparent", border:`1px solid ${T.border}`, color:T.textFaint, padding:collapsed?"8px":"8px 16px", borderRadius:10, cursor:"pointer", fontSize:12, fontFamily:"Outfit", display:"flex", alignItems:"center", justifyContent:"center", gap:6, transition:"all 0.2s"}}
              onMouseEnter={e=>{e.currentTarget.style.borderColor="#f43f5e";e.currentTarget.style.color="#f43f5e";}}
              onMouseLeave={e=>{e.currentTarget.style.borderColor=T.border;e.currentTarget.style.color=T.textFaint;}}>
              <span>⎋</span>{!collapsed && "Sign Out"}
            </button>
            {!collapsed&&<div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:2}}>
              <span style={{fontSize:11,color:T.textVFaint}}>{darkMode?"Dark":"Light"} Mode</span>
              <ThemeToggle darkMode={darkMode} onToggle={() => {
                                                            setDarkMode(p => {
                                                              const next = !p;
                                                              localStorage.setItem("flowx_theme", next ? "dark" : "light");
                                                              return next;
                                                            });
                                                        }}/>
            </div>}
            {collapsed&&<div style={{display:"flex",justifyContent:"center"}}><ThemeToggle darkMode={darkMode} onToggle={()=>{
                                        setDarkMode(p=>{
                                          const next=!p;
                                          localStorage.setItem("flowx_theme", next?"dark":"light");
                                          return next;
                                        });
                                      }}/></div>}
            <button onClick={openAdd} style={{width:"100%",background:"linear-gradient(135deg,#f59e0b,#f97316)",border:"none",color:"white",padding:collapsed?"10px":"10px 16px",borderRadius:10,cursor:"pointer",fontWeight:700,fontSize:13,display:"flex",alignItems:"center",justifyContent:"center",gap:7,fontFamily:"Outfit"}}>
              <span style={{fontSize:18,lineHeight:1}}>+</span>{!collapsed&&"Add Transaction"}
            </button>
            <button onClick={()=>setImportStep(1)} style={{width:"100%",background:T.btnBg,border:`1px dashed ${T.borderMid}`,color:T.textFaint,padding:collapsed?"8px":"8px 16px",borderRadius:10,cursor:"pointer",fontSize:12,fontFamily:"Outfit",display:"flex",alignItems:"center",justifyContent:"center",gap:6,transition:"all 0.2s"}}
              onMouseEnter={e=>{e.currentTarget.style.borderColor="#f59e0b";e.currentTarget.style.color="#f59e0b";}} onMouseLeave={e=>{e.currentTarget.style.borderColor=T.borderMid;e.currentTarget.style.color=T.textFaint;}}>
              <span>↑</span>{!collapsed&&"Import CSV"}
            </button>
          </div>
        </aside>

        {/* ── MAIN ── */}
        <main style={{flex:1,overflow:"auto",padding:"24px 28px"}}>
          <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:28}}>
            <div>
              <h1 style={{fontSize:26,fontWeight:800,letterSpacing:"-0.75px",lineHeight:1,color:T.text}}>
                {view==="dashboard"?"Dashboard":view==="transactions"?"Transactions":view==="analytics"?"Analytics":"Budgets"}
              </h1>
              <p style={{color:T.textFaint,fontSize:13,marginTop:5}}>{new Date().toLocaleDateString("en-IN",{weekday:"long",year:"numeric",month:"long",day:"numeric"})}</p>
            </div>
            <div style={{display:"flex",gap:10,alignItems:"center"}}>
              {/* Header theme toggle (also visible here for quick access) */}
              <ThemeToggle darkMode={darkMode} onToggle={()=>{
                setDarkMode(p=>{
                  const next=!p;
                  localStorage.setItem("flowx_theme", next?"dark":"light");
                  return next;
                });
              }} T={T}/>
              <button onClick={()=>setImportStep(1)} style={{background:T.btnBg,border:`1px dashed ${T.borderMid}`,color:T.textMuted,padding:"9px 16px",borderRadius:10,cursor:"pointer",fontSize:13,fontFamily:"Outfit",display:"flex",alignItems:"center",gap:6,transition:"all 0.2s"}}
                onMouseEnter={e=>{e.currentTarget.style.borderColor="#f59e0b";e.currentTarget.style.color="#f59e0b";}} onMouseLeave={e=>{e.currentTarget.style.borderColor=T.borderMid;e.currentTarget.style.color=T.textMuted;}}>
                ↑ Import CSV
              </button>
              {view==="transactions"&&(
                <button onClick={exportCSV} style={{background:T.btnBg,border:`1px solid ${T.border}`,color:T.textMuted,padding:"9px 16px",borderRadius:10,cursor:"pointer",fontSize:13,fontFamily:"Outfit",display:"flex",alignItems:"center",gap:6,transition:"all 0.2s"}}
                  onMouseEnter={e=>{e.currentTarget.style.borderColor="#f59e0b";e.currentTarget.style.color="#f59e0b";}} onMouseLeave={e=>{e.currentTarget.style.borderColor=T.border;e.currentTarget.style.color=T.textMuted;}}>
                  ↓ Export CSV
                </button>
              )}
              <button onClick={openAdd} style={{background:"linear-gradient(135deg,#f59e0b,#f97316)",border:"none",color:"white",padding:"9px 20px",borderRadius:10,cursor:"pointer",fontWeight:700,fontSize:13,fontFamily:"Outfit",display:"flex",alignItems:"center",gap:7}}>
                + Add Transaction
              </button>
            </div>
          </div>

          {/* ── DASHBOARD ── */}
          {view==="dashboard"&&(
            <div className="anim-up">
              <div style={{display:"grid",gridTemplateColumns:"repeat(4,1fr)",gap:14,marginBottom:22}}>
                <SummaryCard label="Net Balance"   value={balance}      color={balance>=0?"#22c55e":"#f43f5e"} icon="◎" sub={`${savingsRate}% savings rate`}      isPercent={false}/>
                <SummaryCard label="Total Income"  value={totalIncome}  color="#22c55e" icon="↑" sub={`${transactions.filter(t=>t.type==="income").length} transactions`}  isPercent={false}/>
                <SummaryCard label="Total Expense" value={totalExpense} color="#f43f5e" icon="↓" sub={`${transactions.filter(t=>t.type==="expense").length} transactions`} isPercent={false}/>
                <SummaryCard label="Savings Rate"  value={savingsRate}  color="#f59e0b" icon="◆" sub="of total income" isPercent={true}/>
              </div>
              <div style={{display:"grid",gridTemplateColumns:"1.6fr 1fr",gap:16,marginBottom:20}}>
                <div style={{background:T.card,border:`1px solid ${T.border}`,borderRadius:16,padding:"22px"}}>
                  <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:18}}>
                    <h3 style={{fontSize:15,fontWeight:600,color:T.textSub}}>Monthly Overview</h3>
                    <div style={{display:"flex",gap:14,fontSize:12}}>
                      <span style={{display:"flex",alignItems:"center",gap:5,color:"#22c55e"}}><span style={{width:8,height:8,borderRadius:2,background:"#22c55e",display:"inline-block"}}/>Income</span>
                      <span style={{display:"flex",alignItems:"center",gap:5,color:"#f43f5e"}}><span style={{width:8,height:8,borderRadius:2,background:"#f43f5e",display:"inline-block"}}/>Expense</span>
                    </div>
                  </div>
                  <ResponsiveContainer width="100%" height={220}>
                    <BarChart data={monthlyData} barGap={4} barCategoryGap="30%">
                      <CartesianGrid strokeDasharray="3 3" stroke={T.chartGrid} vertical={false}/>
                      <XAxis dataKey="month" tick={{fill:T.chartTick,fontSize:12}} axisLine={false} tickLine={false}/>
                      <YAxis tick={{fill:T.chartTick,fontSize:11,fontFamily:"JetBrains Mono"}} axisLine={false} tickLine={false} tickFormatter={v=>`₹${(v/1000).toFixed(0)}k`}/>
                      <Tooltip content={<ChartTooltip/>}/>
                      <Bar dataKey="income"  name="Income"  fill="#22c55e" radius={[5,5,0,0]}/>
                      <Bar dataKey="expense" name="Expense" fill="#f43f5e" radius={[5,5,0,0]}/>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
                <div style={{background:T.card,border:`1px solid ${T.border}`,borderRadius:16,padding:"22px"}}>
                  <h3 style={{fontSize:15,fontWeight:600,color:T.textSub,marginBottom:16}}>Expense Breakdown</h3>
                  <ResponsiveContainer width="100%" height={220}>
                    <PieChart>
                      <Pie data={categoryData} cx="50%" cy="50%" innerRadius={62} outerRadius={92} dataKey="value" paddingAngle={3}>
                        {categoryData.map((_,i)=><Cell key={i} fill={PIE_COLS[i%PIE_COLS.length]}/>)}
                      </Pie>
                      <Tooltip formatter={v=>fmt(v)} contentStyle={{background:T.tooltip,border:`1px solid ${T.ttBorder}`,borderRadius:8,color:T.ttText,fontSize:13}}/>
                    </PieChart>
                  </ResponsiveContainer>
                </div>
              </div>
              <div style={{background:T.card,border:`1px solid ${T.border}`,borderRadius:16,padding:"22px"}}>
                <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:18}}>
                  <h3 style={{fontSize:15,fontWeight:600,color:T.textSub}}>Recent Transactions</h3>
                  <button onClick={()=>setView("transactions")} style={{background:"none",border:"none",color:"#f59e0b",fontSize:13,cursor:"pointer",fontFamily:"Outfit"}}>View all →</button>
                </div>
                {recent.map((t,i)=>(
                  <div key={t._id} style={{display:"flex",justifyContent:"space-between",alignItems:"center",padding:"12px 0",borderBottom:i<recent.length-1?`1px solid ${T.rowBorder}`:"none"}}>
                    <div style={{display:"flex",alignItems:"center",gap:12}}>
                      <div style={{width:38,height:38,borderRadius:10,background:t.type==="income"?"#22c55e1a":"#f43f5e1a",display:"flex",alignItems:"center",justifyContent:"center",fontSize:16,border:`1px solid ${t.type==="income"?"#22c55e33":"#f43f5e33"}`,color:t.type==="income"?"#22c55e":"#f43f5e",flexShrink:0}}>
                        {t.type==="income"?"↑":"↓"}
                      </div>
                      <div>
                        <div style={{fontSize:14,fontWeight:500,color:T.textSub}}>{t.description}</div>
                        <div style={{fontSize:12,color:T.textFaint,marginTop:2}}>{t.category} · {new Date(t.date).toLocaleDateString("en-IN",{day:"numeric",month:"short"})}</div>
                      </div>
                    </div>
                    <div style={{fontFamily:"JetBrains Mono",fontSize:14,fontWeight:700,color:t.type==="income"?"#22c55e":"#f43f5e"}}>
                      {t.type==="income"?"+":"-"}{fmt(t.amount)}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* ── TRANSACTIONS ── */}
          {view==="transactions"&&(
            <div className="anim-up">
              <div style={{background:T.card,border:`1px solid ${T.border}`,borderRadius:14,padding:"16px 20px",marginBottom:16}}>
                <div style={{display:"grid",gridTemplateColumns:"2fr 1fr 1fr 1fr 1fr",gap:12}}>
                  <input style={inputSt} placeholder="🔍  Search transactions..." value={search} onChange={e=>setSearch(e.target.value)}/>
                  {[
                    {val:filterType,      set:setFilterType,      opts:[{v:"all",l:"All Types"},{v:"income",l:"Income"},{v:"expense",l:"Expense"}]},
                    {val:filterCat,       set:setFilterCat,       opts:[{v:"all",l:"All Categories"},...allCats.map(c=>({v:c,l:c}))]},
                    {val:filterMonth,     set:setFilterMonth,     opts:[{v:"all",l:"All Months"},...MONTHS.map((m,i)=>({v:String(i),l:m}))]},
                    {val:filterRecurring, set:setFilterRecurring, opts:[{v:"all",l:"All"},{v:"yes",l:"↻ Recurring"}]}
                  ].map(({val,set,opts},i)=>(
                    <select key={i} style={selectSt} value={val} onChange={e=>set(e.target.value)}>{opts.map(o=><option key={o.v} value={o.v}>{o.l}</option>)}</select>
                  ))}
                </div>
                <div style={{marginTop:10,fontSize:12,color:T.textFaint}}>
                  <b style={{color:T.textMuted}}>{filtered.length}</b> transaction{filtered.length!==1?"s":""}
                  {(filterType!=="all"||filterCat!=="all"||filterMonth!=="all"||filterRecurring!=="all"||search)&&(
                    <button onClick={()=>{setFilterType("all");setFilterCat("all");setFilterMonth("all");setFilterRecurring("all");setSearch("");}} style={{background:"none",border:"none",color:"#f59e0b",cursor:"pointer",fontFamily:"Outfit",fontSize:12,marginLeft:8}}>Clear ×</button>
                  )}
                </div>
              </div>
              <div style={{background:T.card,border:`1px solid ${T.border}`,borderRadius:14,overflow:"hidden"}}>
                <div style={{display:"grid",gridTemplateColumns:"120px 80px 150px 1fr 110px 70px",gap:12,padding:"11px 20px",borderBottom:`1px solid ${T.border}`,fontSize:10,color:T.textVFaint,fontWeight:700,textTransform:"uppercase",letterSpacing:"0.08em"}}>
                  <span>Date</span><span>Type</span><span>Category</span><span>Description</span><span style={{textAlign:"right"}}>Amount</span><span style={{textAlign:"center"}}>Edit</span>
                </div>
                {filtered.length===0?(
                  <div style={{padding:"48px",textAlign:"center",color:T.textVFaint}}><div style={{fontSize:32,marginBottom:8}}>◎</div>No transactions</div>
                ):filtered.map((t,i)=>(
                  <div key={t._id} className="row-hover" style={{display:"grid",gridTemplateColumns:"120px 80px 150px 1fr 110px 70px",gap:12,padding:"13px 20px",borderBottom:`1px solid ${T.rowBorder}`,alignItems:"center",background:i%2===0?"transparent":T.rowAlt}}>
                    <span style={{fontFamily:"JetBrains Mono",fontSize:12,color:T.textFaint}}>{new Date(t.date).toLocaleDateString("en-IN",{day:"2-digit",month:"short",year:"2-digit"})}</span>
                    <span><span style={{display:"inline-block",fontSize:10,padding:"2px 8px",borderRadius:20,fontWeight:700,fontFamily:"JetBrains Mono",textTransform:"uppercase",letterSpacing:"0.05em",background:t.type==="income"?"#22c55e22":"#f43f5e22",color:t.type==="income"?"#22c55e":"#f43f5e",border:`1px solid ${t.type==="income"?"#22c55e33":"#f43f5e33"}`}}>{t.type}</span></span>
                    <span style={{fontSize:13,color:T.textSub}}>{t.category}</span>
                    <span style={{fontSize:13,color:T.textMuted,overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>
                      {t.description}
                      {t.isRecurring && (
                      <span style={{marginLeft:6,fontSize:9,background:"#f59e0b22",color:"#f59e0b",border:"1px solid #f59e0b33",padding:"1px 6px",borderRadius:8,fontWeight:700,verticalAlign:"middle"}}>↻ RECURRING</span>
                    )}
                      </span>
                    <span style={{fontFamily:"JetBrains Mono",fontSize:13,fontWeight:700,color:t.type==="income"?"#22c55e":"#f43f5e",textAlign:"right"}}>{t.type==="income"?"+":"-"}{fmt(t.amount)}</span>
                    <div style={{display:"flex",gap:5,justifyContent:"center"}}>
                      <button style={{background:T.btnBg,border:`1px solid ${T.border}`,color:T.textMuted,width:30,height:30,borderRadius:7,cursor:"pointer",fontSize:13,display:"flex",alignItems:"center",justifyContent:"center",transition:"all 0.2s",fontFamily:"Outfit"}} onClick={()=>openEdit(t)} onMouseEnter={e=>{e.currentTarget.style.borderColor="#f59e0b";e.currentTarget.style.color="#f59e0b";}} onMouseLeave={e=>{e.currentTarget.style.borderColor=T.border;e.currentTarget.style.color=T.textMuted;}}>✎</button>
                      <button style={{background:"transparent",border:`1px solid ${T.border}`,color:T.textMuted,width:30,height:30,borderRadius:7,cursor:"pointer",fontSize:13,display:"flex",alignItems:"center",justifyContent:"center",transition:"all 0.2s",fontFamily:"Outfit"}} onClick={()=>setDeleteConfirm(t._id)} onMouseEnter={e=>{e.currentTarget.style.background="#f43f5e22";e.currentTarget.style.borderColor="#f43f5e44";e.currentTarget.style.color="#f43f5e";}} onMouseLeave={e=>{e.currentTarget.style.background="transparent";e.currentTarget.style.borderColor=T.border;e.currentTarget.style.color=T.textMuted;}}>✕</button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* ── ANALYTICS ── */}
          {view==="analytics"&&(
            <div className="anim-up">
              <div style={{display:"grid",gridTemplateColumns:"repeat(3,1fr)",gap:14,marginBottom:20}}>
                {[{l:"Total Income",v:totalIncome,c:"#22c55e"},{l:"Total Expense",v:totalExpense,c:"#f43f5e"},{l:"Net Savings",v:balance,c:balance>=0?"#22c55e":"#f43f5e"}].map(({l,v,c})=>(
                  <div key={l} style={{background:T.card,border:`1px solid ${T.border}`,borderRadius:14,padding:"18px 22px",display:"flex",justifyContent:"space-between",alignItems:"center"}}>
                    <span style={{color:T.textFaint,fontSize:13}}>{l}</span>
                    <span style={{fontFamily:"JetBrains Mono",fontSize:18,fontWeight:700,color:c}}>{fmt(Math.abs(v))}</span>
                  </div>
                ))}
              </div>
              <div style={{display:"grid",gridTemplateColumns:"1.5fr 1fr",gap:16,marginBottom:16}}>
                <div style={{background:T.card,border:`1px solid ${T.border}`,borderRadius:16,padding:"22px"}}>
                  <h3 style={{fontSize:15,fontWeight:600,color:T.textSub,marginBottom:18}}>Income vs Expense Trend</h3>
                  <ResponsiveContainer width="100%" height={260}>
                    <AreaChart data={monthlyData}>
                      <defs>
                        <linearGradient id="gInc" x1="0" y1="0" x2="0" y2="1"><stop offset="5%" stopColor="#22c55e" stopOpacity={0.25}/><stop offset="95%" stopColor="#22c55e" stopOpacity={0}/></linearGradient>
                        <linearGradient id="gExp" x1="0" y1="0" x2="0" y2="1"><stop offset="5%" stopColor="#f43f5e" stopOpacity={0.25}/><stop offset="95%" stopColor="#f43f5e" stopOpacity={0}/></linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="3 3" stroke={T.chartGrid} vertical={false}/>
                      <XAxis dataKey="month" tick={{fill:T.chartTick,fontSize:12}} axisLine={false} tickLine={false}/>
                      <YAxis tick={{fill:T.chartTick,fontSize:11}} axisLine={false} tickLine={false} tickFormatter={v=>`₹${(v/1000).toFixed(0)}k`}/>
                      <Tooltip content={<ChartTooltip/>}/>
                      <Area type="monotone" dataKey="income"  name="Income"  stroke="#22c55e" fill="url(#gInc)" strokeWidth={2}/>
                      <Area type="monotone" dataKey="expense" name="Expense" stroke="#f43f5e" fill="url(#gExp)" strokeWidth={2}/>
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
                <div style={{background:T.card,border:`1px solid ${T.border}`,borderRadius:16,padding:"22px"}}>
                  <h3 style={{fontSize:15,fontWeight:600,color:T.textSub,marginBottom:16}}>Expense Distribution</h3>
                  <ResponsiveContainer width="100%" height={260}>
                    <PieChart>
                      <Pie data={categoryData} cx="50%" cy="50%" innerRadius={70} outerRadius={100} dataKey="value" paddingAngle={3}>
                        {categoryData.map((_,i)=><Cell key={i} fill={PIE_COLS[i%PIE_COLS.length]}/>)}
                      </Pie>
                      <Tooltip formatter={v=>fmt(v)} contentStyle={{background:T.tooltip,border:`1px solid ${T.ttBorder}`,borderRadius:8,color:T.ttText,fontSize:13}}/>
                    </PieChart>
                  </ResponsiveContainer>
                </div>
              </div>
              <div style={{background:T.card,border:`1px solid ${T.border}`,borderRadius:16,padding:"22px"}}>
                <h3 style={{fontSize:15,fontWeight:600,color:T.textSub,marginBottom:18}}>Expense by Category</h3>
                <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:"14px 40px"}}>
                  {categoryData.map(({name,value},i)=>(
                    <div key={name}>
                      <div style={{display:"flex",justifyContent:"space-between",marginBottom:7}}>
                        <div style={{display:"flex",alignItems:"center",gap:8}}><div style={{width:9,height:9,borderRadius:2,background:PIE_COLS[i%PIE_COLS.length],flexShrink:0}}/><span style={{fontSize:13,color:T.textSub}}>{name}</span></div>
                        <div style={{display:"flex",gap:12,alignItems:"center"}}>
                          <span style={{fontSize:11,color:T.textFaint}}>{Math.round((value/totalExpense)*100)}%</span>
                          <span style={{fontFamily:"JetBrains Mono",fontSize:13,fontWeight:700,color:"#f43f5e"}}>{fmt(value)}</span>
                        </div>
                      </div>
                      <div style={{height:6,borderRadius:4,overflow:"hidden",background:T.statBg}}><div style={{height:"100%",borderRadius:4,width:`${(value/totalExpense)*100}%`,background:PIE_COLS[i%PIE_COLS.length],transition:"width 0.6s ease"}}/></div>
                    </div>
                  ))}
                </div>
              </div>
                {/* ── SPENDING INSIGHTS ── */}
<div style={{background:T.card,border:`1px solid ${T.border}`,borderRadius:16,padding:"22px",marginTop:16}}>
  <h3 style={{fontSize:15,fontWeight:600,color:T.textSub,marginBottom:18}}>Spending Insights</h3>
  {(()=>{
    const now = new Date();
    const thisMonth = now.getMonth();
    const thisYear  = now.getFullYear();
    const lastMonth = thisMonth === 0 ? 11 : thisMonth - 1;
    const lastYear  = thisMonth === 0 ? thisYear - 1 : thisYear;

    const getSpent = (month, year) => {
      const map = {};
      transactions
        .filter(t => t.type==="expense"
          && new Date(t.date).getMonth()===month
          && new Date(t.date).getFullYear()===year)
        .forEach(t => { map[t.category] = (map[t.category]||0) + t.amount; });
      return map;
    };

    const thisMonthData = getSpent(thisMonth, thisYear);
    const lastMonthData = getSpent(lastMonth, lastYear);
    const allCats = Object.keys({...thisMonthData, ...lastMonthData});

    if (allCats.length === 0) return (
      <div style={{textAlign:"center",color:T.textFaint,padding:"24px 0"}}>
        Not enough data yet — add transactions across two months to see insights.
      </div>
    );

    return allCats.map(cat => {
      const current  = thisMonthData[cat]  || 0;
      const previous = lastMonthData[cat] || 0;
      if (current === 0 && previous === 0) return null;

      const diff    = current - previous;
      const pct     = previous > 0 ? Math.round((diff / previous) * 100) : null;
      const up      = diff > 0;
      const same    = diff === 0;
      const color   = up ? "#ef4444" : "#22c55e";
      const arrow   = up ? "↑" : "↓";

      return (
        <div key={cat} style={{display:"flex",justifyContent:"space-between",alignItems:"center",padding:"12px 0",borderBottom:`1px solid ${T.rowBorder}`}}>
          <div style={{display:"flex",alignItems:"center",gap:12}}>
            <div style={{width:8,height:8,borderRadius:"50%",background:same?"#6b7280":color,flexShrink:0}}/>
            <span style={{fontSize:14,color:T.textSub}}>{cat}</span>
          </div>
          <div style={{display:"flex",alignItems:"center",gap:16}}>
            <span style={{fontSize:12,color:T.textFaint,fontFamily:"JetBrains Mono"}}>
              {fmt(previous)} → {fmt(current)}
            </span>
            {pct !== null && !same && (
              <span style={{
                background: up ? "#ef444422" : "#22c55e22",
                color, border:`1px solid ${up?"#ef444433":"#22c55e33"}`,
                padding:"3px 10px", borderRadius:20,
                fontSize:12, fontWeight:700, fontFamily:"JetBrains Mono",
                minWidth:60, textAlign:"center"
              }}>
                {arrow} {Math.abs(pct)}%
              </span>
            )}
            {same && (
              <span style={{background:T.statBg,color:T.textFaint,border:`1px solid ${T.border}`,padding:"3px 10px",borderRadius:20,fontSize:12,fontWeight:700,minWidth:60,textAlign:"center"}}>
                — same
              </span>
            )}
            {pct === null && !same && (
              <span style={{background:up?"#ef444422":"#22c55e22",color,border:`1px solid ${up?"#ef444433":"#22c55e33"}`,padding:"3px 10px",borderRadius:20,fontSize:12,fontWeight:700,minWidth:60,textAlign:"center"}}>
                {up ? "New" : "Gone"}
              </span>
            )}
          </div>
        </div>
      );
    }).filter(Boolean);
  })()}
</div>
            </div>
          )}

        
          {/* ── BUDGETS ── */}
          
          {view==="budgets"&&(
            <div className="anim-up">

              {/* Summary cards */}
              <div style={{display:"grid",gridTemplateColumns:"repeat(3,1fr)",gap:14,marginBottom:22}}>
                {[
                  {l:"Total Budget",    v:Object.values(budgetLimits).reduce((s,v)=>s+v,0), c:"#f59e0b"},
                  {l:"Total Spent",     v:totalExpense, c:"#f43f5e"},
                  {l:"Budget Remaining",v:Object.values(budgetLimits).reduce((s,v)=>s+v,0)-totalExpense, c:"#22c55e"},
                ].map(({l,v,c})=>(
                  <div key={l} style={{background:T.card,border:`1px solid ${T.border}`,borderRadius:14,padding:"18px 22px",display:"flex",justifyContent:"space-between",alignItems:"center"}}>
                    <span style={{color:T.textFaint,fontSize:13}}>{l}</span>
                    <span style={{fontFamily:"JetBrains Mono",fontSize:18,fontWeight:700,color:c}}>{fmt(Math.abs(v))}</span>
                  </div>
                ))}
              </div>

              {/* Budget cards grid */}
              <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:14}}>
                {Object.entries(budgetLimits).map(([cat, limit]) => {
                  const now = new Date();
                  const spent = transactions
                    .filter(t => t.type==="expense" && t.category===cat
                      && new Date(t.date).getMonth()===now.getMonth()
                      && new Date(t.date).getFullYear()===now.getFullYear())
                    .reduce((s,t)=>s+t.amount, 0);
                  return (
                    <BudgetCard key={cat} cat={cat} limit={limit} spent={spent} T={T} inputSt={inputSt}
                      setToast={setToast}
                      onUpdate={(cat,n)=>{
                        setBudgetLimits(prev=>{
                          const updated={...prev,[cat]:n};
                          localStorage.setItem("flowx_budgets",JSON.stringify(updated));
                          return updated;
                        });
                        setToast({ok:true,msg:`${cat} limit updated to ${fmt(n)}`});
                      }}
                    />
                  );
                })}
              </div>

              {/* Reset all budgets */}
              <div style={{marginTop:16,textAlign:"center"}}>
                <button onClick={()=>{
                  setBudgetLimits(DEFAULT_BUDGET_LIMITS);
                  localStorage.setItem("flowx_budgets",JSON.stringify(DEFAULT_BUDGET_LIMITS));
                  setToast({ok:true,msg:"All budgets reset to defaults"});
                }} style={{background:"none",border:`1px solid ${T.border}`,color:T.textFaint,padding:"9px 20px",borderRadius:10,cursor:"pointer",fontFamily:"Outfit",fontSize:13,transition:"all 0.2s"}}
                  onMouseEnter={e=>{e.currentTarget.style.borderColor="#f43f5e";e.currentTarget.style.color="#f43f5e";}}
                  onMouseLeave={e=>{e.currentTarget.style.borderColor=T.border;e.currentTarget.style.color=T.textFaint;}}>
                  ↺ Reset all to defaults
                </button>
              </div>

            </div>
          )}
        </main>
      </div>
      

      {/* ── ADD/EDIT MODAL ── */}
      {showModal&&(
        <div style={{position:"fixed",inset:0,background:T.overlay,backdropFilter:"blur(6px)",display:"flex",alignItems:"center",justifyContent:"center",zIndex:100}} onClick={e=>{if(e.target===e.currentTarget)closeModal();}}>
          <div className="anim-slide" style={{background:T.card,border:`1px solid ${T.border}`,borderRadius:18,width:470,padding:"28px",maxHeight:"92vh",overflow:"auto",boxShadow:T.shadow}}>
            <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:24}}>
              <h2 style={{fontSize:18,fontWeight:800,letterSpacing:"-0.5px",color:T.text}}>{editing?"Edit Transaction":"New Transaction"}</h2>
              <button onClick={closeModal} style={{background:T.btnBg,border:`1px solid ${T.border}`,color:T.textMuted,width:30,height:30,borderRadius:8,cursor:"pointer",fontSize:16,display:"flex",alignItems:"center",justifyContent:"center"}}>×</button>
            </div>
            <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:8,marginBottom:22}}>
              {["income","expense"].map(type=>(
                <button key={type} onClick={()=>setForm(f=>({...f,type,category:""}))} style={{padding:"11px",borderRadius:10,cursor:"pointer",border:`1px solid ${form.type===type?(type==="income"?"#22c55e":"#f43f5e"):T.border}`,background:form.type===type?(type==="income"?"#22c55e1a":"#f43f5e1a"):T.inputBg,color:form.type===type?(type==="income"?"#22c55e":"#f43f5e"):T.textFaint,fontWeight:700,fontFamily:"Outfit",fontSize:14,transition:"all 0.2s",display:"flex",alignItems:"center",justifyContent:"center",gap:6}}>
                  {type==="income"?"↑ Income":"↓ Expense"}
                </button>
              ))}
            </div>
            <div style={{display:"flex",flexDirection:"column",gap:15}}>
              {[{label:"Amount (₹)",key:"amount",type:"number",placeholder:"Enter amount",err:errors.amount},{label:"Description",key:"description",type:"text",placeholder:"What was this for?",err:errors.description}].map(({label,key,type,placeholder,err})=>(
                <div key={key}>
                  <label style={{fontSize:12,color:T.textFaint,display:"block",marginBottom:6,fontWeight:500}}>{label}</label>
                  <input type={type} placeholder={placeholder} value={form[key]} onChange={e=>setForm(f=>({...f,[key]:e.target.value}))} style={{...inputSt,borderColor:err?"#f43f5e":T.border}}/>
                  {err&&<p style={{color:"#f43f5e",fontSize:12,marginTop:4}}>{err}</p>}
                </div>
              ))}
              <div>
                <label style={{fontSize:12,color:T.textFaint,display:"block",marginBottom:6,fontWeight:500}}>Category</label>
                <select value={form.category} onChange={e=>setForm(f=>({...f,category:e.target.value}))} style={{...selectSt,borderColor:errors.category?"#f43f5e":T.border}}>
                  <option value="">Select category</option>{formCats.map(c=><option key={c} value={c}>{c}</option>)}
                </select>
                {errors.category&&<p style={{color:"#f43f5e",fontSize:12,marginTop:4}}>{errors.category}</p>}
              </div>
              <div>
                <label style={{fontSize:12,color:T.textFaint,display:"block",marginBottom:6,fontWeight:500}}>Date</label>
                <div style={{display:"grid", gridTemplateColumns:"1fr 1fr 1fr", gap:8}}>

              <select
                value={form.date ? form.date.split("-")[2] : ""}
                onChange={e => {
                  const [y, m] = form.date ? form.date.split("-") : [new Date().getFullYear(), "01"];
                  setForm(f => ({...f, date:`${y}-${m}-${e.target.value}`}));
                }}
                style={{...selectSt}}
              >
                {Array.from({
                  length: form.date
                    ? new Date(Number(form.date.split("-")[0]), Number(form.date.split("-")[1]), 0).getDate()
                    : 31
                }, (_,i) => (
                  <option key={i+1} value={String(i+1).padStart(2,"0")}>{i+1}</option>
                ))}
              </select>

             
              <select
                value={form.date ? form.date.split("-")[1] : ""}
                onChange={e => {
                  const [y,,d] = form.date ? form.date.split("-") : [new Date().getFullYear(),"01","01"];
                  const lastDay = new Date(Number(y), Number(e.target.value), 0).getDate();
                  const clampedDay = Math.min(Number(d), lastDay);
                  setForm(f => ({...f, date:`${y}-${e.target.value}-${String(clampedDay).padStart(2,"0")}`}));
                }}
                style={{...selectSt}}
              >
                {["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"].map((m,i)=>(
                  <option key={i+1} value={String(i+1).padStart(2,"0")}>{m}</option>
                ))}
              </select>

              <select
                value={form.date ? form.date.split("-")[0] : ""}
                onChange={e => {
                  const [,m,d] = form.date ? form.date.split("-") : ["2026","01","01"];
                  const lastDay = new Date(Number(e.target.value), Number(m), 0).getDate();
                  const clampedDay = Math.min(Number(d), lastDay);
                  setForm(f => ({...f, date:`${e.target.value}-${m}-${String(clampedDay).padStart(2,"0")}`}));
                }}
                style={{...selectSt}}
              >
                {[2023,2024,2025,2026,2027].map(y=>(
                  <option key={y} value={y}>{y}</option>
              ))}
            </select>
            </div>
                {errors.date&&<p style={{color:"#f43f5e",fontSize:12,marginTop:4}}>{errors.date}</p>}
              </div>
            </div>
                      {/* Recurring checkbox */}
          <div style={{display:"flex",alignItems:"center",gap:10,padding:"10px 0"}}>
            <div onClick={()=>setForm(f=>({...f,isRecurring:!f.isRecurring}))}
              style={{width:18,height:18,borderRadius:4,border:`1px solid ${form.isRecurring?"#f59e0b":T.border}`,background:form.isRecurring?"#f59e0b22":T.inputBg,cursor:"pointer",display:"flex",alignItems:"center",justifyContent:"center",fontSize:11,color:"#f59e0b",flexShrink:0}}>
              {form.isRecurring?"✓":""}
            </div>
            <div>
              <span style={{fontSize:13,color:T.textSub,fontWeight:500}}>Recurring monthly</span>
              <span style={{fontSize:11,color:T.textFaint,marginLeft:6}}>Auto-creates on the 1st of each month</span>
            </div>
          </div>
            <div style={{display:"grid",gridTemplateColumns:"1fr 1.5fr",gap:10,marginTop:24}}>
              <button onClick={closeModal} style={{padding:"12px",background:T.btnBg,border:`1px solid ${T.border}`,color:T.textMuted,borderRadius:10,cursor:"pointer",fontFamily:"Outfit",fontSize:14,fontWeight:500}}>Cancel</button>
              <button onClick={handleSubmit} style={{padding:"12px",background:"linear-gradient(135deg,#f59e0b,#f97316)",border:"none",color:"white",borderRadius:10,cursor:"pointer",fontWeight:700,fontFamily:"Outfit",fontSize:14}}>
                {editing?"Save Changes":"Add Transaction"}
              </button>
            </div>
          </div>
        </div>
      )}
              
      {/* ── CSV IMPORT MODAL ── */}
      {importStep>0&&(
        <div style={{position:"fixed",inset:0,background:T.overlay,backdropFilter:"blur(8px)",display:"flex",alignItems:"center",justifyContent:"center",zIndex:200}} onClick={e=>{if(e.target===e.currentTarget)closeImport();}}>
          <div className="anim-slide" style={{background:T.card,border:`1px solid ${T.border}`,borderRadius:20,width:importStep===3?860:560,maxWidth:"95vw",maxHeight:"90vh",display:"flex",flexDirection:"column",boxShadow:T.shadow}}>
            <div style={{padding:"24px 28px",borderBottom:`1px solid ${T.border}`,display:"flex",justifyContent:"space-between",alignItems:"center",flexShrink:0}}>
              <div><h2 style={{fontSize:18,fontWeight:800,letterSpacing:"-0.5px",color:T.text}}>Import Bank CSV</h2><p style={{color:T.textFaint,fontSize:12,marginTop:4}}>HDFC · SBI · ICICI · Axis · Kotak</p></div>
              <button onClick={closeImport} style={{background:T.btnBg,border:`1px solid ${T.border}`,color:T.textMuted,width:30,height:30,borderRadius:8,cursor:"pointer",fontSize:16,display:"flex",alignItems:"center",justifyContent:"center"}}>×</button>
            </div>
            <div style={{padding:"16px 28px",borderBottom:`1px solid ${T.border}`,display:"flex",alignItems:"center",gap:0,flexShrink:0}}>
              {[{n:1,l:"Upload"},{n:2,l:"Map Columns"},{n:3,l:"Preview & Import"}].map(({n,l},i,arr)=>(
                <div key={n} style={{display:"flex",alignItems:"center",flex:i<arr.length-1?1:"none"}}>
                  <div style={{display:"flex",alignItems:"center",gap:8,flexShrink:0}}>
                    <div style={{width:28,height:28,borderRadius:"50%",display:"flex",alignItems:"center",justifyContent:"center",fontSize:12,fontWeight:700,transition:"all 0.3s",background:importStep>=n?"#f59e0b22":T.btnBg,border:`1px solid ${importStep>=n?"#f59e0b":T.border}`,color:importStep>=n?"#f59e0b":T.textFaint}}>{importStep>n?"✓":n}</div>
                    <span style={{fontSize:13,color:importStep>=n?"#f59e0b":T.textFaint,fontWeight:importStep===n?600:400}}>{l}</span>
                  </div>
                  {i<arr.length-1&&<div style={{flex:1,height:1,background:importStep>n?"#f59e0b44":T.border,margin:"0 12px"}}/>}
                </div>
              ))}
            </div>
            <div style={{flex:1,overflow:"auto",padding:"24px 28px"}}>
              {importStep===1&&(
                <div>
                  <div style={{border:`2px dashed ${dragOver?"#f59e0b":T.borderMid}`,borderRadius:14,padding:"40px 20px",textAlign:"center",cursor:"pointer",transition:"all 0.2s",background:dragOver?"#f59e0b08":T.importBg}}
                    onDragOver={e=>{e.preventDefault();setDragOver(true);}} onDragLeave={()=>setDragOver(false)} onDrop={handleDrop} onClick={()=>fileRef.current?.click()}>
                    <div style={{fontSize:40,marginBottom:12}}>↑</div>
                    <p style={{fontSize:15,fontWeight:600,marginBottom:6,color:T.textSub}}>Drag & drop your CSV file here</p>
                    <p style={{fontSize:13,color:T.textFaint,marginBottom:16}}>or click to browse</p>
                    <span style={{background:T.btnBg,border:`1px solid ${T.border}`,color:T.textMuted,padding:"8px 18px",borderRadius:8,fontSize:13}}>Choose CSV file</span>
                    <input ref={fileRef} type="file" accept=".csv" style={{display:"none"}} onChange={e=>handleFile(e.target.files[0])}/>
                  </div>
                  <div style={{marginTop:24,display:"grid",gridTemplateColumns:"1fr 1fr",gap:10}}>
                    {[{bank:"HDFC",steps:"NetBanking → Accounts → Download Statement → CSV"},{bank:"SBI",steps:"YONO → Account Statement → Excel/CSV"},{bank:"ICICI",steps:"iMobile → Accounts → Statement → CSV"},{bank:"Axis",steps:"NetBanking → Accounts → Account Statement → CSV"}].map(({bank,steps})=>(
                      <div key={bank} style={{background:T.importBg,border:`1px solid ${T.importBdr}`,borderRadius:10,padding:"12px 14px"}}>
                        <div style={{fontSize:13,fontWeight:700,color:"#f59e0b",marginBottom:4}}>{bank} Bank</div>
                        <div style={{fontSize:11,color:T.textFaint,lineHeight:1.5}}>{steps}</div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
              {importStep===2&&csvData&&(
                <div>
                  <p style={{color:T.textMuted,fontSize:13,marginBottom:20}}><b style={{color:T.text}}>{csvData.rows.length} rows</b> detected. Map columns below.</p>
                  <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:16,marginBottom:24}}>
                    {[{key:"date",label:"📅 Date Column"},{key:"desc",label:"📝 Description"},{key:"debit",label:"↓ Debit / Withdrawal"},{key:"credit",label:"↑ Credit / Deposit"}].map(({key,label})=>(
                      <div key={key}>
                        <label style={{fontSize:13,fontWeight:600,color:T.textSub,display:"block",marginBottom:8}}>{label}</label>
                        <select style={selectSt} value={colMap[key]} onChange={e=>setColMap(m=>({...m,[key]:e.target.value}))}>
                          <option value="">— Skip —</option>{csvData.fields.map(f=><option key={f} value={f}>{f}</option>)}
                        </select>
                      </div>
                    ))}
                  </div>
                  <div style={{background:T.importBg,border:`1px solid ${T.importBdr}`,borderRadius:10,overflow:"auto",maxHeight:180}}>
                    <div style={{padding:"8px 14px",borderBottom:`1px solid ${T.importBdr}`,fontSize:10,color:T.textFaint,fontWeight:700,textTransform:"uppercase",letterSpacing:"0.08em"}}>Preview (first 3 rows)</div>
                    <table style={{width:"100%",borderCollapse:"collapse",fontSize:11}}>
                      <thead><tr>{csvData.fields.map(f=><th key={f} style={{padding:"6px 12px",textAlign:"left",color:Object.values(colMap).includes(f)?"#f59e0b":T.textFaint,borderBottom:`1px solid ${T.importBdr}`,whiteSpace:"nowrap"}}>{f}</th>)}</tr></thead>
                      <tbody>{csvData.rows.slice(0,3).map((row,i)=><tr key={i}>{csvData.fields.map(f=><td key={f} style={{padding:"6px 12px",color:T.textMuted,borderBottom:`1px solid ${T.rowBorder}`,whiteSpace:"nowrap",maxWidth:160,overflow:"hidden",textOverflow:"ellipsis"}}>{String(row[f]||"")}</td>)}</tr>)}</tbody>
                    </table>
                  </div>
                </div>
              )}
              {importStep===3&&(
                <div>
                  <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:16}}>
                    <p style={{color:T.textMuted,fontSize:13}}><b style={{color:"#22c55e"}}>{selectedCount}</b> of <b style={{color:T.text}}>{previewRows.length}</b> selected</p>
                    <div style={{display:"flex",gap:8}}>
                      <button onClick={()=>setPreviewRows(p=>p.map(r=>({...r,_selected:true})))}  style={{background:"none",border:"none",color:"#22c55e",fontSize:12,cursor:"pointer",fontFamily:"Outfit"}}>Select all</button>
                      <button onClick={()=>setPreviewRows(p=>p.map(r=>({...r,_selected:false})))} style={{background:"none",border:"none",color:"#f43f5e",fontSize:12,cursor:"pointer",fontFamily:"Outfit"}}>Deselect all</button>
                    </div>
                  </div>
                  <div style={{border:`1px solid ${T.border}`,borderRadius:10,overflow:"hidden"}}>
                    <div style={{display:"grid",gridTemplateColumns:"28px 100px 80px 1fr 130px 90px",gap:10,padding:"9px 14px",background:T.importBg,borderBottom:`1px solid ${T.border}`,fontSize:10,color:T.textVFaint,fontWeight:700,textTransform:"uppercase",letterSpacing:"0.06em"}}>
                      <span/><span>Date</span><span>Amount</span><span>Description</span><span>Type</span><span>Category</span>
                    </div>
                    <div style={{maxHeight:360,overflow:"auto"}}>
                      {previewRows.map((r,i)=>(
                        <div key={r.id} style={{display:"grid",gridTemplateColumns:"28px 100px 80px 1fr 130px 90px",gap:10,padding:"9px 14px",borderBottom:`1px solid ${T.rowBorder}`,alignItems:"center",background:r._selected?(i%2===0?T.cardSolid:T.rowAlt):T.deselected,opacity:r._selected?1:0.45,transition:"opacity 0.2s"}}>
                          <div onClick={()=>toggleRow(i)} style={{width:16,height:16,borderRadius:4,border:`1px solid ${r._selected?"#f59e0b":T.cbBorder}`,background:r._selected?"#f59e0b22":T.cbBg,cursor:"pointer",flexShrink:0,display:"flex",alignItems:"center",justifyContent:"center",fontSize:10,color:"#f59e0b"}}>{r._selected?"✓":""}</div>
                          <span style={{fontFamily:"JetBrains Mono",fontSize:11,color:T.textFaint}}>{r.date}</span>
                          <span style={{fontFamily:"JetBrains Mono",fontSize:12,fontWeight:700,color:r.type==="income"?"#22c55e":"#f43f5e"}}>{fmt(r.amount)}</span>
                          <span style={{fontSize:12,color:T.textMuted,overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}} title={r.description}>{r.description}</span>
                          <select style={smSelectSt} value={r.type} onChange={e=>updateType(i,e.target.value)}><option value="income">↑ income</option><option value="expense">↓ expense</option></select>
                          <select style={smSelectSt} value={r.category} onChange={e=>updateCat(i,e.target.value)}>
                            {(r.type==="income"?CATEGORIES.income:CATEGORIES.expense).map(c=><option key={c} value={c}>{c}</option>)}
                          </select>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )}
            </div>
            <div style={{padding:"18px 28px",borderTop:`1px solid ${T.border}`,display:"flex",justifyContent:"space-between",alignItems:"center",flexShrink:0}}>
              <button onClick={closeImport} style={{background:"none",border:"none",color:T.textFaint,cursor:"pointer",fontFamily:"Outfit",fontSize:14}}>Cancel</button>
              <div style={{display:"flex",gap:10}}>
                {importStep>1&&<button onClick={()=>setImportStep(s=>s-1)} style={{background:T.btnBg,border:`1px solid ${T.border}`,color:T.textMuted,padding:"10px 20px",borderRadius:10,cursor:"pointer",fontFamily:"Outfit",fontSize:14}}>← Back</button>}
                {importStep===1&&<button onClick={()=>fileRef.current?.click()} style={{background:"linear-gradient(135deg,#f59e0b,#f97316)",border:"none",color:"white",padding:"10px 24px",borderRadius:10,cursor:"pointer",fontWeight:700,fontFamily:"Outfit",fontSize:14}}>Choose File</button>}
                {importStep===2&&<button onClick={buildPreview} disabled={!colMap.date||!colMap.desc||(!colMap.debit&&!colMap.credit)} style={{background:(!colMap.date||!colMap.desc||(!colMap.debit&&!colMap.credit))?"#1a1a28":"linear-gradient(135deg,#f59e0b,#f97316)",border:"none",color:(!colMap.date||!colMap.desc||(!colMap.debit&&!colMap.credit))?T.textVFaint:"white",padding:"10px 24px",borderRadius:10,cursor:"pointer",fontWeight:700,fontFamily:"Outfit",fontSize:14}}>Preview →</button>}
                {importStep===3&&<button onClick={doImport} disabled={selectedCount===0} style={{background:selectedCount===0?T.btnBg:"linear-gradient(135deg,#22c55e,#16a34a)",border:`1px solid ${selectedCount===0?T.border:"transparent"}`,color:selectedCount===0?T.textVFaint:"white",padding:"10px 24px",borderRadius:10,cursor:selectedCount===0?"not-allowed":"pointer",fontWeight:700,fontFamily:"Outfit",fontSize:14}}>Import {selectedCount}</button>}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ── DELETE CONFIRM ── */}
      {deleteConfirm&&(
        <div style={{position:"fixed",inset:0,background:T.overlay,backdropFilter:"blur(4px)",display:"flex",alignItems:"center",justifyContent:"center",zIndex:110}}>
          <div className="anim-slide" style={{background:T.card,border:"1px solid #f43f5e44",borderRadius:16,padding:"28px",width:360,textAlign:"center",boxShadow:T.shadow}}>
            <div style={{fontSize:32,marginBottom:12}}>⚠</div>
            <h3 style={{fontSize:17,fontWeight:700,marginBottom:8,color:T.text}}>Delete Transaction?</h3>
            <p style={{color:T.textFaint,fontSize:13,marginBottom:22,lineHeight:1.5}}>This cannot be undone.</p>
            <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:10}}>
              <button onClick={()=>setDeleteConfirm(null)} style={{padding:"11px",background:T.btnBg,border:`1px solid ${T.border}`,color:T.textMuted,borderRadius:10,cursor:"pointer",fontFamily:"Outfit",fontSize:14}}>Cancel</button>
              <button onClick={doDelete} style={{padding:"11px",background:"#f43f5e22",border:"1px solid #f43f5e44",color:"#f43f5e",borderRadius:10,cursor:"pointer",fontFamily:"Outfit",fontSize:14,fontWeight:700}}>Delete</button>
            </div>
          </div>
        </div>
      )}

      {/* ── TOAST ── */}
      {toast&&(
        <div style={{position:"fixed",bottom:24,right:24,background:toast.ok?"#22c55e1a":"#f43f5e1a",border:`1px solid ${toast.ok?"#22c55e44":"#f43f5e44"}`,color:toast.ok?"#22c55e":"#f43f5e",padding:"12px 20px",borderRadius:12,fontSize:14,fontWeight:600,zIndex:300,backdropFilter:"blur(10px)",boxShadow:T.shadow,display:"flex",alignItems:"center",gap:8,animation:"fadeUp 0.3s ease"}}>
          {toast.ok?"✓":"✕"} {toast.msg}
        </div>
      )}
    </>
  );
}
