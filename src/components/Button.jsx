export default function Button({ children, type = "submit", ...props }) {
  return (
    <button type={type} {...props} className="w-full min-h-11 bg-teal-600 hover:bg-teal-700 nm-brand-action text-white rounded-lg font-bold disabled:opacity-60">
      {children}
    </button>
  );
}
