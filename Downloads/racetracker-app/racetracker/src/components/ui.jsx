import React from "react";

export function Field({ label, children }) {
  return (
    <label className="flex flex-col gap-1.5">
      <span className="text-[11px] font-semibold tracking-wider uppercase text-[#8B929C]">{label}</span>
      {children}
    </label>
  );
}

export const inputCls =
  "bg-[#0B0E11] border border-[#2A2F36] rounded-md px-3 py-2 text-sm text-[#E8E9EA] focus:outline-none focus:border-[#00D26A] focus:ring-1 focus:ring-[#00D26A] placeholder:text-[#565C66]";

export function TextInput(props) {
  return <input {...props} className={inputCls + " " + (props.className || "")} />;
}
export function Select(props) {
  return <select {...props} className={inputCls + " " + (props.className || "")} />;
}

export function Btn({ children, onClick, variant = "default", className = "", type = "button", title, disabled }) {
  const variants = {
    default: "bg-[#1D2126] border border-[#2A2F36] text-[#E8E9EA] hover:border-[#565C66]",
    primary: "bg-[#00D26A] text-[#0B0E11] font-semibold hover:bg-[#00e876]",
    danger: "bg-transparent text-[#E10600] hover:bg-[#E10600]/10",
    ghost: "bg-transparent text-[#8B929C] hover:text-[#E8E9EA]",
  };
  return (
    <button
      type={type}
      title={title}
      disabled={disabled}
      onClick={onClick}
      className={`inline-flex items-center justify-center gap-1.5 rounded-md px-3 py-2 text-sm transition-colors disabled:opacity-50 disabled:cursor-not-allowed ${variants[variant]} ${className}`}
    >
      {children}
    </button>
  );
}

export function EmptyState({ text }) {
  return (
    <div className="border border-dashed border-[#2A2F36] rounded-lg py-10 text-center text-sm text-[#565C66]">
      {text}
    </div>
  );
}
