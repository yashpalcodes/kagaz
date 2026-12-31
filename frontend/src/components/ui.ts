const focus = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand";

export const primaryButton = `min-h-14 rounded-xl bg-brand px-6 text-lg font-semibold text-white hover:bg-brand-dark disabled:opacity-60 ${focus}`;

export const secondaryButton = `min-h-12 rounded-xl border border-slate-300 bg-white px-5 text-base font-semibold text-slate-800 hover:bg-slate-100 ${focus}`;

export const choiceButton = (active: boolean) =>
  `min-h-14 w-full rounded-xl border-2 px-5 py-2 text-left text-lg font-semibold ${focus} ${
    active
      ? "border-brand bg-teal-50 text-brand-dark"
      : "border-slate-300 bg-white text-slate-900 hover:bg-slate-100"
  }`;

export const dangerButton = `min-h-12 rounded-xl bg-red-700 px-5 text-base font-semibold text-white hover:bg-red-800 disabled:opacity-60 ${focus}`;
