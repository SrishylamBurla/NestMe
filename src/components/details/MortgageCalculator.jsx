"use client";
import { useState } from "react";
import { calculateMortgage } from "@/lib/propertyDetails";
const money = n => new Intl.NumberFormat("en-IN",{style:"currency",currency:"INR",maximumFractionDigits:0}).format(n);
export default function MortgageCalculator({ price }) {
  const [down,setDown] = useState(20);
  const [rate,setRate] = useState(8.5);
  const [years,setYears] = useState(20);
  const result = calculateMortgage(price,down,rate,years);
  if (!Number.isFinite(price) || price <= 0) return null;
  return <section id="finance" className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 scroll-mt-24">
    <h2 className="text-xl font-bold">Home loan estimate</h2>
    <p className="mt-1 text-sm text-slate-500">Adjust the down payment, interest and loan tenure.</p>
    <div className="my-4 rounded-xl bg-teal-50 p-4"><p className="text-xs font-medium text-teal-800">Estimated monthly EMI</p><p className="mt-1 text-3xl font-bold text-teal-900">{result?money(result.monthly):"—"}</p></div>
    <div className="space-y-4">
      {[[ "Down payment",down,setDown,0,100,5,"%"],["Annual interest",rate,setRate,0,25,0.25,"%"],["Loan tenure",years,setYears,1,30,1," years"]].map(([label,value,set,min,max,step,suffix])=><label key={label} className="block text-sm"><span className="flex justify-between gap-2 font-medium"><span>{label}</span><span>{value}{suffix}</span></span><input type="range" min={min} max={max} step={step} value={value} onChange={e=>set(Number(e.target.value))} className="mt-2 w-full accent-teal-700"/></label>)}
    </div>
    {result && <dl className="mt-4 grid grid-cols-2 gap-3 text-sm"><div><dt className="text-slate-500">Loan amount</dt><dd className="font-semibold">{money(result.principal)}</dd></div><div><dt className="text-slate-500">Total interest</dt><dd className="font-semibold">{money(result.interest)}</dd></div><div><dt className="text-slate-500">Down payment</dt><dd className="font-semibold">{money(result.downPayment)}</dd></div></dl>}
    <p className="mt-4 text-xs text-slate-500">Illustrative estimate only. The default rate is an example, not a lender quote. Excludes taxes, insurance and fees.</p>
  </section>;
}
